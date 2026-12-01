from datetime import date, datetime, time
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, Field, model_validator

from models.vehicle import VehicleSize


BookingStatus = Literal[
    "pending",
    "confirmed",
    "checked_in",
    "checked_out",
    "completed",
    "cancelled",
]

Money = Annotated[
    Decimal,
    Field(max_digits=10, decimal_places=2),
]


class BookingCreate(BaseModel):
    parking_id: str
    booking_date: date
    start_time: time
    end_time: time
    expected_plate: str | None = Field(default=None, max_length=20)
    vehicle_size: VehicleSize | None = None

    @model_validator(mode="after")
    def validate_times(self) -> "BookingCreate":
        if self.start_time >= self.end_time:
            raise ValueError("end_time must be after start_time")

        return self


class BookingPlateUpdate(BaseModel):
    expected_plate: str = Field(min_length=4, max_length=20)
    car_model: str | None = Field(default=None, max_length=100)


class BookingResponse(BaseModel):
    id: UUID
    user_id: UUID
    parking_id: str
    booking_date: date
    start_time: time
    end_time: time
    total_price: Money
    status: BookingStatus
    qr_nonce: UUID | None = None
    expected_plate: str | None = None
    vehicle_size: VehicleSize = "sedan"
    detected_plate: str | None = None
    plate_similarity: float | None = None
    is_plate_verified: bool = False
    checked_in_at: datetime | None = None
    checked_out_at: datetime | None = None
    created_at: datetime
    parking_space: dict | None = None
    driver: dict | None = None
