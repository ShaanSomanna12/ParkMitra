from pathlib import Path
import sys
import unittest

import cv2
import numpy as np

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from services.host_trust import fetch_host_trust_status
from services.plate_ocr import verify_plate_image
from services.supabase import close_db_pool, get_connection


def _render_plate_jpeg(text: str | None) -> bytes:
    canvas = np.full((220, 620, 3), 242, dtype=np.uint8)
    cv2.rectangle(canvas, (20, 20), (600, 200), (20, 20, 20), 4)
    if text:
        cv2.putText(
            canvas,
            text,
            (55, 138),
            cv2.FONT_HERSHEY_SIMPLEX,
            2.1,
            (15, 15, 15),
            6,
            cv2.LINE_AA,
        )
    ok, encoded = cv2.imencode(".jpg", canvas)
    assert ok, "Could not encode synthetic test plate image"
    return encoded.tobytes()


class LiveSupabaseAndOCRIntegrationTests(unittest.TestCase):
    @classmethod
    def tearDownClass(cls):
        close_db_pool()

    def test_live_database_schema_plate_and_host_profile_roundtrip(self):
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("select id, first_name, last_name from public.accounts limit 1")
                acct = cur.fetchone()
                self.assertIsNotNone(acct, "Need at least one account row in public.accounts")
                account_id, first_name, last_name = acct
                full_name = f"{first_name} {last_name}"

                # 1. Driver vehicle plate registration & vehicle_size persistence
                cur.execute(
                    """
                    insert into public.user_profiles (account_id, license_plate, car_model, vehicle_size)
                    values (%s, %s, %s, %s)
                    on conflict (account_id) do update
                        set license_plate = excluded.license_plate,
                            car_model = excluded.car_model,
                            vehicle_size = excluded.vehicle_size
                    returning license_plate, car_model, vehicle_size
                    """,
                    (account_id, "KA09AB1234", "Tata Nexon EV", "hatchback"),
                )
                self.assertEqual(cur.fetchone(), ("KA09AB1234", "Tata Nexon EV", "hatchback"))

                # 2. Host trust profile roundtrip + 100/100 completeness check
                cur.execute(
                    """
                    insert into public.host_profiles (
                        account_id, contact_phone, emergency_contact_phone,
                        property_type, ownership_status, gov_id_type, gov_id_last4,
                        identity_confirmed, address_proof_confirmed, response_time_label, host_bio
                    )
                    values (%s, %s, %s, %s, %s, %s, %s, true, true, %s, %s)
                    on conflict (account_id) do update
                        set contact_phone = excluded.contact_phone,
                            emergency_contact_phone = excluded.emergency_contact_phone,
                            gov_id_type = excluded.gov_id_type,
                            gov_id_last4 = excluded.gov_id_last4,
                            identity_confirmed = excluded.identity_confirmed,
                            address_proof_confirmed = excluded.address_proof_confirmed,
                            host_bio = excluded.host_bio
                    """,
                    (
                        account_id,
                        "+91 98450 12345",
                        "+91 98450 67890",
                        "independent_house",
                        "homeowner",
                        "aadhaar",
                        "4821",
                        "Within 15 mins",
                        "Gated home driveway in Vijayanagar with CCTV and family on-site.",
                    ),
                )

                trust = fetch_host_trust_status(conn, account_id, full_name=full_name)
                self.assertTrue(trust["profile_complete"])
                self.assertTrue(trust["verified_owner"])
                self.assertEqual(trust["trust_score"], 100)

                # 3. Verify garage columns exist for host space creation
                cur.execute(
                    """
                    select column_name
                    from information_schema.columns
                    where table_schema = 'public' and table_name = 'garages'
                    """
                )
                garage_cols = {row[0] for row in cur.fetchall()}
                for required_col in (
                    "archived_at",
                    "max_vehicle_size",
                    "driveway_length_ft",
                    "driveway_width_ft",
                ):
                    self.assertIn(required_col, garage_cols)

            conn.rollback()

    def test_real_easyocr_match_mismatch_and_unreadable(self):
        plate_img = _render_plate_jpeg("KA09AB1234")
        blank_img = _render_plate_jpeg(None)

        match_res = verify_plate_image(plate_img, "KA09AB1234")
        self.assertEqual(match_res.verdict, "auto_verified")
        self.assertTrue(match_res.is_plate_verified)
        self.assertGreaterEqual(match_res.similarity, 85.0)

        mismatch_res = verify_plate_image(plate_img, "MH12DE9999")
        self.assertEqual(mismatch_res.verdict, "mismatch")
        self.assertFalse(mismatch_res.is_plate_verified)
        self.assertLess(mismatch_res.similarity, 60.0)

        unreadable_res = verify_plate_image(blank_img, "KA09AB1234")
        self.assertEqual(unreadable_res.verdict, "unreadable")
        self.assertFalse(unreadable_res.is_plate_verified)


if __name__ == "__main__":
    unittest.main(verbosity=2)
