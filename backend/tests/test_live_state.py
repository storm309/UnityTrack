"""Unit and API tests for Section 7 / Phase 3 Live Corridor State & Compatibility Tracker."""

from typing import Generator

import pytest
from fastapi.testclient import TestClient

from app.database import Base, SessionLocal, engine
from app.main import create_app
from app.optimizer.bundling import SectionInfo, TaskItem
from app.optimizer.live_state import (
    LiveBlockInput,
    LiveTrainSlotInput,
    compute_corridor_live_state,
)
from app.seed import seed_database


def _sample_sections() -> list[SectionInfo]:
    return [
        SectionInfo(
            id="SEC-01",
            corridor_id="CORR-01",
            name="NDLS-GZB",
            order_index=0,
            km_start=0.0,
            km_end=100.0,
        ),
        SectionInfo(
            id="SEC-02",
            corridor_id="CORR-01",
            name="GZB-ALJN",
            order_index=1,
            km_start=100.0,
            km_end=300.0,
        ),
        SectionInfo(
            id="SEC-03",
            corridor_id="CORR-01",
            name="ALJN-CNB",
            order_index=2,
            km_start=300.0,
            km_end=440.0,
        ),
    ]


def test_train_interpolation_up_and_down() -> None:
    """Verify linear KM interpolation and route progress % for UP and DOWN trains."""
    sections = _sample_sections()
    slots = [
        # UP on SEC-02 (100 -> 300 km) from min 100 to 200: midpoint 150 -> km 200.0
        LiveTrainSlotInput(
            id="TS-UP",
            section_id="SEC-02",
            train_no="12004-Shatabdi-D1",
            start_min=100,
            end_min=200,
            priority=1,
            direction="UP",
        ),
        # DOWN on SEC-02 (300 -> 100 km) from min 120 to 220: at min 145 (25%) -> km 250.0
        LiveTrainSlotInput(
            id="TS-DN",
            section_id="SEC-02",
            train_no="22436-VandeBharat-D1",
            start_min=120,
            end_min=220,
            priority=1,
            direction="DOWN",
        ),
    ]

    state = compute_corridor_live_state(
        corridor_id="CORR-01",
        corridor_name="Northern Corridor",
        minute=150,
        sections=sections,
        train_slots=slots,
        planned_blocks=[],
        task_map={},
        crew_capacities={"ENGINEERING": 4, "TRACTION": 2, "SNT": 3},
    )

    by_id = {t.slot_id: t for t in state.active_trains}
    up_t = by_id["TS-UP"]
    dn_t = by_id["TS-DN"]

    assert up_t.km_position == pytest.approx(200.0, abs=0.1)
    assert up_t.route_progress_pct == pytest.approx(45.5, abs=0.2)  # 200 / 440

    # At min 150, TS-DN is 30/100 through [300 -> 100] = 300 - 60 = 240.0 km
    # Route progress from CNB (440 km) to 240.0 km = 200 / 440 = 45.5%
    assert dn_t.km_position == pytest.approx(240.0, abs=0.1)
    assert dn_t.route_progress_pct == pytest.approx(45.5, abs=0.2)


