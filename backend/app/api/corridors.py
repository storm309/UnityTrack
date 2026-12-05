from typing import Dict, List, Literal, Optional, cast

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.domain import Corridor, Plan, Resource, Section, Task, TrainSlot
from app.optimizer.bundling import SectionInfo, TaskItem
from app.optimizer.live_state import (
    LiveBlockInput,
    LiveTrainSlotInput,
    compute_corridor_live_state,
)
from app.schemas.domain import CorridorDetailResponse, CorridorResponse
from app.schemas.live_state import CorridorLiveStateResponse

router = APIRouter(prefix="/api/corridors", tags=["corridors"])


def _norm_dir(value: Optional[str]) -> Literal["UP", "DOWN"]:
    return "DOWN" if str(value or "UP").upper() == "DOWN" else "UP"


@router.get("", response_model=List[CorridorResponse], summary="List all railway corridors")
def list_corridors(db: Session = Depends(get_db)) -> List[Corridor]:
    """Retrieve all available railway corridors."""
    return db.query(Corridor).all()


@router.get(
    "/{corridor_id}",
    response_model=CorridorDetailResponse,
    summary="Get corridor with ordered sections",
)
def get_corridor(corridor_id: str, db: Session = Depends(get_db)) -> Corridor:
    """Retrieve specific corridor with all ordered child sections."""
    corridor = db.query(Corridor).filter(Corridor.id == corridor_id).first()
    if not corridor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Corridor '{corridor_id}' not found",
        )
    return corridor


@router.get(
    "/{corridor_id}/live-state",
    response_model=CorridorLiveStateResponse,
    summary="Get real-time corridor simulation state, train interpolation, and block compatibility",
)
def get_corridor_live_state(
    corridor_id: str,
    minute: int = Query(0, ge=0, description="Simulated minute offset from horizon start"),
    plan_id: Optional[str] = Query(
        None, description="Plan ID to overlay; defaults to latest generated plan if omitted"
    ),
    db: Session = Depends(get_db),
) -> CorridorLiveStateResponse:
    """Compute active train positions, scheduled maintenance blocks, safety checks, and KPI metrics."""
    corridor = db.query(Corridor).filter(Corridor.id == corridor_id).first()
    if not corridor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Corridor '{corridor_id}' not found",
        )

    db_sections = (
        db.query(Section)
        .filter(Section.corridor_id == corridor_id)
        .order_by(Section.order_index)
        .all()
    )
    sections = [
        SectionInfo(
            id=s.id,
            corridor_id=s.corridor_id,
            name=s.name,
            order_index=s.order_index,
            km_start=s.km_start,
            km_end=s.km_end,
        )
        for s in db_sections
    ]

    db_slots = db.query(TrainSlot).filter(TrainSlot.corridor_id == corridor_id).all()
    train_slots = [
        LiveTrainSlotInput(
            id=s.id,
            section_id=s.section_id,
            train_no=s.train_no,
            start_min=s.start_min,
            end_min=s.end_min,
            priority=s.priority,
            direction=_norm_dir(getattr(s, "direction", "UP")),
        )
        for s in db_slots
    ]

    resources = db.query(Resource).all()
    crew_capacities: Dict[str, int] = {r.department: r.capacity_per_window for r in resources}
    if not crew_capacities:
        crew_capacities = {"ENGINEERING": 4, "TRACTION": 2, "SNT": 3}

    # Resolve target plan (explicit plan_id -> 404 if absent; omitted -> latest or None)
    plan: Optional[Plan] = None
    if plan_id is not None:
        plan = db.query(Plan).filter(Plan.id == plan_id).first()
        if not plan:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Plan '{plan_id}' not found",
            )
    else:
        plan = db.query(Plan).order_by(Plan.created_at.desc()).first()

    # Load tasks belonging to sections in this corridor + any overlay tasks in the plan
    section_ids = {s.id for s in sections}
    db_tasks = db.query(Task).filter(Task.section_id.in_(section_ids)).all() if section_ids else []
    task_map: Dict[str, TaskItem] = {
        t.id: TaskItem(
            id=t.id,
            title=t.title,
            department=t.department,
            section_id=t.section_id,
            corridor_id=corridor_id,
            asset_type=t.asset_type,
            duration_min=t.duration_min,
            earliest_start=t.earliest_start,
            deadline=t.deadline,
            crew_needed=t.crew_needed,
            requires_power_off=t.requires_power_off,
            requires_track_block=t.requires_track_block,
            requires_snt_disconnection=getattr(t, "requires_snt_disconnection", False),
            direction=_norm_dir(getattr(t, "direction", "UP")),
            km_post=getattr(t, "km_post", None),
            criticality=t.criticality,
            defect_severity=t.defect_severity,
            traffic_impact=t.traffic_impact,
            due_date=t.due_date,
            last_done_date=t.last_done_date,
        )
        for t in db_tasks
    }

    planned_blocks: List[LiveBlockInput] = []
    allow_adjacent = False
    if plan is not None:
        params = plan.scenario_params or {}
        allow_adjacent = bool(params.get("allow_adjacent_sections", False))
        for tid, ov in params.get("overlay_tasks", {}).items():
            if tid not in task_map:
                task_map[tid] = TaskItem(
                    id=tid,
                    title=str(ov.get("title", f"Emergency Task ({tid})")),
                    department=str(ov.get("department", "ENGINEERING")),
                    section_id=str(ov.get("section_id", "SEC-01")),
                    corridor_id=corridor_id,
                    asset_type=str(ov.get("asset_type", "Track")),
                    duration_min=int(ov.get("duration_min", 120)),
                    earliest_start=int(ov.get("earliest_start", 0)),
                    deadline=int(ov.get("deadline", 1440)),
                    crew_needed=int(ov.get("crew_needed", 1)),
                    requires_power_off=bool(ov.get("requires_power_off", False)),
                    requires_track_block=bool(ov.get("requires_track_block", True)),
                    requires_snt_disconnection=bool(ov.get("requires_snt_disconnection", False)),
                    direction=_norm_dir(ov.get("direction", "UP")),
                    priority_score=float(ov.get("priority_score", 95.0)),
                )

        for pb in plan.planned_blocks:
            if pb.section_id in section_ids:
                planned_blocks.append(
                    LiveBlockInput(
                        id=pb.id,
                        section_id=pb.section_id,
                        start_min=pb.start_min,
                        end_min=pb.end_min,
                        task_ids=cast(List[str], pb.task_ids or []),
                        departments=cast(List[str], pb.departments or []),
                        direction=_norm_dir(getattr(pb, "direction", "UP")),
                    )
                )

    return compute_corridor_live_state(
        corridor_id=corridor.id,
        corridor_name=corridor.name,
        minute=minute,
        sections=sections,
        train_slots=train_slots,
        planned_blocks=planned_blocks,
        task_map=task_map,
        crew_capacities=crew_capacities,
        plan_id=plan.id if plan else None,
        plan_name=plan.name if plan else None,
        allow_adjacent_sections=allow_adjacent,
    )
