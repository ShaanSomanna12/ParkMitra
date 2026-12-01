from datetime import datetime
import re
from typing import Any, Literal
from uuid import UUID

PropertyType = Literal[
    "independent_house",
    "gated_compound",
    "villa",
    "apartment_stilt",
    "commercial_driveway",
]

OwnershipStatus = Literal[
    "homeowner",
    "authorized_tenant",
    "society_approved",
]

GovIdType = Literal[
    "aadhaar",
    "pan",
    "driving_licence",
    "voter_id",
]

ResponseTimeLabel = Literal[
    "Within 15 mins",
    "Within 30 mins",
    "Within 1 hr",
]

SAFETY_FLAG_KEYS = (
    "is_resident_onsite",
    "has_gated_entry",
    "provides_qr_gate_check",
    "no_key_handover",
    "women_safe_well_lit",
    "cctv_recording_available",
)

PROPERTY_TYPE_LABELS: dict[str, str] = {
    "independent_house": "Independent House",
    "gated_compound": "Gated Compound",
    "villa": "Residential Villa",
    "apartment_stilt": "Apartment Stilt Bay",
    "commercial_driveway": "Verified Driveway",
}

OWNERSHIP_STATUS_LABELS: dict[str, str] = {
    "homeowner": "Property Homeowner",
    "authorized_tenant": "Authorized Resident",
    "society_approved": "RWA / Society Approved",
}

GOV_ID_LABELS: dict[str, str] = {
    "aadhaar": "Aadhaar",
    "pan": "PAN Card",
    "driving_licence": "Driving Licence",
    "voter_id": "Voter ID",
}


def default_host_profile_fields() -> dict[str, Any]:
    """Return baseline host trust defaults before a host completes verification."""
    return {
        "contact_phone": None,
        "emergency_contact_phone": None,
        "property_type": "independent_house",
        "ownership_status": "homeowner",
        "gov_id_type": None,
        "gov_id_last4": None,
        "identity_confirmed": False,
        "address_proof_confirmed": False,
        "response_time_label": "Within 30 mins",
        "host_bio": None,
        "is_resident_onsite": True,
        "has_gated_entry": True,
        "provides_qr_gate_check": True,
        "no_key_handover": True,
        "women_safe_well_lit": True,
        "cctv_recording_available": False,
    }


def normalize_phone(value: str | None) -> str | None:
    """Normalize a phone string and validate 10-15 digits when non-empty."""
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    digits = re.sub(r"\D", "", cleaned)
    if len(digits) < 10 or len(digits) > 15:
        raise ValueError("Enter a valid 10 to 15 digit phone number.")
    return cleaned


def mask_phone(value: str | None) -> str | None:
    """Mask all but the last four digits of a verified phone number."""
    if not value:
        return None
    digits = re.sub(r"\D", "", value)
    if len(digits) < 4:
        return None
    return f"••••••{digits[-4:]}"


def compute_host_trust(
    profile_row: dict[str, Any] | None,
    *,
    full_name: str | None = None,
) -> dict[str, Any]:
    """Compute host trust score, profile completeness, and remaining checklist steps."""
    data = {**default_host_profile_fields(), **(profile_row or {})}

    contact_digits = re.sub(r"\D", "", data.get("contact_phone") or "")
    emergency_digits = re.sub(r"\D", "", data.get("emergency_contact_phone") or "")
    has_name = (
        True
        if full_name is None
        else len(full_name.strip().split()) >= 2
    )
    has_contact = len(contact_digits) >= 10
    has_emergency = len(emergency_digits) >= 10
    has_gov_id = bool(
        data.get("gov_id_type")
        and data.get("gov_id_last4")
        and len(str(data.get("gov_id_last4")).strip()) == 4
        and data.get("identity_confirmed")
    )
    has_property = bool(
        data.get("property_type")
        and data.get("ownership_status")
        and data.get("address_proof_confirmed")
    )
    has_bio = len((data.get("host_bio") or "").strip()) >= 10
    safety_count = sum(1 for key in SAFETY_FLAG_KEYS if bool(data.get(key)))

    score = 0
    missing_steps: list[str] = []

    if not has_name:
        missing_steps.append("Enter your full first and last name")

    if has_contact:
        score += 20
    else:
        missing_steps.append("Add a verified gate contact mobile number")

    if has_gov_id:
        score += 25
    else:
        missing_steps.append("Add Government ID type, last 4 digits, and identity pledge")

    if has_property:
        score += 20
    else:
        missing_steps.append("Confirm property ownership and local address proof")

    if has_emergency:
        score += 10
    else:
        missing_steps.append("Add a backup / family phone number")

    if has_bio:
        score += 5
    else:
        missing_steps.append("Write a short gate arrival note (at least 10 characters)")

    if safety_count >= 2:
        score += 20
    elif safety_count == 1:
        score += 10
        missing_steps.append("Enable at least 2 on-site safety commitments")
    else:
        missing_steps.append("Enable on-site safety commitments")

    profile_complete = bool(
        has_name
        and has_contact
        and has_emergency
        and has_gov_id
        and has_property
        and has_bio
        and safety_count >= 2
    )

    return {
        "trust_score": score,
        "verified_owner": profile_complete,
        "profile_complete": profile_complete,
        "missing_steps": missing_steps,
    }