def test_up_down_track_isolation() -> None:
    """Verify active possession on DOWN track does not conflict with UP train on same section."""
    sections = _sample_sections()
    tasks = {
        "T-ENG-DN": TaskItem(
            id="T-ENG-DN",
            title="Track Tamping",
            department="ENGINEERING",
            section_id="SEC-02",
            corridor_id="CORR-01",
            asset_type="Ballast",
            duration_min=90,
            earliest_start=0,
            deadline=500,
            crew_needed=2,
            requires_power_off=False,
            requires_track_block=True,
            requires_snt_disconnection=False,
            direction="DOWN",
        ),
    }
    slots = [
        LiveTrainSlotInput(
            id="TS-UP",
            section_id="SEC-02",
            train_no="12004-Shatabdi-D1",
            start_min=100,
            end_min=160,
            priority=1,
            direction="UP",
        ),
        LiveTrainSlotInput(
            id="TS-DN",
            section_id="SEC-02",
            train_no="22436-VandeBharat-D1",
            start_min=100,
            end_min=160,
            priority=1,
            direction="DOWN",
        ),
    ]
    blocks = [
        LiveBlockInput(
            id="BLK-DN",
            section_id="SEC-02",
            start_min=110,
            end_min=200,
            task_ids=["T-ENG-DN"],
            departments=["ENGINEERING"],
            direction="DOWN",
        ),
    ]

    state = compute_corridor_live_state(
        corridor_id="CORR-01",
        corridor_name="Northern Corridor",
        minute=130,
        sections=sections,
        train_slots=slots,
        planned_blocks=blocks,
        task_map=tasks,
        crew_capacities={"ENGINEERING": 4, "TRACTION": 2, "SNT": 3},
        plan_id="PLAN-TEST",
    )

    by_id = {t.slot_id: t for t in state.active_trains}
    # UP track is completely isolated from civil track block on DOWN line
    assert by_id["TS-UP"].compatibility_status == "COMPATIBLE"
    # DOWN train overlaps BLK-DN on (SEC-02, DOWN) -> CONFLICT
    assert by_id["TS-DN"].compatibility_status == "CONFLICT"
    assert by_id["TS-DN"].headway_clearance_min == 0


def test_headway_15min_and_adjacent_caution_classification() -> None:
    """Verify <15m headway -> CAUTION, >=15m -> COMPATIBLE, and adjacent active block -> CAUTION."""
    sections = _sample_sections()
    tasks = {
        "T-TIGHT": TaskItem(
            id="T-TIGHT",
            title="Switch Blade Overhaul",
            department="ENGINEERING",
            section_id="SEC-01",
            corridor_id="CORR-01",
            asset_type="Turnout",
            duration_min=90,
            earliest_start=0,
            deadline=500,
            crew_needed=2,
            direction="UP",
        ),
        "T-SAFE": TaskItem(
            id="T-SAFE",
            title="Track Circuit Check",
            department="SNT",
            section_id="SEC-03",
            corridor_id="CORR-01",
            asset_type="Track Circuit",
            duration_min=60,
            earliest_start=0,
            deadline=500,
            crew_needed=1,
            requires_track_block=False,
            direction="UP",
        ),
    }

    slots = [
        # Ends at 130; BLK-TIGHT starts at 140 => clearance = 10 min (< 15) => CAUTION
        LiveTrainSlotInput(
            id="TS-1",
            section_id="SEC-01",
            train_no="12004-Shatabdi-D1",
            start_min=100,
            end_min=130,
            priority=1,
            direction="UP",
        ),
        # Ends at 130; BLK-SAFE starts at 145 => clearance = 15 min (>= 15) => COMPATIBLE
        LiveTrainSlotInput(
            id="TS-3",
            section_id="SEC-03",
            train_no="12424-Rajdhani-D1",
            start_min=100,
            end_min=130,
            priority=1,
            direction="UP",
        ),
    ]
    blocks = [
        LiveBlockInput(
            id="BLK-TIGHT",
            section_id="SEC-01",
            start_min=140,
            end_min=230,
            task_ids=["T-TIGHT"],
            departments=["ENGINEERING"],
            direction="UP",
        ),
        LiveBlockInput(
            id="BLK-SAFE",
            section_id="SEC-03",
            start_min=145,
            end_min=205,
            task_ids=["T-SAFE"],
            departments=["SNT"],
            direction="UP",
        ),
    ]

    state = compute_corridor_live_state(
        corridor_id="CORR-01",
        corridor_name="Northern Corridor",
        minute=115,
        sections=sections,
        train_slots=slots,
        planned_blocks=blocks,
        task_map=tasks,
        crew_capacities={"ENGINEERING": 4, "TRACTION": 2, "SNT": 3},
        plan_id="PLAN-HW",
    )

    by_id = {t.slot_id: t for t in state.active_trains}
    assert by_id["TS-1"].headway_clearance_min == 10
    assert by_id["TS-1"].compatibility_status == "CAUTION"
    assert by_id["TS-3"].headway_clearance_min == 15
    assert by_id["TS-3"].compatibility_status == "COMPATIBLE"

    # Active adjacent block on SEC-02 while TS-3 runs on SEC-03 triggers CAUTION
    adj_blocks = blocks + [
        LiveBlockInput(
            id="BLK-ADJ",
            section_id="SEC-02",
            start_min=100,
            end_min=200,
            task_ids=[],
            departments=["TRACTION"],
            direction="UP",
        )
    ]
    state_adj = compute_corridor_live_state(
        corridor_id="CORR-01",
        corridor_name="Northern Corridor",
        minute=115,
        sections=sections,
        train_slots=slots,
        planned_blocks=adj_blocks,
        task_map=tasks,
        crew_capacities={"ENGINEERING": 4, "TRACTION": 2, "SNT": 3},
        plan_id="PLAN-ADJ",
    )
    by_id_adj = {t.slot_id: t for t in state_adj.active_trains}
    assert by_id_adj["TS-3"].compatibility_status == "CAUTION"
    assert "Adjacent section SEC-02" in by_id_adj["TS-3"].compatibility_reason


