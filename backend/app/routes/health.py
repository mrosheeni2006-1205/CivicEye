import logging

from fastapi import APIRouter, HTTPException
from sqlalchemy.exc import SQLAlchemyError

from app.schemas.health import DatabaseHealthResponse, HealthResponse
from app.services.database import check_database_connection

logger = logging.getLogger(__name__)
router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    return HealthResponse()


@router.get("/health/database", response_model=DatabaseHealthResponse)
def database_health_check() -> DatabaseHealthResponse:
    try:
        check_database_connection()
    except (ImportError, SQLAlchemyError) as exc:
        logger.warning("Database health check failed: %s", exc)
        raise HTTPException(
            status_code=503,
            detail={"status": "unavailable", "database": "disconnected"},
        ) from exc

    return DatabaseHealthResponse()
