from fastapi import FastAPI
from pydantic import BaseModel


class AppConfig(BaseModel):
    """Application configuration. Fields are added by later tasks."""


def create_app(config: AppConfig | None = None) -> FastAPI:
    app = FastAPI(title="AIVEX")
    app.state.config = config or AppConfig()

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return app
