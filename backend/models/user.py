from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field

from models.vehicle import VehicleSize
from services.host_trust import (
    GovIdType,
    OwnershipStatus,
    PropertyType,
    ResponseTimeLabel,
)


class UserProfile(BaseModel):
    id: UUID
    email: EmailStr
    full_name: str
    role: Literal["user", "owner"]

    # Kept for frontend compatibility.
    verified_owner: bool = False

    license_plate: str | None = None
    car_model: str | None = None
    vehicle_size: VehicleSize = "sedan"

    created_at: datetime


class UserUpdate(BaseModel):
    full_name: str | None = Field(
        default=None,
        min_length=3,
        max_length=100,
    )
    license_plate: str | None = Field(
        default=None,
        min_length=4,
        max_length=20,
    )
    car_model: str | None = Field(
        default=None,
        min_length=2,
        max_length=100,
    )
    vehicle_size: VehicleSize | None = None


class OwnerGarageSummary(BaseModel):
    parking_id: str
    parking_name: str
    location: str
    address: str
    hourly_rate: Decimal
    score: Decimal
    is_open: bool
    max_vehicle_size: VehicleSize = "sedan"
    driveway_length_ft: Decimal | None = None
    driveway_width_ft: Decimal | None = None
    weekly_bookings: int
    weekly_earnings: Decimal


class OwnerDashboardResponse(BaseModel):
    week_start: date
    week_end: date
    weekly_earnings: Decimal
    weekly_bookings: int
    average_rating: float
    active_spaces: int
    garages: list[OwnerGarageSummary]


class HostTrustProfileUpdate(BaseModel):
    full_name: str | None = Field(
        default=None,
        min_length=3,
        max_length=100,
    )
    contact_phone: str | None = Field(default=None, max_length=25)
    emergency_contact_phone: str | None = Field(default=None, max_length=25)
    property_type: PropertyType = "independent_house"
    ownership_status: OwnershipStatus = "homeowner"
    gov_id_type: GovIdType | None = None
    gov_id_last4: str | None = Field(
        default=None,
        min_length=4,
        max_length=4,
        pattern=r"^[A-Za-z0-9]{4}$",
    )
    identity_confirmed: bool = False
    address_proof_confirmed: bool = False
    response_time_label: ResponseTimeLabel = "Within 30 mins"
    host_bio: str | None = Field(default=None, max_length=600)
    is_resident_onsite: bool = True
    has_gated_entry: bool = True
    provides_qr_gate_check: bool = True
    no_key_handover: bool = True
    women_safe_well_lit: bool = True
    cctv_recording_available: bool = False


class HostTrustProfileResponse(BaseModel):
    account_id: UUID
    full_name: str
    email: EmailStr
    verified_owner: bool = False
    profile_complete: bool = False
    trust_score: int = 0
    missing_steps: list[str] = Field(default_factory=list)
    contact_phone: str | None = None
    emergency_contact_phone: str | None = None
    property_type: PropertyType = "independent_house"
    ownership_status: OwnershipStatus = "homeowner"
    gov_id_type: GovIdType | None = None
    gov_id_last4: str | None = None
    identity_confirmed: bool = False
    address_proof_confirmed: bool = False
    response_time_label: ResponseTimeLabel = "Within 30 mins"
    host_bio: str | None = None
    is_resident_onsite: bool = True
    has_gated_entry: bool = True
    provides_qr_gate_check: bool = True
    no_key_handover: bool = True
    women_safe_well_lit: bool = True
    cctv_recording_available: bool = False
    completed_bookings_count: int = 0
    active_spaces_count: int = 0
    average_rating: float = 0.0
    member_since: datetime | None = None


class MessageResponse(BaseModel):
    message: str
