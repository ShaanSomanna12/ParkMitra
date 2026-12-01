import base64
from datetime import datetime, timedelta, timezone
from io import BytesIO
from uuid import UUID

import jwt
import qrcode

from app.config import get_settings


QR_TOKEN_TYPE = "parkmitra_gate_pass"


def sign_booking_qr_token(
    *,
    booking_id: UUID,
    qr_nonce: UUID,
    parking_id: str,
    expires_at: datetime | None = None,
) -> str:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    default_exp = now + timedelta(hours=48)
    exp = expires_at if expires_at and expires_at > now else default_exp

    payload = {
        "sub": str(booking_id),
        "nonce": str(qr_nonce),
        "parking_id": parking_id,
        "type": QR_TOKEN_TYPE,
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
    }
    return jwt.encode(payload, settings.effective_qr_secret, algorithm="HS256")


def verify_booking_qr_token(qr_token: str) -> dict[str, str]:
    settings = get_settings()
    token = (qr_token or "").strip()
    if not token:
        raise ValueError("QR token is empty.")

    try:
        decoded = jwt.decode(
            token,
            settings.effective_qr_secret,
            algorithms=["HS256"],
        )
    except jwt.ExpiredSignatureError as exc:
        raise ValueError("This QR gate pass has expired.") from exc
    except jwt.InvalidTokenError as exc:
        raise ValueError("Invalid or tampered QR gate pass.") from exc

    if decoded.get("type") != QR_TOKEN_TYPE:
        raise ValueError("Unsupported QR token type.")

    try:
        booking_id = str(UUID(str(decoded["sub"])))
        nonce = str(UUID(str(decoded["nonce"])))
        parking_id = str(decoded["parking_id"]).strip().upper()
    except (KeyError, ValueError, TypeError) as exc:
        raise ValueError("QR gate pass payload is malformed.") from exc

    if not parking_id:
        raise ValueError("QR gate pass is missing parking space ID.")

    return {
        "booking_id": booking_id,
        "nonce": nonce,
        "parking_id": parking_id,
    }


def render_qr_png_data_url(payload: str) -> str:
    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=8,
        border=2,
    )
    qr.add_data(payload)
    qr.make(fit=True)
    image = qr.make_image(fill_color="#0f172a", back_color="#ffffff")

    buffer = BytesIO()
    image.save(buffer, format="PNG")
    encoded = base64.b64encode(buffer.getvalue()).decode("ascii")
    return f"data:image/png;base64,{encoded}"
