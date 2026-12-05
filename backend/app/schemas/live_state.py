"""Pydantic schemas for real-time corridor simulation and compatibility tracking."""

from typing import List, Literal, Optional

from pydantic import BaseModel, Field

LiveCompatibilityStatus = Literal["COMPATIBLE", "CAUTION", "CONFLICT"]


class LiveSectionSummary(BaseModel):
    """Track section geometry along the corridor."""

    id: str
    name: str
    km_start: float
    km_end: float
    order_index: int


class LiveActiveTrain(BaseModel):
    """Interpolated running train state and block compatibility status at a simulated minute."""

    slot_id: str
    train_no: str
    train_name: str
    train_class: str
    priority: int
    direction: Literal["UP", "DOWN"]
    section_id: str
    section_name: str
    km_position: float
    route_progress_pct: float
    slot_start_min: int
    slot_end_min: int
    next_block_id: Optional[str] = None
    next_block_start_min: Optional[int] = None
    next_block_end_min: Optional[int] = None
    headway_clearance_min: Optional[int] = None
    compatibility_status: LiveCompatibilityStatus
    compatibility_reason: str
    efficiency_score: float


class LiveActiveBlock(BaseModel):
    """Maintenance block active at `minute` or starting within 60 minutes."""

    id: str
    section_id: str
    section_name: str
    direction: Literal["UP", "DOWN"]
    km_start: float
    km_end: float
    start_min: int
    end_min: int
    duration_min: int
    is_active_now: bool
    starts_in_min: int
    departments: List[str]
    department_tag: str = Field(
        description="ENGINEERING | TRACTION | SNT | BUNDLED"
    )
    is_cross_departmental: bool
    task_ids: List[str]
    requires_power_off: bool
    requires_track_block: bool
    requires_snt_disconnection: bool
    safety_compatible: bool
    compatibility_badge: LiveCompatibilityStatus
    reason: str


class NetworkPulseMetrics(BaseModel):
    """Live telemetry summary for the floating Network Pulse overlay."""

    on_schedule_pct: float
    headway_compatibility_pct: float
    active_track_capacity_pct: float
    active_trains_count: int
    active_blocks_count: int
    upcoming_blocks_count: int
    compatible_trains_count: int
    caution_trains_count: int
    conflict_trains_count: int


class SectionPossessionSavings(BaseModel):
    """Siloed vs. bundled possession duration per section for KPI bar chart."""

    section_id: str
    section_name: str
    siloed_minutes: int
    bundled_minutes: int
    saved_minutes: int


class AvailabilityTrendPoint(BaseModel):
    """Corridor track availability percentage across 2-hour buckets of the active day."""

    label: str
    minute_start: int
    availability_pct: float


class CorridorLiveStateResponse(BaseModel):
    """Complete live-state snapshot for a corridor at a simulated minute."""

    corridor_id: str
    corridor_name: str
    minute: int
    horizon_minutes: int
    plan_id: Optional[str] = None
    plan_name: Optional[str] = None
    total_length_km: float
    sections: List[LiveSectionSummary]
    active_trains: List[LiveActiveTrain]
    active_blocks: List[LiveActiveBlock]
    next_active_block_minute: Optional[int] = None
    network_pulse: NetworkPulseMetrics
    possession_savings_by_section: List[SectionPossessionSavings]
    availability_trend: List[AvailabilityTrendPoint]
