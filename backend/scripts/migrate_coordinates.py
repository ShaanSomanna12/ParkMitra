import argparse
import json
import re
import sys
from pathlib import Path
from typing import Iterable

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.config import SUPPORTED_CITIES
from services.geospatial import (
    SYDNEY_REFERENCE,
    CoordinateError,
    shift_sydney_coordinate,
    validate_coordinate_records,
)


CITY_PATTERN = re.compile(
    r"^\|\s*\*\*(Mysuru|Bengaluru|Mangaluru|Hubballi)\*\*",
    re.MULTILINE,
)


def parse_plan(plan_path: Path) -> dict[str, dict]:
    text = plan_path.read_text(encoding="utf-8")
    cities = {}
    for match in CITY_PATTERN.finditer(text):
        city = match.group(1)
        line = text[match.start():text.find("\n", match.start())]
        coordinates = re.findall(r"`([0-9]+\.[0-9]+)`", line)
        if len(coordinates) < 2:
            continue
        latitude, longitude = coordinates[:2]
        cities[city] = {
            "lat": float(latitude),
            "lng": float(longitude),
        }
    if set(cities) != set(SUPPORTED_CITIES):
        raise ValueError("Migration plan must define all four supported city centers")
    return cities


def read_records(input_path: Path) -> list[dict]:
    data = json.loads(input_path.read_text(encoding="utf-8"))
    if isinstance(data, dict):
        data = data.get("records", data.get("garages", []))
    if not isinstance(data, list):
        raise ValueError("Input JSON must contain a list or a records/garages list")
    return data


def migrate(records: Iterable[dict], target_city: str) -> list[dict]:
    migrated = []
    for record in records:
        item = dict(record)
        source_lat = float(item.get("latitude", item.get("lat")))
        source_lng = float(item.get("longitude", item.get("lng")))
        latitude, longitude = shift_sydney_coordinate(
            source_lat,
            source_lng,
            target_city,
        )
        item["latitude"] = latitude
        item["longitude"] = longitude
        item["location"] = target_city
        migrated.append(item)
    return migrated


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Validate or migrate ParkMitra coordinates to Karnataka"
    )
    parser.add_argument("--plan", type=Path, default=Path("parkmitra_karnataka_map_migration_plan.md"))
    parser.add_argument("--input", type=Path)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--target-city", default="Mysuru")
    parser.add_argument("--validate-only", action="store_true")
    args = parser.parse_args()

    try:
        plan_cities = parse_plan(args.plan)
        if args.validate_only:
            print(json.dumps({"valid": True, "cities": plan_cities}, indent=2))
            return 0
        if not args.input:
            raise ValueError("--input is required unless --validate-only is used")

        records = read_records(args.input)
        migrated = migrate(records, args.target_city)
        errors = validate_coordinate_records(migrated)
        if errors:
            raise CoordinateError("; ".join(errors))

        result = {
            "source_origin": list(SYDNEY_REFERENCE),
            "target_city": args.target_city,
            "records": migrated,
            "record_count": len(migrated),
        }
        rendered = json.dumps(result, indent=2)
        if args.output:
            args.output.write_text(rendered, encoding="utf-8")
        else:
            print(rendered)
        return 0
    except (FileNotFoundError, json.JSONDecodeError, KeyError, TypeError, ValueError, CoordinateError) as exc:
        print(json.dumps({"valid": False, "error": str(exc)}, indent=2))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
