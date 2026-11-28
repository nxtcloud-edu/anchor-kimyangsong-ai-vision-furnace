"""Schedule repository."""

import json

from sqlmodel import Session, select

from app.furnace.schedule import Schedule, Stage
from app.store.db import ScheduleRow


def to_schedule(row: ScheduleRow) -> Schedule:
    return Schedule(
        id=row.id,
        name=row.name,
        folder=row.folder,
        favorite=row.favorite,
        stages=[Stage(**s) for s in json.loads(row.stages_json)],
    )


def dump_stages(stages: list[Stage]) -> str:
    return json.dumps([s.model_dump() for s in stages])


class ScheduleRepo:
    def __init__(self, engine):
        self.engine = engine

    def _row(self, session: Session, id: int) -> ScheduleRow:
        row = session.get(ScheduleRow, id)
        if row is None:
            raise KeyError(id)
        return row

    def list(self) -> list[Schedule]:
        with Session(self.engine) as session:
            return [to_schedule(r) for r in session.exec(select(ScheduleRow).order_by(ScheduleRow.id))]

    def get(self, id: int) -> Schedule | None:
        with Session(self.engine) as session:
            row = session.get(ScheduleRow, id)
            return to_schedule(row) if row else None

    def create(self, s: Schedule) -> Schedule:
        with Session(self.engine) as session:
            row = ScheduleRow(
                name=s.name, folder=s.folder, favorite=s.favorite, stages_json=dump_stages(s.stages)
            )
            session.add(row)
            session.commit()
            session.refresh(row)
            return to_schedule(row)

    def update(self, id: int, s: Schedule) -> Schedule:
        with Session(self.engine) as session:
            row = self._row(session, id)
            row.name, row.folder, row.favorite = s.name, s.folder, s.favorite
            row.stages_json = dump_stages(s.stages)
            session.add(row)
            session.commit()
            session.refresh(row)
            return to_schedule(row)

    def delete(self, id: int) -> None:
        with Session(self.engine) as session:
            session.delete(self._row(session, id))
            session.commit()

    def set_favorite(self, id: int, fav: bool) -> Schedule:
        with Session(self.engine) as session:
            row = self._row(session, id)
            row.favorite = fav
            session.add(row)
            session.commit()
            session.refresh(row)
            return to_schedule(row)
