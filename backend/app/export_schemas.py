import json
from pathlib import Path

from pydantic import TypeAdapter

from app.main import create_app
from app.vision.contracts import (
    DetectionResult,
    QualityResult,
    StackHeightResult,
    VisionResult,
)


def export_schemas(out_dir: Path) -> list[Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    schemas = {
        "detection.schema.json": TypeAdapter(DetectionResult).json_schema(),
        "quality.schema.json": TypeAdapter(QualityResult).json_schema(),
        "stack_height.schema.json": TypeAdapter(StackHeightResult).json_schema(),
        "vision_result.schema.json": TypeAdapter(VisionResult).json_schema(),
        "openapi.json": create_app().openapi(),
    }
    paths = []
    for name, schema in schemas.items():
        path = out_dir / name
        path.write_text(json.dumps(schema, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        paths.append(path)
    return paths


if __name__ == "__main__":
    target = Path(__file__).resolve().parents[2] / "docs" / "contracts"
    for p in export_schemas(target):
        print(p)
