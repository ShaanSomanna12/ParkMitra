from datetime import datetime, time
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, model_validator

from models.vehicle import VehicleSize
from services.host_trust import OwnershipStatus, PropertyType


ParkingLocation = Literal[
    "Bengaluru",
    "Bangalore",
    "Mysuru",
    "Mysore",
    "Mangaluru",
    "Mangalore",
    "Hubballi",
    "Hubli",
]


class AvailabilityWindow(BaseModel):
    day_of_week: int = Field(ge=0, le=6)
    start_time: time
    end_time: time

    @model_validator(mode="after")
    def validate_times(self) -> "AvailabilityWindow":
        if self.start_time >= self.end_time:
            raise ValueError("end_time must be after start_time")

        return self


class ParkingCreate(BaseModel):
    parking_name: str = Field(min_length=2, max_length=120)
    location: ParkingLocation
    address: str = Field(min_length=5, max_length=250)

    hourly_rate: Decimal = Field(
        gt=0,
        max_digits=10,
        decimal_places=2,
    )

    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)

    description: str | None = Field(
        default=None,
        max_length=2000,
    )

    has_lighting: bool = False
    has_cctv: bool = False
    is_covered: bool = False
    is_open: bool = True
    max_vehicle_size: VehicleSize = "sedan"
    driveway_length_ft: Decimal | None = Field(default=None, gt=0, max_digits=6, decimal_places=2)
    driveway_width_ft: Decimal | None = Field(default=None, gt=0, max_digits=6, decimal_places=2)

    availability: list[AvailabilityWindow] = Field(
        default_factory=list
    )


class ParkingUpdate(BaseModel):
    parking_name: str | None = Field(
        default=None,
        min_length=2,
        max_length=120,
    )

    location: ParkingLocation | None = None

    address: str | None = Field(
        default=None,
        min_length=5,
        max_length=250,
    )

    hourly_rate: Decimal | None = Field(
        default=None,
        gt=0,
        max_digits=10,
        decimal_places=2,
    )

    latitude: float | None = Field(
        default=None,
        ge=-90,
        le=90,
    )

    longitude: float | None = Field(
        default=None,
        ge=-180,
        le=180,
    )

    description: str | None = Field(
        default=None,
        max_length=2000,
    )

    has_lighting: bool | None = None
    has_cctv: bool | None = None
    is_covered: bool | None = None
    is_open: bool | None = None
    max_vehicle_size: VehicleSize | None = None
    driveway_length_ft: Decimal | None = Field(default=None, gt=0, max_digits=6, decimal_places=2)
    driveway_width_ft: Decimal | None = Field(default=None, gt=0, max_digits=6, decimal_places=2)

    availability: list[AvailabilityWindow] | None = None


class OwnerSummary(BaseModel):
    id: UUID
    full_name: str
    verified_owner: bool = False
    trust_score: int = 0
    property_type: PropertyType = "independent_house"
    ownership_status: OwnershipStatus = "homeowner"
    gov_id_verified: bool = False
    gov_id_label: str | None = None
    address_proof_confirmed: bool = False
    contact_phone_masked: str | None = None
    emergency_support_available: bool = False
    response_time_label: str = "Within 30 mins"
    host_bio: str | None = None
    is_resident_onsite: bool = True
    has_gated_entry: bool = True
    provides_qr_gate_check: bool = True
    no_key_handover: bool = True
    women_safe_well_lit: bool = True
    cctv_recording_available: bool = False
    completed_bookings_count: int = 0
    member_since: datetime | None = None


class ParkingResponse(BaseModel):
    parking_id: str
    owner_id: UUID

    parking_name: str
    location: ParkingLocation
    address: str

    hourly_rate: Decimal
    score: Decimal
    max_vehicle_size: VehicleSize = "sedan"
    driveway_length_ft: Decimal | None = None
    driveway_width_ft: Decimal | None = None

    is_open: bool

    latitude: float
    longitude: float

    has_lighting: bool
    has_cctv: bool
    is_covered: bool

    description: str | None = None

    created_at: datetime

    availability: list[AvailabilityWindow] = Field(
        default_factory=list
    )

    owner: OwnerSummary | None = None

    review_count: int = 0


class ParkingSearchResult(ParkingResponse):
    recommendation_score: float
    label: str