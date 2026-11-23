from math import isfinite
from typing import Iterable

from app.config import KARNATAKA_BOUNDS, SUPPORTED_CITIES, normalize_city


SYDNEY_REFERENCE = (-33.8688, 151.2093)


class CoordinateError(ValueError):
    pass


def validate_karnataka_coordinate(latitude: float, longitude: float) -> bool:
    if not isfinite(latitude) or not isfinite(longitude):
        raise CoordinateError("Coordinates must be finite numbers")

    southwest = KARNATAKA_BOUNDS["southwest"]
    northeast = KARNATAKA_BOUNDS["northeast"]
    if not (southwest[0] <= latitude <= northeast[0]):
        raise CoordinateError(
            f"Latitude {latitude} is outside Karnataka bounds "
            f"[{southwest[0]}, {northeast[0]}]"
        )
    if not (southwest[1] <= longitude <= northeast[1]):
        raise CoordinateError(
            f"Longitude {longitude} is outside Karnataka bounds "
            f"[{southwest[1]}, {northeast[1]}]"
        )
    return True


def shift_sydney_coordinate(
    latitude: float,
    longitude: float,
    target_city: str,
    source_origin: tuple[float, float] = SYDNEY_REFERENCE,
) -> tuple[float, float]:
    canonical = normalize_city(target_city)
    if canonical is None:
        raise CoordinateError(f"Unsupported target city: {target_city}")

    if not isfinite(latitude) or not isfinite(longitude):
        raise CoordinateError("Source coordinates must be finite numbers")

    target = SUPPORTED_CITIES[canonical]
    shifted = (
        float(target["lat"]) + (latitude - source_origin[0]),
        float(target["lng"]) + (longitude - source_origin[1]),
    )
    validate_karnataka_coordinate(*shifted)
    return round(shifted[0], 7), round(shifted[1], 7)


def validate_coordinate_records(records: Iterable[dict]) -> list[str]:
    errors: list[str] = []
    for index, record in enumerate(records):
        try:
            latitude = float(record["latitude"])
            longitude = float(record["longitude"])
            validate_karnataka_coordinate(latitude, longitude)

            city = normalize_city(str(record.get("location") or record.get("city") or ""))
            if city is not None:
                config = SUPPORTED_CITIES[city]
                if abs(latitude - float(config["lat"])) > 1.0 or abs(
                    longitude - float(config["lng"])
                ) > 1.0:
                    raise CoordinateError(
                        f"Record is more than 1 degree from {city} center"
                    )
        except (KeyError, TypeError, ValueError, CoordinateError) as exc:
            errors.append(f"record {index}: {exc}")
    return errors
