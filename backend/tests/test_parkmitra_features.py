from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
import io
import os
from pathlib import Path
import sys
import unittest
from unittest.mock import patch
from uuid import UUID, uuid4

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ.setdefault("QR_JWT_SECRET", "parkmitra-unit-test-qr-secret-key-2026")

from fastapi import HTTPException
from pydantic import ValidationError

from app.config import get_settings
from app.dependencies import CurrentUser, get_current_user, require_owner
from app.main import app
from models.parking import ParkingCreate
from models.user import HostTrustProfileUpdate, UserUpdate
from models.verification import (
    ManualPlateDecisionRequest,
    PlateStreamVerifyRequest,
    QRCheckInRequest,
)
from routers import parking as parking_router
from routers import users as users_router
from routers import verification as verification_router
from services import camera_stream, host_trust, plate_ocr, qr_service


class _DummyCursor:
    def __init__(self, handler=None):
        self._handler = handler
        self._rows = []

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def execute(self, sql, params=None):
        if self._handler:
            self._rows = self._handler(sql, params) or []
        else:
            self._rows = []

    def executemany(self, _sql, _seq):
        return None

    def fetchone(self):
        return self._rows[0] if self._rows else None

    def fetchall(self):
        return list(self._rows)


class _DummyConnection:
    def __init__(self, handler=None):
        self._handler = handler

    def cursor(self, **_kwargs):
        return _DummyCursor(self._handler)

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False


class FakeHTTPResponse:
    def __init__(self, payload: bytes, content_type: str):
        self._stream = io.BytesIO(payload)
        self.headers = {"Content-Type": content_type}

    def read(self, size: int = -1) -> bytes:
        return self._stream.read(size)

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False