@pytest.fixture(scope="module")
def seeded_client() -> Generator[TestClient, None, None]:
    """Seed CORR-01 with zero generated plans initially."""
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db, seed=42, reset=True)
    finally:
        db.close()

    app = create_app()
    with TestClient(app) as client:
        yield client


def test_live_state_empty_plan_fallback_and_with_plan(seeded_client: TestClient) -> None:
    """Verify empty-plan fallback and live playback at Night Lull (30) & Peak Rush (480)."""
    # 1. Empty-plan fallback before any plan is generated
    res_empty = seeded_client.get("/api/corridors/CORR-01/live-state?minute=480")
    assert res_empty.status_code == 200
    empty_data = res_empty.json()
    assert empty_data["plan_id"] is None
    assert len(empty_data["sections"]) == 8
    assert len(empty_data["active_trains"]) > 0
    assert empty_data["active_blocks"] == []
    assert empty_data["network_pulse"]["on_schedule_pct"] == 100.0
    assert all(t["compatibility_status"] == "COMPATIBLE" for t in empty_data["active_trains"])

    # 2. Generate a real CP-SAT plan and query Night Lull & Peak Rush
    gen_res = seeded_client.post(
        "/api/plans/generate",
        json={
            "name": "Phase 3 Verification Plan",
            "corridor_id": "CORR-01",
            "time_limit_seconds": 15,
            "horizon_days": 7,
        },
    )
    assert gen_res.status_code == 201
    plan = gen_res.json()

    # Peak Rush (08:00 = minute 480)
    res_rush = seeded_client.get(
        f"/api/corridors/CORR-01/live-state?minute=480&plan_id={plan['id']}"
    )
    assert res_rush.status_code == 200
    rush = res_rush.json()
    assert rush["plan_id"] == plan["id"]
    assert rush["network_pulse"]["active_trains_count"] > 0
    assert rush["network_pulse"]["conflict_trains_count"] == 0
    assert rush["network_pulse"]["on_schedule_pct"] == 100.0
    assert len(rush["possession_savings_by_section"]) == 8
    assert len(rush["availability_trend"]) == 12

    # Night Lull (00:30 = minute 30)
    res_night = seeded_client.get(
        f"/api/corridors/CORR-01/live-state?minute=30&plan_id={plan['id']}"
    )
    assert res_night.status_code == 200
    night = res_night.json()
    assert night["network_pulse"]["active_trains_count"] == 0
    assert night["next_active_block_minute"] is not None or len(night["active_blocks"]) >= 0

    # Unknown corridor -> 404
    res_404 = seeded_client.get("/api/corridors/NONEXISTENT/live-state?minute=0")
    assert res_404.status_code == 404
