import contextlib
import time
from collections.abc import Callable
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse

from app.api import demo, furnace, schedules, settings, system, vision, ws
from fastapi.middleware.cors import CORSMiddleware

from app.auth import BasicAuthMiddleware
from app.config import AppConfig, load_config
from app.runtime import Runtime

__all__ = ["AppConfig", "create_app", "create_prod_app"]

_app: FastAPI | None = None


def create_app(config: AppConfig | None = None, now: Callable[[], float] = time.monotonic) -> FastAPI:
    config = config or AppConfig()
    rt = Runtime(config, now)

    @contextlib.asynccontextmanager
    async def lifespan(app: FastAPI):
        if config.start_loops:
            rt.start_loops()
        try:
            yield
        finally:
            if config.start_loops:
                await rt.stop_loops()

    app = FastAPI(title="AIVEX", lifespan=lifespan)
    app.state.config = config
    app.state.runtime = rt

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    for module in (furnace, schedules, settings, vision, system, demo):
        app.include_router(module.router, prefix="/api")
    app.include_router(ws.router)

    if config.static_dir:
        _mount_spa(app, Path(config.static_dir))
    if config.basic_auth_user and config.basic_auth_pass:  # empty strings (compose defaults) disable auth
        app.add_middleware(
            BasicAuthMiddleware, user=config.basic_auth_user, password=config.basic_auth_pass
        )
    origins = [o.strip().rstrip("/") for o in config.cors_origins.split(",") if o.strip()]
    if origins:  # added last = outermost, so preflights are answered before auth
        app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["*"], allow_headers=["*"])
    return app


def _mount_spa(app: FastAPI, root: Path) -> None:
    root = root.resolve()

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str) -> FileResponse:
        if path.startswith("api/") or path == "api":
            raise HTTPException(404, "Not Found")
        target = (root / path).resolve()
        if path and target.is_file() and root in target.parents:
            return FileResponse(target)
        return FileResponse(root / "index.html")


def create_prod_app() -> FastAPI:
    """uvicorn app.main:create_prod_app --factory"""
    return create_app(load_config())


def __getattr__(name: str):
    """Lazy `app` for `uvicorn app.main:app`; importing the module builds nothing."""
    global _app
    if name == "app":
        if _app is None:
            _app = create_prod_app()
        return _app
    raise AttributeError(name)
