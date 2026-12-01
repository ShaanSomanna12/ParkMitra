from datetime import datetime, timedelta, timezone
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, File, HTTPException, UploadFile, status
from psycopg.rows import dict_row

from app.dependencies import CurrentUserDep, OwnerDep, UserClientDep
from models.booking import BookingResponse
from models.verification import (
    ManualPlateDecisionRequest,
    OwnerVerificationDashboardResponse,
    PlateVerifyResponse,
    PlateStreamVerifyRequest,
    QRCheckInRequest,
    QRCheckInResponse,
    QRCodeResponse,
)
from routers.bookings import _get_booking
from services.camera_stream import CameraStreamError, fetch_mjpeg_frame
from services.plate_ocr import (
    PlateVerificationResult,
    normalize_plate,
    verify_plate_image,
)
from services.qr_service import (
    render_qr_png_data_url,
    sign_booking_qr_token,
    verify_booking_qr_token,
)

router = APIRouter(tags=["Verification"])

MAX_IMAGE_BYTES = 10 * 1024 * 1024

try:
    IST = ZoneInfo("Asia/Kolkata")
except ZoneInfoNotFoundError:
    IST = timezone(timedelta(hours=5, minutes=30))


def _insert_verification_log(
    client,
    *,
    booking_id: UUID,
    owner_id: UUID | None,
    event_type: str,
    detected_plate: str | None = None,
    expected_plate: str | None = None,
    similarity: float | None = None,
    notes: str | None = None,
) -> None:
    with client.cursor() as cur:
        cur.execute(
            """
            insert into public.booking_verification_logs (
                booking_id,
                owner_id,
                event_type,
                detected_plate,
                expected_plate,
                similarity,
                notes
            )
            values (%s, %s, %s, %s, %s, %s, %s)
            """,
            (
                booking_id,
                owner_id,
                event_type,
                detected_plate,
                expected_plate,
                similarity,
                notes,
            ),
        )


def _require_owned_booking(client, booking_id: UUID, owner_id: UUID) -> dict:
    booking = _get_booking(client, booking_id)
    if booking["parking_space"]["owner_id"] != owner_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not own the parking space for this booking.",
        )
    return booking


def _persist_plate_verification(
    client,
    *,
    booking_id: UUID,
    owner_id: UUID,
    result: PlateVerificationResult,
) -> PlateVerifyResponse:
    with client.cursor() as cur:
        cur.execute(
            """
            update public.bookings
            set
                detected_plate = %s,
                plate_similarity = %s,
                is_plate_verified = %s
            where id = %s
            """,
            (
                result.detected_plate,
                result.similarity,
                result.is_plate_verified,
                booking_id,
            ),
        )

    if result.verdict == "auto_verified":
        log_event = "plate_verified"
    elif result.verdict == "unreadable":
        log_event = "plate_unreadable"
    else:
        log_event = "plate_mismatch"
    _insert_verification_log(
        client,
        booking_id=booking_id,
        owner_id=owner_id,
        event_type=log_event,
        detected_plate=result.detected_plate,
        expected_plate=result.expected_plate,
        similarity=result.similarity,
        notes=f"{result.verdict_label}. Raw OCR: '{result.raw_ocr_text or 'none'}'.",
    )

    return PlateVerifyResponse(
        booking_id=booking_id,
        expected_plate=result.expected_plate,
        detected_plate=result.detected_plate,
        raw_ocr_text=result.raw_ocr_text,
        similarity=result.similarity,
        verdict=result.verdict,
        verdict_label=result.verdict_label,
        is_plate_verified=result.is_plate_verified,
        booking=_get_booking(client, booking_id),
    )


@router.get(
    "/bookings/{booking_id}/qr",
    response_model=QRCodeResponse,
)
def get_booking_qr(
    booking_id: UUID,
    current_user: CurrentUserDep,
    client: UserClientDep,
) -> QRCodeResponse:
    booking = _get_booking(client, booking_id)
    if booking["user_id"] != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the driver who booked this space can access its gate pass QR.",
        )

    if booking["status"] != "confirmed":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "QR gate pass is only active while booking status is 'confirmed'. "
                f"Current status: '{booking['status']}'."
            ),
        )

    qr_nonce = booking.get("qr_nonce")
    if qr_nonce is None:
        with client.cursor(row_factory=dict_row) as cur:
            cur.execute(
                """
                update public.bookings
                set qr_nonce = coalesce(qr_nonce, gen_random_uuid())
                where id = %s
                returning qr_nonce
                """,
                (booking_id,),
            )
            row = cur.fetchone()
            qr_nonce = row["qr_nonce"]

    booking_end_ist = datetime.combine(
        booking["booking_date"], booking["end_time"], tzinfo=IST
    )
    token = sign_booking_qr_token(
        booking_id=booking["id"],
        qr_nonce=qr_nonce,
        parking_id=booking["parking_id"],
        expires_at=booking_end_ist + timedelta(hours=24),
    )
    data_url = render_qr_png_data_url(token)

    return QRCodeResponse(
        booking_id=booking["id"],
        parking_id=booking["parking_id"],
        status=booking["status"],
        expected_plate=booking.get("expected_plate"),
        qr_token=token,
        qr_image_data_url=data_url,
    )


