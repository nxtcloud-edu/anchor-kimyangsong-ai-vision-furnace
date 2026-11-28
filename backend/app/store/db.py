"""SQLite engine, table rows and initialisation."""

from sqlalchemy.pool import StaticPool
from sqlmodel import Field, Session, SQLModel, create_engine, select


class ScheduleRow(SQLModel, table=True):
    __tablename__ = "schedule"
    id: int | None = Field(default=None, primary_key=True)
    name: str
    folder: str = ""
    favorite: bool = False
    stages_json: str


class SettingsRow(SQLModel, table=True):
    __tablename__ = "settings"
    id: int = Field(default=1, primary_key=True)
    data_json: str


def make_engine(url: str = "sqlite:///./furnace.db"):
    if url in ("sqlite://", "sqlite:///:memory:"):
        return create_engine(url, connect_args={"check_same_thread": False}, poolclass=StaticPool)
    return create_engine(url, connect_args={"check_same_thread": False})


def init_db(engine, seed: bool = True) -> None:
    SQLModel.metadata.create_all(engine)
    if seed:
        from app.store.seeds import seed_schedules

        with Session(engine) as session:
            if session.exec(select(ScheduleRow).limit(1)).first() is None:
                seed_schedules(session)
                session.commit()
