from typing import Literal


VehicleSize = Literal[
    "two_wheeler",
    "hatchback",
    "sedan",
    "suv",
]

VEHICLE_SIZE_ORDER: tuple[str, ...] = (
    "two_wheeler",
    "hatchback",
    "sedan",
    "suv",
)


def vehicle_fits(
    vehicle_size: str,
    max_vehicle_size: str,
) -> bool:
    try:
        return (
            VEHICLE_SIZE_ORDER.index(vehicle_size)
            <= VEHICLE_SIZE_ORDER.index(max_vehicle_size)
        )
    except ValueError:
        return False