@router.get(
    "/owner/verification/bookings",
    response_model=OwnerVerificationDashboardResponse,
)
def list_owner_verification_bookings(
    owner: OwnerDep,
    client: UserClientDep,
) -> OwnerVerificationDashboardResponse:
    with client.cursor(row_factory=dict_row) as cur:
        cur.execute(
            """
            select b.id
            from public.bookings b
            join public.garages g on g.parking_id = b.parking_id
            where g.owner_id = %s
              and b.status in ('confirmed', 'checked_in', 'checked_out', 'completed')
            order by
                case b.status
                    when 'checked_in' then 0
                    when 'confirmed' then 1
                    else 2
                end,
                b.booking_date desc,
                b.start_time desc
            limit 40
            """,
            (owner.id,),
        )
        booking_ids = [row["id"] for row in cur.fetchall()]

        cur.execute(
            """
            select
                l.id,
                l.booking_id,
                l.owner_id,
                l.event_type,
                l.detected_plate,
                l.expected_plate,
                l.similarity,
                l.notes,
                l.created_at
            from public.booking_verification_logs l
            join public.bookings b on b.id = l.booking_id
            join public.garages g on g.parking_id = b.parking_id
            where g.owner_id = %s
            order by l.created_at desc
            limit 30
            """,
            (owner.id,),
        )
        logs = cur.fetchall()

    for log in logs:
        if log.get("similarity") is not None:
            log["similarity"] = float(log["similarity"])

    bookings = [_get_booking(client, bid) for bid in booking_ids]
    return OwnerVerificationDashboardResponse(bookings=bookings, logs=logs)


@router.post(
    "/owner/verification/qr-check-in",
    response_model=QRCheckInResponse,
)
def verify_qr_and_check_in(
    payload: QRCheckInRequest,
    owner: OwnerDep,
    client: UserClientDep,
) -> QRCheckInResponse:
    try:
        claims = verify_booking_qr_token(payload.qr_token)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    booking_id = UUID(claims["booking_id"])
    token_nonce = UUID(claims["nonce"])
    token_parking_id = claims["parking_id"]

    booking = _require_owned_booking(client, booking_id, owner.id)

    if booking["parking_id"].upper() != token_parking_id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="QR pass parking space does not match this booking.",
        )

    if booking.get("qr_nonce") != token_nonce:
        _insert_verification_log(
            client,
            booking_id=booking_id,
            owner_id=owner.id,
            event_type="qr_duplicate_blocked",
            expected_plate=booking.get("expected_plate"),
            notes="Blocked QR token with invalid or superseded nonce.",
        )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This QR gate pass has been invalidated or already superseded.",
        )

    if booking["status"] in ("checked_in", "checked_out", "completed"):
        _insert_verification_log(
            client,
            booking_id=booking_id,
            owner_id=owner.id,
            event_type="qr_duplicate_blocked",
            expected_plate=booking.get("expected_plate"),
            notes=f"Duplicate QR scan blocked while status was '{booking['status']}'.",
        )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Duplicate check-in blocked: this booking is already "
                f"{booking['status'].replace('_', ' ')}."
            ),
        )

    if booking["status"] != "confirmed":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Booking cannot be checked in while status is '{booking['status']}'.",
        )

    # Time validity check in IST
    now_ist = datetime.now(IST)
    booking_start = datetime.combine(booking["booking_date"], booking["start_time"], tzinfo=IST)
    booking_end = datetime.combine(booking["booking_date"], booking["end_time"], tzinfo=IST)

    if now_ist < booking_start - timedelta(minutes=60):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Too early to check in. Gate pass opens 60 minutes before "
                f"{booking['booking_date']} {booking['start_time'].strftime('%H:%M')} IST."
            ),
        )

    if now_ist > booking_end + timedelta(minutes=30):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Booking window expired on {booking['booking_date']} at "
                f"{booking['end_time'].strftime('%H:%M')} IST."
            ),
        )

    # Atomic single-use transition
    with client.cursor() as cur:
        cur.execute(
            """
            update public.bookings
            set
                status = 'checked_in',
                checked_in_at = now()
            where
                id = %s
                and qr_nonce = %s
                and status = 'confirmed'
            returning id
            """,
            (booking_id, token_nonce),
        )
        updated = cur.fetchone()

    if updated is None:
        _insert_verification_log(
            client,
            booking_id=booking_id,
            owner_id=owner.id,
            event_type="qr_duplicate_blocked",
            expected_plate=booking.get("expected_plate"),
            notes="Concurrent duplicate QR check-in prevented by atomic guard.",
        )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Duplicate check-in blocked: booking was already checked in.",
        )

    _insert_verification_log(
        client,
        booking_id=booking_id,
        owner_id=owner.id,
        event_type="qr_verified",
        expected_plate=booking.get("expected_plate"),
        notes=f"Owner verified QR gate pass at {booking['parking_id']}.",
    )

    updated_booking = _get_booking(client, booking_id)
    return QRCheckInResponse(
        booking=updated_booking,
        event_type="qr_verified",
        message="QR Gate Pass verified. Driver checked in.",
    )


