import logging

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.database import get_db
from app.optimizer.priority import PriorityWeights
from app.schemas.health import HealthResponse

logger = logging.getLogger("unitytrack.health")

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse, summary="Service health status")
def get_health(
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
) -> HealthResponse:
    """Return the health status of UnityTrack API service and database connectivity."""
    db_status = "healthy"
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:  # noqa: BLE001
        logger.warning("Database health check failed: %s", exc)
        db_status = "degraded"

    return HealthResponse(
        status="ok",
        environment=settings.ENVIRONMENT,
        version="0.1.0",
        database=db_status,
    )


@router.get("/api/config/defaults", summary="Canonical optimizer and priority weight defaults")
def get_config_defaults() -> dict[str, object]:
    """Expose canonical priority weights and solver defaults as single source of truth."""
    weights = PriorityWeights()
    return {
        "priority_weights": {
            "criticality": weights.criticality,
            "defect_severity": weights.defect_severity,
            "overdue_ratio": weights.overdue_ratio,
            "traffic_impact": weights.traffic_impact,
        },
        "horizon_days_options": [7, 14, 30],
        "default_horizon_days": 7,
        "coordination_dilation_factor": 1.15,
        "max_spatial_proximity_km": 5.0,
        "max_deadline_alignment_hours": 48,
    }
