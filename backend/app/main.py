import logging
from contextlib import asynccontextmanager
from typing import AsyncGenerator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text

from app.api.bundles import router as bundles_router
from app.api.corridors import router as corridors_router
from app.api.health import router as health_router
from app.api.plans import router as plans_router
from app.api.priority import router as priority_router
from app.api.resources import router as resources_router
from app.api.scenarios import router as scenarios_router
from app.api.sections import router as sections_router
from app.api.seed import router as seed_router
from app.api.tasks import router as tasks_router
from app.api.trains import router as trains_router
from app.api.windows import router as windows_router
from app.config import get_settings

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("unitytrack")


def _ensure_schema_columns(engine: object) -> None:
    """Add new SIH26027 columns to existing tables if upgrading an older local DB."""
    from sqlalchemy.engine import Engine

    assert isinstance(engine, Engine)
    inspector = inspect(engine)
    migrations = [
        ("tasks", "requires_snt_disconnection", "BOOLEAN NOT NULL DEFAULT 0"),
        ("tasks", "direction", "VARCHAR(8) NOT NULL DEFAULT 'UP'"),
        ("tasks", "km_post", "FLOAT"),
        ("train_slots", "direction", "VARCHAR(8) NOT NULL DEFAULT 'UP'"),
        ("block_windows", "direction", "VARCHAR(8) NOT NULL DEFAULT 'UP'"),
        ("planned_blocks", "direction", "VARCHAR(8) NOT NULL DEFAULT 'UP'"),
    ]
    existing_tables = set(inspector.get_table_names())
    with engine.begin() as conn:
        for table, column, ddl in migrations:
            if table not in existing_tables:
                continue
            cols = {c["name"] for c in inspector.get_columns(table)}
            if column not in cols:
                conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {ddl}"))


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """Manage application startup and shutdown lifecycle."""
    settings = get_settings()
    logger.info("Starting UnityTrack API (env: %s)", settings.ENVIRONMENT)
    try:
        from app.database import Base, engine
        Base.metadata.create_all(bind=engine)
        _ensure_schema_columns(engine)
    except Exception as exc:
        logger.warning("Could not auto-create database tables on startup: %s", exc)
    yield
    logger.info("Stopping UnityTrack API")


def create_app() -> FastAPI:
    """Factory creating configured FastAPI application instance."""
    settings = get_settings()

    app = FastAPI(
        title="UnityTrack API",
        description="Decision-support platform for Indian Railways maintenance planning",
        version="0.1.0",
        lifespan=lifespan,
    )

    # Configure CORS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Register Routers
    @app.get("/", tags=["health"], summary="API Root")
    def read_root() -> dict[str, str]:
        """Return service metadata and navigation endpoints."""
        return {
            "name": "UnityTrack API",
            "version": "0.1.0",
            "corridor": "CORR-01",
            "health_url": "/health",
            "docs_url": "/docs",
        }

    app.include_router(health_router)
    app.include_router(corridors_router)
    app.include_router(sections_router)
    app.include_router(tasks_router)
    app.include_router(trains_router)
    app.include_router(windows_router)
    app.include_router(resources_router)
    app.include_router(priority_router)
    app.include_router(bundles_router)
    app.include_router(plans_router)
    app.include_router(scenarios_router)
    app.include_router(seed_router)

    return app


app = create_app()