def fetch_host_trust_status(
    conn,
    owner_id: UUID,
    full_name: str | None = None,
) -> dict[str, Any]:
    """Query host_profiles for an owner and return completeness + missing steps."""
    with conn.cursor() as cur:
        cur.execute(
            """
            select
                contact_phone,
                emergency_contact_phone,
                property_type,
                ownership_status,
                gov_id_type,
                gov_id_last4,
                identity_confirmed,
                address_proof_confirmed,
                response_time_label,
                host_bio,
                is_resident_onsite,
                has_gated_entry,
                provides_qr_gate_check,
                no_key_handover,
                women_safe_well_lit,
                cctv_recording_available
            from public.host_profiles
            where account_id = %s
            """,
            (owner_id,),
        )
        row = cur.fetchone()

    if row is None:
        return compute_host_trust(None, full_name=full_name)

    keys = (
        "contact_phone",
        "emergency_contact_phone",
        "property_type",
        "ownership_status",
        "gov_id_type",
        "gov_id_last4",
        "identity_confirmed",
        "address_proof_confirmed",
        "response_time_label",
        "host_bio",
        "is_resident_onsite",
        "has_gated_entry",
        "provides_qr_gate_check",
        "no_key_handover",
        "women_safe_well_lit",
        "cctv_recording_available",
    )
    return compute_host_trust(dict(zip(keys, row)), full_name=full_name)


def build_public_owner_summary(
    *,
    owner_id: UUID,
    full_name: str,
    member_since: datetime | None,
    profile_row: dict[str, Any] | None,
    completed_bookings_count: int = 0,
) -> dict[str, Any]:
    """Build driver-visible host trust summary without exposing raw private details."""
    merged = {**default_host_profile_fields(), **(profile_row or {})}
    trust = compute_host_trust(profile_row)
    gov_type = merged.get("gov_id_type")
    gov_last4 = merged.get("gov_id_last4")

    return {
        "id": owner_id,
        "full_name": full_name,
        "verified_owner": trust["verified_owner"],
        "trust_score": trust["trust_score"],
        "property_type": merged["property_type"],
        "ownership_status": merged["ownership_status"],
        "gov_id_verified": bool(
            gov_type and gov_last4 and merged.get("identity_confirmed")
        ),
        "gov_id_label": (
            f"{GOV_ID_LABELS.get(gov_type, gov_type)} ••••{gov_last4}"
            if gov_type and gov_last4 and merged.get("identity_confirmed")
            else None
        ),
        "address_proof_confirmed": bool(merged.get("address_proof_confirmed")),
        "contact_phone_masked": mask_phone(merged.get("contact_phone")),
        "emergency_support_available": bool(
            len(re.sub(r"\D", "", merged.get("emergency_contact_phone") or "")) >= 10
        ),
        "response_time_label": merged["response_time_label"],
        "host_bio": (merged.get("host_bio") or "").strip() or None,
        "is_resident_onsite": bool(merged.get("is_resident_onsite")),
        "has_gated_entry": bool(merged.get("has_gated_entry")),
        "provides_qr_gate_check": bool(merged.get("provides_qr_gate_check")),
        "no_key_handover": bool(merged.get("no_key_handover")),
        "women_safe_well_lit": bool(merged.get("women_safe_well_lit")),
        "cctv_recording_available": bool(merged.get("cctv_recording_available")),
        "completed_bookings_count": completed_bookings_count,
        "member_since": member_since,
    }
