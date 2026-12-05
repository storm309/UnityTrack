"""Pure Python computation for corridor live-state simulation & compatibility checks.

Decouples interpolation, safety-matrix Φ verification, headway clearance math,
and KPI aggregation from FastAPI/SQLAlchemy so unit tests can exercise all rules directly.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Dict, List, Literal, Optional, Tuple

from app.optimizer.bundling import (
    BundlingConfig,
    SectionInfo,
    TaskItem,
    check_pairwise_compatibility,
)
from app.schemas.live_state import (
    AvailabilityTrendPoint,
    CorridorLiveStateResponse,
    LiveActiveBlock,
    LiveActiveTrain,
    LiveCompatibilityStatus,
    LiveSectionSummary,
    NetworkPulseMetrics,
    SectionPossessionSavings,
)

HEADWAY_CLEARANCE_THRESHOLD_MIN = 15
UPCOMING_BLOCK_LOOKAHEAD_MIN = 60


@dataclass(frozen=True)
class LiveTrainSlotInput:
    """Normalized timetable slot used by the live-state engine."""

    id: str
    section_id: str
    train_no: str
    start_min: int
    end_min: int
    priority: int
    direction: Literal["UP", "DOWN"]


@dataclass(frozen=True)
class LiveBlockInput:
    """Normalized planned maintenance block used by the live-state engine."""

    id: str
    section_id: str
    start_min: int
    end_min: int
    task_ids: List[str]
    departments: List[str]
    direction: Literal["UP", "DOWN"]


def _parse_train_identity(train_no: str, priority: int) -> Tuple[str, str]:
    """Derive human-readable train name and operational class from train_no & priority."""
    cleaned = re.sub(r"-D\d+$", "", train_no)
    train_name = cleaned.replace("-", " ")
    lower = cleaned.lower()
    if "vandebharat" in lower or "vande" in lower:
        train_class = "Vande Bharat"
    elif "shatabdi" in lower:
        train_class = "Shatabdi Exp"
    elif "rajdhani" in lower:
        train_class = "Rajdhani Exp"
    elif "freight" in lower or "boxn" in lower or "bcn" in lower or priority >= 4:
        train_class = "Freight"
    elif priority <= 2:
        train_class = "Superfast"
    else:
        train_class = "Express"
    return train_name, train_class


def _evaluate_block_safety(
    blk: LiveBlockInput,
    task_map: Dict[str, TaskItem],
    train_slots: List[LiveTrainSlotInput],
    section_map: Dict[str, SectionInfo],
    crew_capacities: Dict[str, int],
    allow_adjacent_sections: bool,
) -> Tuple[bool, bool, bool, bool, LiveCompatibilityStatus, str]:
    """Verify block against safety matrix Φ and train timetable collisions."""
    blk_tasks = [task_map[tid] for tid in blk.task_ids if tid in task_map]
    depts_upper = [d.upper() for d in blk.departments]

    requires_power_off = any(t.requires_power_off for t in blk_tasks) or (
        "TRACTION" in depts_upper
    )
    requires_track_block = any(t.requires_track_block for t in blk_tasks) or (
        "ENGINEERING" in depts_upper
    )
    requires_snt_disconnection = any(t.requires_snt_disconnection for t in blk_tasks) or (
        "SNT" in depts_upper and "ENGINEERING" in depts_upper
    )

    cfg = BundlingConfig(allow_adjacent_sections=allow_adjacent_sections)
    conflict_reasons: List[str] = []

    for i in range(len(blk_tasks)):
        for j in range(i + 1, len(blk_tasks)):
            res = check_pairwise_compatibility(
                blk_tasks[i],
                blk_tasks[j],
                config=cfg,
                section_map=section_map,
                crew_capacities=crew_capacities,
            )
            if not res.is_compatible and res.conflict_reason:
                conflict_reasons.append(res.conflict_reason)

    overlapping_trains = [
        s.train_no
        for s in train_slots
        if s.section_id == blk.section_id
        and s.direction == blk.direction
        and max(blk.start_min, s.start_min) < min(blk.end_min, s.end_min)
    ]
    if overlapping_trains:
        conflict_reasons.append(
            f"Overlaps train slot(s): {', '.join(overlapping_trains[:3])}"
        )

    safety_compatible = len(conflict_reasons) == 0
    if not safety_compatible:
        return (
            requires_power_off,
            requires_track_block,
            requires_snt_disconnection,
            False,
            "CONFLICT",
            "; ".join(conflict_reasons),
        )

    if requires_power_off and requires_snt_disconnection:
        return (
            requires_power_off,
            requires_track_block,
            requires_snt_disconnection,
            True,
            "CAUTION",
            "25 kV OHE power-off & S&T Form T/351 isolation active",
        )
    if requires_power_off:
        return (
            requires_power_off,
            requires_track_block,
            requires_snt_disconnection,
            True,
            "CAUTION",
            "25 kV OHE power isolation active",
        )
    if requires_snt_disconnection:
        return (
            requires_power_off,
            requires_track_block,
            requires_snt_disconnection,
            True,
            "CAUTION",
            "S&T gear disconnection memo active",
        )

    return (
        requires_power_off,
        requires_track_block,
        requires_snt_disconnection,
        True,
        "COMPATIBLE",
        "Cleared inside timetable gap; all safety matrix Φ checks passed",
    )


def _interpolate_train_km(
    slot: LiveTrainSlotInput,
    sec: SectionInfo,
    minute: int,
    min_km: float,
    total_km: float,
) -> Tuple[float, float]:
    """Interpolate KM position and route progress % along UP or DOWN track."""
    slot_duration = max(1, slot.end_min - slot.start_min)
    frac = max(0.0, min(1.0, (minute - slot.start_min) / slot_duration))
    sec_len = sec.km_end - sec.km_start

    if slot.direction == "UP":
        km_pos = sec.km_start + frac * sec_len
        progress_pct = ((km_pos - min_km) / total_km) * 100.0 if total_km > 0 else 0.0
    else:
        km_pos = sec.km_end - frac * sec_len
        max_km = min_km + total_km
        progress_pct = ((max_km - km_pos) / total_km) * 100.0 if total_km > 0 else 0.0

    return round(km_pos, 1), round(max(0.0, min(100.0, progress_pct)), 1)


def compute_corridor_live_state(
    *,
    corridor_id: str,
    corridor_name: str,
    minute: int,
    sections: List[SectionInfo],
    train_slots: List[LiveTrainSlotInput],
    planned_blocks: List[LiveBlockInput],
    task_map: Dict[str, TaskItem],
    crew_capacities: Dict[str, int],
    plan_id: Optional[str] = None,
    plan_name: Optional[str] = None,
    allow_adjacent_sections: bool = False,
) -> CorridorLiveStateResponse:
    """Compute live trains, blocks, compatibility statuses, network pulse, and KPI trends."""
    ordered_sections = sorted(sections, key=lambda s: s.order_index)
    section_map: Dict[str, SectionInfo] = {s.id: s for s in ordered_sections}

    min_km = min((s.km_start for s in ordered_sections), default=0.0)
    max_km = max((s.km_end for s in ordered_sections), default=440.0)
    total_length_km = round(max(0.0, max_km - min_km), 1)

    max_train_min = max((s.end_min for s in train_slots), default=10080)
    max_block_min = max((b.end_min for b in planned_blocks), default=10080)
    horizon_minutes = max(10080, max_train_min, max_block_min)

    # Evaluate every block in the corridor once
    evaluated_blocks: Dict[
        str, Tuple[LiveBlockInput, bool, bool, bool, bool, LiveCompatibilityStatus, str]
    ] = {}
    blocks_by_sec_dir: Dict[Tuple[str, str], List[LiveBlockInput]] = {}
    active_blocks_now: List[LiveBlockInput] = []

    for blk in planned_blocks:
        if blk.section_id not in section_map:
            continue
        safety_tuple = _evaluate_block_safety(
            blk=blk,
            task_map=task_map,
            train_slots=train_slots,
            section_map=section_map,
            crew_capacities=crew_capacities,
            allow_adjacent_sections=allow_adjacent_sections,
        )
        evaluated_blocks[blk.id] = (blk, *safety_tuple)
        blocks_by_sec_dir.setdefault((blk.section_id, blk.direction), []).append(blk)
        if blk.start_min <= minute < blk.end_min:
            active_blocks_now.append(blk)

    # Active or upcoming (within 60 min) blocks payload
    active_blocks_payload: List[LiveActiveBlock] = []
    for blk in sorted(planned_blocks, key=lambda b: (b.start_min, b.section_id)):
        if blk.section_id not in section_map:
            continue
        is_active_now = blk.start_min <= minute < blk.end_min
        starts_in_min = blk.start_min - minute
        if not is_active_now and not (0 <= starts_in_min <= UPCOMING_BLOCK_LOOKAHEAD_MIN):
            continue

        sec = section_map[blk.section_id]
        _, req_power, req_track, req_snt, safety_ok, compat_badge, reason = evaluated_blocks[
            blk.id
        ]
        depts = [d.upper() for d in blk.departments]
        is_cross = len(set(depts)) > 1
        dept_tag = "BUNDLED" if is_cross else (depts[0] if depts else "ENGINEERING")

        active_blocks_payload.append(
            LiveActiveBlock(
                id=blk.id,
                section_id=blk.section_id,
                section_name=sec.name,
                direction=blk.direction,
                km_start=sec.km_start,
                km_end=sec.km_end,
                start_min=blk.start_min,
                end_min=blk.end_min,
                duration_min=max(0, blk.end_min - blk.start_min),
                is_active_now=is_active_now,
                starts_in_min=max(0, starts_in_min),
                departments=depts,
                department_tag=dept_tag,
                is_cross_departmental=is_cross,
                task_ids=list(blk.task_ids),
                requires_power_off=req_power,
                requires_track_block=req_track,
                requires_snt_disconnection=req_snt,
                safety_compatible=safety_ok,
                compatibility_badge=compat_badge,
                reason=reason,
            )
        )

    # Next active block after `minute` for the jump preset button
    future_starts = [
        b.start_min
        for b in planned_blocks
        if b.section_id in section_map and b.start_min > minute
    ]
    next_active_block_minute = min(future_starts) if future_starts else None

    # Active trains at `minute`
    active_trains_payload: List[LiveActiveTrain] = []
    occupied_segments = set()

    for blk in active_blocks_now:
        occupied_segments.add((blk.section_id, blk.direction))

    for slot in train_slots:
        if not (slot.start_min <= minute < slot.end_min):
            continue
        train_sec = section_map.get(slot.section_id)
        if not train_sec:
            continue

        occupied_segments.add((slot.section_id, slot.direction))
        km_pos, progress_pct = _interpolate_train_km(
            slot=slot,
            sec=train_sec,
            minute=minute,
            min_km=min_km,
            total_km=total_length_km,
        )
        train_name, train_class = _parse_train_identity(slot.train_no, slot.priority)

        # Evaluate same (section, direction) active or upcoming blocks
        same_dir_blocks = sorted(
            blocks_by_sec_dir.get((slot.section_id, slot.direction), []),
            key=lambda b: b.start_min,
        )
        overlapping_blocks = [
            b
            for b in same_dir_blocks
            if max(b.start_min, slot.start_min) < min(b.end_min, slot.end_min)
        ]
        upcoming_blocks = [b for b in same_dir_blocks if b.start_min >= slot.end_min]

        next_block: Optional[LiveBlockInput] = None
        clearance_min: Optional[int] = None
        status: LiveCompatibilityStatus = "COMPATIBLE"
        reason = "Clear headway corridor; zero active possession overlap"

        if overlapping_blocks:
            next_block = overlapping_blocks[0]
            clearance_min = 0
            status = "CONFLICT"
            reason = (
                f"Train slot overlaps {next_block.id} on {slot.section_id} ({slot.direction} line)"
            )
        else:
            # Check unbundled safety matrix Φ violation active on same (section, direction) right now
            active_unsafe_same_sec = [
                b
                for b in active_blocks_now
                if b.section_id == slot.section_id
                and b.direction == slot.direction
                and not evaluated_blocks[b.id][4]
            ]
            if active_unsafe_same_sec:
                bad_blk = active_unsafe_same_sec[0]
                next_block = bad_blk
                clearance_min = 0
                status = "CONFLICT"
                reason = f"Safety matrix Φ conflict in {bad_blk.id}: {evaluated_blocks[bad_blk.id][6]}"
            elif upcoming_blocks:
                next_block = upcoming_blocks[0]
                clearance_min = max(0, next_block.start_min - slot.end_min)
                if clearance_min < HEADWAY_CLEARANCE_THRESHOLD_MIN:
                    status = "CAUTION"
                    reason = (
                        f"Tight headway clearance ({clearance_min}m < {HEADWAY_CLEARANCE_THRESHOLD_MIN}m) "
                        f"before {next_block.id}"
                    )

        # If not already CONFLICT or tight-headway CAUTION, check nearby active coordination
        if status == "COMPATIBLE":
            other_dir = "DOWN" if slot.direction == "UP" else "UP"
            same_sec_other_dir_ohe_snt = [
                b
                for b in active_blocks_now
                if b.section_id == slot.section_id
                and b.direction == other_dir
                and (evaluated_blocks[b.id][1] or evaluated_blocks[b.id][3])
            ]
            adj_active_blocks = [
                b
                for b in active_blocks_now
                if b.section_id in section_map
                and abs(section_map[b.section_id].order_index - train_sec.order_index) == 1
            ]

            if same_sec_other_dir_ohe_snt:
                b = same_sec_other_dir_ohe_snt[0]
                status = "CAUTION"
                reason = (
                    f"Opposite {other_dir} track OHE/S&T coordination active ({b.id})"
                )
            elif adj_active_blocks:
                b = adj_active_blocks[0]
                status = "CAUTION"
                reason = (
                    f"Adjacent section {b.section_id} ({b.direction}) maintenance active ({b.id})"
                )
            elif next_block is not None and clearance_min is not None:
                reason = (
                    f"Headway clearance {clearance_min}m before {next_block.id}; all checks passed"
                )

        # Compute operational efficiency/priority score (0-100)
        base_prio_bonus = max(0.0, (5 - slot.priority) * 4.0)
        if status == "COMPATIBLE":
            eff_score = min(100.0, 84.0 + base_prio_bonus)
        elif status == "CAUTION":
            eff_score = min(88.0, 68.0 + base_prio_bonus * 0.6)
        else:
            eff_score = max(15.0, 35.0 - base_prio_bonus * 0.5)

        active_trains_payload.append(
            LiveActiveTrain(
                slot_id=slot.id,
                train_no=slot.train_no,
                train_name=train_name,
                train_class=train_class,
                priority=slot.priority,
                direction=slot.direction,
                section_id=slot.section_id,
                section_name=train_sec.name,
                km_position=km_pos,
                route_progress_pct=progress_pct,
                slot_start_min=slot.start_min,
                slot_end_min=slot.end_min,
                next_block_id=next_block.id if next_block else None,
                next_block_start_min=next_block.start_min if next_block else None,
                next_block_end_min=next_block.end_min if next_block else None,
                headway_clearance_min=clearance_min,
                compatibility_status=status,
                compatibility_reason=reason,
                efficiency_score=round(eff_score, 1),
            )
        )

    active_trains_payload.sort(key=lambda t: (t.priority, t.direction, t.km_position))

    # Network Pulse KPIs
    total_trains = len(active_trains_payload)
    compatible_cnt = sum(
        1 for t in active_trains_payload if t.compatibility_status == "COMPATIBLE"
    )
    caution_cnt = sum(
        1 for t in active_trains_payload if t.compatibility_status == "CAUTION"
    )
    conflict_cnt = sum(
        1 for t in active_trains_payload if t.compatibility_status == "CONFLICT"
    )

    on_schedule_pct = (
        100.0
        if total_trains == 0
        else round(((total_trains - conflict_cnt) / total_trains) * 100.0, 1)
    )
    if total_trains > 0:
        headway_compat_pct = round((compatible_cnt / total_trains) * 100.0, 1)
    elif active_blocks_now:
        safe_blocks = sum(1 for b in active_blocks_now if evaluated_blocks[b.id][4])
        headway_compat_pct = round((safe_blocks / len(active_blocks_now)) * 100.0, 1)
    else:
        headway_compat_pct = 100.0

    total_segments = max(1, len(ordered_sections) * 2)
    active_track_capacity_pct = round((len(occupied_segments) / total_segments) * 100.0, 1)

    upcoming_cnt = sum(1 for b in active_blocks_payload if not b.is_active_now)
    network_pulse = NetworkPulseMetrics(
        on_schedule_pct=on_schedule_pct,
        headway_compatibility_pct=headway_compat_pct,
        active_track_capacity_pct=active_track_capacity_pct,
        active_trains_count=total_trains,
        active_blocks_count=len(active_blocks_now),
        upcoming_blocks_count=upcoming_cnt,
        compatible_trains_count=compatible_cnt,
        caution_trains_count=caution_cnt,
        conflict_trains_count=conflict_cnt,
    )

    # KPI 1: Possession Savings by Section (Siloed task durations vs Bundled block minutes)
    siloed_by_sec: Dict[str, int] = {s.id: 0 for s in ordered_sections}
    bundled_by_sec: Dict[str, int] = {s.id: 0 for s in ordered_sections}

    for blk in planned_blocks:
        if blk.section_id not in bundled_by_sec:
            continue
        blk_dur = max(0, blk.end_min - blk.start_min)
        bundled_by_sec[blk.section_id] += blk_dur
        raw_sum = sum(
            task_map[tid].duration_min if tid in task_map else blk_dur for tid in blk.task_ids
        )
        siloed_by_sec[blk.section_id] += max(blk_dur, raw_sum)

    savings_list = [
        SectionPossessionSavings(
            section_id=s.id,
            section_name=s.name,
            siloed_minutes=siloed_by_sec[s.id],
            bundled_minutes=bundled_by_sec[s.id],
            saved_minutes=max(0, siloed_by_sec[s.id] - bundled_by_sec[s.id]),
        )
        for s in ordered_sections
    ]

    # KPI 2: 24-hour Corridor Track Availability % trend (12 two-hour buckets for day of `minute`)
    day_index = minute // 1440
    day_start_min = day_index * 1440
    bucket_len = 120
    corridor_blocks = [b for b in planned_blocks if b.section_id in section_map]
    availability_trend: List[AvailabilityTrendPoint] = []
    total_bucket_capacity_min = total_segments * bucket_len

    for i in range(12):
        b_start = day_start_min + i * bucket_len
        b_end = b_start + bucket_len
        blocked_min = 0
        for blk in corridor_blocks:
            overlap = max(0, min(b_end, blk.end_min) - max(b_start, blk.start_min))
            blocked_min += overlap
        avail_pct = max(
            0.0,
            min(100.0, ((total_bucket_capacity_min - blocked_min) / total_bucket_capacity_min) * 100.0),
        )
        hour = i * 2
        availability_trend.append(
            AvailabilityTrendPoint(
                label=f"{hour:02d}:00",
                minute_start=b_start,
                availability_pct=round(avail_pct, 1),
            )
        )

    return CorridorLiveStateResponse(
        corridor_id=corridor_id,
        corridor_name=corridor_name,
        minute=minute,
        horizon_minutes=horizon_minutes,
        plan_id=plan_id,
        plan_name=plan_name,
        total_length_km=total_length_km,
        sections=[
            LiveSectionSummary(
                id=s.id,
                name=s.name,
                km_start=s.km_start,
                km_end=s.km_end,
                order_index=s.order_index,
            )
            for s in ordered_sections
        ],
        active_trains=active_trains_payload,
        active_blocks=active_blocks_payload,
        next_active_block_minute=next_active_block_minute,
        network_pulse=network_pulse,
        possession_savings_by_section=savings_list,
        availability_trend=availability_trend,
    )