@router.post(
    "/owner/verification/{booking_id}/plate-check",
    response_model=PlateVerifyResponse,
)
async def verify_booking_vehicle_plate(
    booking_id: UUID,
    owner: OwnerDep,
    client: UserClientDep,
    image: UploadFile = File(...),
) -> PlateVerifyResponse:
    booking = _require_owned_booking(client, booking_id, owner.id)

    if booking["status"] != "checked_in":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Vehicle plate verification is only available for checked-in bookings. "
                f"Current status: '{booking['status']}'."
            ),
        )

    image_bytes = await image.read()
    if not image_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image is empty.",
        )
    if len(image_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Uploaded image exceeds the 10 MB limit.",
        )

    try:
        result = verify_plate_image(image_bytes, booking.get("expected_plate"))
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    return _persist_plate_verification(
        client,
        booking_id=booking_id,
        owner_id=owner.id,
        result=result,
    )


@router.post(
    "/owner/verification/{booking_id}/plate-check-stream",
    response_model=PlateVerifyResponse,
)
def verify_booking_vehicle_stream(
    booking_id: UUID,
    payload: PlateStreamVerifyRequest,
    owner: OwnerDep,
    client: UserClientDep,
) -> PlateVerifyResponse:
    booking = _require_owned_booking(client, booking_id, owner.id)

    if booking["status"] != "checked_in":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Vehicle plate verification is only available for checked-in bookings. "
                f"Current status: '{booking['status']}'."
            ),
        )

    try:
        image_bytes = fetch_mjpeg_frame(payload.stream_url)
    except CameraStreamError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=str(exc),
        ) from exc

    try:
        result = verify_plate_image(image_bytes, booking.get("expected_plate"))
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    return _persist_plate_verification(
        client,
        booking_id=booking_id,
        owner_id=owner.id,
        result=result,
    )


@router.post(
    "/owner/verification/{booking_id}/plate-override",
    response_model=BookingResponse,
)
def override_plate_verification(
    booking_id: UUID,
    payload: ManualPlateDecisionRequest,
    owner: OwnerDep,
    client: UserClientDep,
) -> dict:
    booking = _require_owned_booking(client, booking_id, owner.id)

    if booking["status"] != "checked_in":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Plate confirmation is only valid while booking is checked in.",
        )

    corrected = normalize_plate(payload.corrected_plate)
    new_detected = corrected or booking.get("detected_plate")

    with client.cursor() as cur:
        cur.execute(
            """
            update public.bookings
            set
                is_plate_verified = %s,
                detected_plate = coalesce(%s, detected_plate)
            where id = %s
            """,
            (payload.approved, new_detected, booking_id),
        )

    _insert_verification_log(
        client,
        booking_id=booking_id,
        owner_id=owner.id,
        event_type="plate_manual_confirmed" if payload.approved else "plate_mismatch",
        detected_plate=new_detected,
        expected_plate=booking.get("expected_plate"),
        similarity=booking.get("plate_similarity"),
        notes=payload.notes
        or (
            "Owner manually confirmed vehicle plate."
            if payload.approved
            else "Owner flagged vehicle plate mismatch."
        ),
    )

    return _get_booking(client, booking_id)


@router.post(
    "/owner/verification/{booking_id}/check-out",
    response_model=BookingResponse,
)
def owner_check_out_booking(
    booking_id: UUID,
    owner: OwnerDep,
    client: UserClientDep,
) -> dict:
    booking = _require_owned_booking(client, booking_id, owner.id)

    if booking["status"] != "checked_in":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot check out booking while status is '{booking['status']}'.",
        )

    with client.cursor() as cur:
        cur.execute(
            """
            update public.bookings
            set
                status = 'completed',
                checked_out_at = now()
            where id = %s
              and status = 'checked_in'
            returning id
            """,
            (booking_id,),
        )
        updated = cur.fetchone()

    if updated is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Booking could not be checked out in its current state.",
        )

    _insert_verification_log(
        client,
        booking_id=booking_id,
        owner_id=owner.id,
        event_type="checked_out",
        detected_plate=booking.get("detected_plate"),
        expected_plate=booking.get("expected_plate"),
        similarity=booking.get("plate_similarity"),
        notes="Owner completed gate check-out.",
    )

    return _get_booking(client, booking_id)
