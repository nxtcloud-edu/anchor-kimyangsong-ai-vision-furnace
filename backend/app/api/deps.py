from fastapi import HTTPException, Request

from app.furnace.simulator import FurnaceBusyError
from app.runtime import Runtime


def get_rt(request: Request) -> Runtime:
    return request.app.state.runtime


def conflict(reason: str | None) -> HTTPException:
    return HTTPException(status_code=409, detail=reason or "요청을 처리할 수 없습니다")


def busy_conflict(exc: ValueError) -> HTTPException:
    """409 for a simulator refusal. Only the Korean busy reason is shown, never raw exception text."""
    return conflict(str(exc) if isinstance(exc, FurnaceBusyError) else None)