class ParkMitraFeatureTests(unittest.TestCase):
    def setUp(self):
        get_settings.cache_clear()
        self.owner_user = CurrentUser(
            id=UUID("11111111-1111-1111-1111-111111111111"),
            email="host@example.com",
            role="owner",
            full_name="Asha Rao",
            verified_owner=True,
            access_token="test-token",
        )
        self.driver_user = CurrentUser(
            id=UUID("22222222-2222-2222-2222-222222222222"),
            email="driver@example.com",
            role="user",
            full_name="Kiran Kumar",
            verified_owner=False,
            access_token="test-token",
        )

    # 1. Compulsory auth guards & OpenAPI security metadata
    def test_protected_routes_and_auth_dependencies(self):
        with self.assertRaises(HTTPException) as ctx:
            get_current_user(credentials=None)
        self.assertEqual(ctx.exception.status_code, 401)

        with self.assertRaises(HTTPException) as owner_ctx:
            require_owner(self.driver_user)
        self.assertEqual(owner_ctx.exception.status_code, 403)

        paths = app.openapi()["paths"]
        for path, method in (
            ("/parking", "get"),
            ("/parking", "post"),
            ("/parking/search", "get"),
            ("/users/me", "get"),
            ("/users/me", "patch"),
            ("/users/me/host-profile", "get"),
            ("/users/me/host-profile", "put"),
            ("/owner/verification/qr-check-in", "post"),
            ("/owner/verification/{booking_id}/plate-check-stream", "post"),
        ):
            self.assertIn(path, paths)
            self.assertIn("security", paths[path][method], f"{method.upper()} {path} must require auth")

    # 2. Vehicle number plate normalization & update validation
    def test_vehicle_plate_normalization_and_update_me(self):
        self.assertEqual(plate_ocr.normalize_plate("ka-09 ab 1234"), "KA09AB1234")
        self.assertIsNone(plate_ocr.normalize_plate("   "))

        with self.assertRaises(ValidationError):
            UserUpdate(license_plate="KA1")

        recorded_queries = []

        def _handler(sql, params):
            recorded_queries.append((sql, params))
            if "from public.user_profiles" in sql.lower() and "select" in sql.lower():
                return []
            return []

        dummy_conn = _DummyConnection(_handler)
        expected_profile = {
            "id": self.driver_user.id,
            "email": self.driver_user.email,
            "full_name": self.driver_user.full_name,
            "role": "user",
            "verified_owner": False,
            "license_plate": "KA09AB1234",
            "car_model": "Tata Nexon EV",
            "vehicle_size": "hatchback",
            "created_at": datetime.now(timezone.utc),
        }
        payload = UserUpdate(
            license_plate="ka-09 ab 1234",
            car_model="Tata Nexon EV",
            vehicle_size="hatchback",
        )
        with (
            patch("routers.users.get_connection", return_value=dummy_conn),
            patch("routers.users._get_profile", return_value=expected_profile),
        ):
            updated = users_router.update_me(payload=payload, current_user=self.driver_user)

        self.assertEqual(updated["license_plate"], "KA09AB1234")
        self.assertEqual(updated["vehicle_size"], "hatchback")
        upsert_params = next(p for sql, p in recorded_queries if "insert into public.user_profiles" in sql.lower())
        self.assertEqual(upsert_params[1], "KA09AB1234")
        self.assertEqual(upsert_params[2], "Tata Nexon EV")
        self.assertEqual(upsert_params[3], "hatchback")

    # 3. Host Trust Profile completeness & hosting guard
    def test_host_trust_scoring_and_validation(self):
        partial = host_trust.compute_host_trust(
            {
                "contact_phone": "+91 98450 12345",
                "gov_id_type": "aadhaar",
                "gov_id_last4": "4821",
                "identity_confirmed": True,
                "address_proof_confirmed": True,
            },
            full_name="Asha Rao",
        )
        self.assertFalse(partial["profile_complete"])
        self.assertFalse(partial["verified_owner"])
        self.assertGreaterEqual(len(partial["missing_steps"]), 2)

        complete = host_trust.compute_host_trust(
            {
                "contact_phone": "+91 98450 12345",
                "emergency_contact_phone": "+91 98450 67890",
                "gov_id_type": "aadhaar",
                "gov_id_last4": "4821",
                "identity_confirmed": True,
                "address_proof_confirmed": True,
                "host_bio": "Gated home driveway in Mysuru with family on-site.",
            },
            full_name="Asha Rao",
        )
        self.assertTrue(complete["profile_complete"])
        self.assertTrue(complete["verified_owner"])
        self.assertEqual(complete["trust_score"], 100)
        self.assertEqual(host_trust.mask_phone("+91 98450 12345"), "••••••2345")

        bad_host_payload = HostTrustProfileUpdate(
            gov_id_type=None,
            gov_id_last4="4821",
            identity_confirmed=True,
        )
        with (
            patch("routers.users._ensure_owner_role"),
            self.assertRaises(HTTPException) as ctx,
        ):
            users_router.update_host_profile(bad_host_payload, self.owner_user)
        self.assertEqual(ctx.exception.status_code, 422)

    def test_create_parking_blocks_incomplete_and_allows_complete_host_profile(self):
        payload = ParkingCreate(
            parking_name="Vijayanagar Home Bay",
            location="Mysuru",
            address="2nd Stage, Vijayanagar, Mysuru",
            hourly_rate=Decimal("45.00"),
            latitude=12.315,
            longitude=76.621,
            max_vehicle_size="sedan",
        )

        # Incomplete host profile -> 403 Forbidden
        with (
            patch(
                "routers.parking.fetch_host_trust_status",
                return_value={
                    "profile_complete": False,
                    "missing_steps": ["Add a backup / family phone number"],
                },
            ),
            self.assertRaises(HTTPException) as ctx,
        ):
            parking_router.create_parking(payload, self.owner_user, _DummyConnection())
        self.assertEqual(ctx.exception.status_code, 403)
        self.assertIn("Complete all Host Profile details", ctx.exception.detail)

        # Complete host profile -> 201 Created space dict
        dummy_conn = _DummyConnection(
            lambda sql, _p: [(1,)] if "from public.garages" in sql.lower() else []
        )
        fake_space = {"parking_id": "PARK-002", "parking_name": payload.parking_name}
        with (
            patch(
                "routers.parking.fetch_host_trust_status",
                return_value={"profile_complete": True, "missing_steps": []},
            ),
            patch("routers.parking._get_space", return_value=fake_space),
        ):
            created = parking_router.create_parking(payload, self.owner_user, dummy_conn)
        self.assertEqual(created["parking_id"], "PARK-002")

    # 4. QR Gate Pass signing, duplicate check-in block & plate stream OCR
    def test_qr_token_roundtrip_and_duplicate_checkin_block(self):
        booking_id = uuid4()
        nonce = uuid4()
        token = qr_service.sign_booking_qr_token(
            booking_id=booking_id,
            qr_nonce=nonce,
            parking_id="PARK-001",
            expires_at=datetime.now(timezone.utc) + timedelta(hours=4),
        )
        decoded = qr_service.verify_booking_qr_token(token)
        self.assertEqual(decoded["booking_id"], str(booking_id))
        self.assertEqual(decoded["nonce"], str(nonce))
        self.assertEqual(decoded["parking_id"], "PARK-001")
        self.assertTrue(qr_service.render_qr_png_data_url(token).startswith("data:image/png;base64,"))

        with self.assertRaises(ValueError):
            qr_service.verify_booking_qr_token(token[:-4] + "XXXX")

        checked_in_booking = {
            "id": booking_id,
            "user_id": self.driver_user.id,
            "parking_id": "PARK-001",
            "booking_date": date.today(),
            "start_time": time(9, 0),
            "end_time": time(23, 0),
            "total_price": Decimal("90.00"),
            "status": "checked_in",
            "qr_nonce": nonce,
            "expected_plate": "KA09AB1234",
            "parking_space": {"owner_id": self.owner_user.id},
        }
        with (
            patch("routers.verification._require_owned_booking", return_value=checked_in_booking),
            patch("routers.verification._insert_verification_log") as log_mock,
            self.assertRaises(HTTPException) as ctx,
        ):
            verification_router.verify_qr_and_check_in(
                QRCheckInRequest(qr_token=token),
                self.owner_user,
                _DummyConnection(),
            )
        self.assertEqual(ctx.exception.status_code, 409)
        self.assertIn("Duplicate check-in blocked", ctx.exception.detail)
        self.assertEqual(log_mock.call_args.kwargs["event_type"], "qr_duplicate_blocked")

    def test_plate_stream_check_and_manual_override(self):
        booking_id = uuid4()
        checked_in_booking = {
            "id": booking_id,
            "user_id": self.driver_user.id,
            "parking_id": "PARK-001",
            "booking_date": date.today(),
            "start_time": time(9, 0),
            "end_time": time(23, 0),
            "total_price": Decimal("90.00"),
            "status": "checked_in",
            "qr_nonce": uuid4(),
            "expected_plate": "KA09AB1234",
            "detected_plate": "KA09AB1234",
            "plate_similarity": Decimal("100.00"),
            "is_plate_verified": True,
            "checked_in_at": datetime.now(timezone.utc),
            "checked_out_at": None,
            "created_at": datetime.now(timezone.utc),
            "parking_space": {
                "parking_id": "PARK-001",
                "owner_id": self.owner_user.id,
                "parking_name": "Vijayanagar Bay",
                "location": "Mysuru",
                "address": "2nd Stage",
                "hourly_rate": Decimal("45.00"),
                "max_vehicle_size": "sedan",
                "has_lighting": True,
                "has_cctv": True,
                "is_covered": True,
            },
            "driver": {"id": self.driver_user.id, "full_name": "Kiran Kumar"},
            "payment": None,
        }
        ocr_match = plate_ocr.PlateVerificationResult(
            expected_plate="KA09AB1234",
            detected_plate="KA09AB1234",
            raw_ocr_text="KA 09 AB 1234",
            similarity=100.0,
            verdict="auto_verified",
            verdict_label="Auto-Verified",
            is_plate_verified=True,
        )

        with (
            patch("routers.verification._require_owned_booking", return_value=checked_in_booking),
            patch("routers.verification.fetch_mjpeg_frame", return_value=b"\xff\xd8JPEG\xff\xd9"),
            patch("routers.verification.verify_plate_image", return_value=ocr_match),
            patch("routers.verification._get_booking", return_value=checked_in_booking),
            patch("routers.verification._insert_verification_log") as log_mock,
        ):
            res = verification_router.verify_booking_vehicle_stream(
                booking_id,
                PlateStreamVerifyRequest(stream_url="http://192.168.1.5:8080/video"),
                self.owner_user,
                _DummyConnection(),
            )
        self.assertEqual(res.verdict, "auto_verified")
        self.assertTrue(res.is_plate_verified)
        self.assertEqual(log_mock.call_args.kwargs["event_type"], "plate_verified")

        with (
            patch("routers.verification._require_owned_booking", return_value=checked_in_booking),
            patch("routers.verification._get_booking", return_value=checked_in_booking),
            patch("routers.verification._insert_verification_log") as override_log,
        ):
            verification_router.override_plate_verification(
                booking_id,
                ManualPlateDecisionRequest(approved=True, corrected_plate="KA09AB1234"),
                self.owner_user,
                _DummyConnection(),
            )
        self.assertEqual(override_log.call_args.kwargs["event_type"], "plate_manual_confirmed")

    # 5. Live phone IP camera validation & MJPEG stream fallback
    def test_camera_stream_validation_and_base_url_fallback(self):
        for bad_url in (
            "ftp://192.168.1.5:8080/video",
            "http://example.com/video",
            "http://8.8.8.8:8080/video",
            "http://user:pass@192.168.1.5:8080/video",
        ):
            with self.assertRaises(camera_stream.CameraStreamError):
                camera_stream._validate_stream_url(bad_url)

        mjpeg_payload = b"--frame\r\nContent-Type: image/jpeg\r\n\r\n\xff\xd8FAKEJPEG\xff\xd9\r\n"

        class _FakeOpener:
            def __init__(self):
                self.urls = []

            def open(self, req, timeout=5):
                self.urls.append(req.full_url)
                if req.full_url.endswith("/video"):
                    return FakeHTTPResponse(mjpeg_payload, "multipart/x-mixed-replace; boundary=frame")
                return FakeHTTPResponse(b"<html>IP Webcam</html>", "text/html")

        fake_opener = _FakeOpener()
        with patch("services.camera_stream.urllib.request.build_opener", return_value=fake_opener):
            frame = camera_stream.fetch_mjpeg_frame("http://192.168.43.1:8080")

        self.assertEqual(frame, b"\xff\xd8FAKEJPEG\xff\xd9")
        self.assertEqual(
            fake_opener.urls,
            [
                "http://192.168.43.1:8080",
                "http://192.168.43.1:8080/shot.jpg",
                "http://192.168.43.1:8080/video",
            ],
        )


if __name__ == "__main__":
    unittest.main(verbosity=2)
