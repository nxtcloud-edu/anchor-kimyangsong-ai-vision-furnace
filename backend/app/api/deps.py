from fastapi import HTTPException, Request

from app.runtime import Runtime


def get_rt(request: Request) -> Runtime:
    return request.app.state.runtime


def conflict(reason: str | None) -> HTTPException:
    return HTTPException(status_code=409, detail=reason or "요청을 처리할 수 없습니다")
