"""Content hub: manufacturer presets that can be downloaded as schedules."""

from pydantic import BaseModel

from app.furnace.schedule import Schedule, Stage
from app.store.schedules import ScheduleRepo
from app.store.seeds import zirconia_profile

HUB_FOLDER = "콘텐츠허브"
BRANDS = ["3M", "Dentsply", "Ivoclar", "Kuraray"]


class ContentPreset(BaseModel):
    id: str
    brand: str
    product: str
    label: str
    stages: list[Stage]


PRESETS: list[ContentPreset] = [
    ContentPreset(
        id="kuraray-katana-ht", brand="Kuraray", product="KATANA Zirconia HT", label="표준 소성",
        stages=zirconia_profile(1550, 120, final_rate=5),
    ),
    ContentPreset(
        id="3m-lava-esthetic", brand="3M", product="Lava Esthetic", label="표준 소성",
        stages=zirconia_profile(1500, 60, final_rate=8),
    ),
    ContentPreset(
        id="dentsply-cercon-xt-ml", brand="Dentsply", product="Cercon xt ML", label="표준 소성",
        stages=zirconia_profile(1450, 90, final_rate=5),
    ),
]


def search_presets(q: str = "", brand: str | None = None) -> list[ContentPreset]:
    q = q.strip().lower()
    return [
        p
        for p in PRESETS
        if (brand is None or p.brand.lower() == brand.lower())
        and (not q or q in f"{p.brand} {p.product} {p.label}".lower())
    ]


def download_preset(repo: ScheduleRepo, preset_id: str) -> Schedule:
    preset = next((p for p in PRESETS if p.id == preset_id), None)
    if preset is None:
        raise KeyError(preset_id)
    return repo.create(
        Schedule(id=None, name=f"{preset.product} {preset.label}", folder=HUB_FOLDER, stages=preset.stages)
    )
