from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

from models.booking import BookingResponse, BookingStatus


class QRCodeResponse(BaseModel):
    booking_id: UUID
    parking_id: str
    status: BookingStatus
    expected_plate: str | None = None
    qr_token: str
    qr_image_data_url: str


class QRCheckInRequest(BaseModel):
    qr_token: str = Field(min_length=10, max_length=4096)


class QRCheckInResponse(BaseModel):
    booking: BookingResponse
    event_type: str
    message: str


class PlateVerifyResponse(BaseModel):
    booking_id: UUID
    expected_plate: str | None = None
    detected_plate: str | None = None
    raw_ocr_text: str
    similarity: float
    verdict: Literal["auto_verified", "manual_review", "mismatch", "unreadable"]
    verdict_label: str
    is_plate_verified: bool
    booking: BookingResponse


class ManualPlateDecisionRequest(BaseModel):
    approved: bool = True
    corrected_plate: str | None = Field(default=None, max_length=20)
    notes: str | None = Field(default=None, max_length=500)


class PlateStreamVerifyRequest(BaseModel):
    stream_url: str = Field(min_length=8, max_length=2048)


class VerificationLogResponse(BaseModel):
    id: int
    booking_id: UUID
    owner_id: UUID | None = None
    event_type: str
    detected_plate: str | None = None
    expected_plate: str | None = None
    similarity: float | None = None
    notes: str | None = None
    created_at: datetime


class OwnerVerificationDashboardResponse(BaseModel):
    bookings: list[BookingResponse]
    logs: list[VerificationLogResponse]
