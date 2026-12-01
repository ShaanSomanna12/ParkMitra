from datetime import date, timedelta

from fastapi import APIRouter, HTTPException, status
from psycopg.rows import dict_row

from app.dependencies import CurrentUserDep
from models.user import (
    HostTrustProfileResponse,
    HostTrustProfileUpdate,
    OwnerDashboardResponse,
    UserProfile,
    UserUpdate,
)
from services.host_trust import (
    compute_host_trust,
    default_host_profile_fields,
    normalize_phone,
)
from services.plate_ocr import normalize_plate
from services.supabase import get_connection


router = APIRouter(
    prefix="/users",
    tags=["Users"],
)


def _get_profile(
    user_id,
) -> dict:

    with get_connection() as conn:
        with conn.cursor(row_factory=dict_row) as cur:
            cur.execute(
                """
                select
                    a.id,
                    a.email,
                    a.first_name,
                    a.last_name,
                    a.role,
                    a.created_at,
                    up.license_plate,
                    up.car_model,
                    coalesce(up.vehicle_size, 'sedan') as vehicle_size
                from public.accounts a
                left join public.user_profiles up
                    on up.account_id = a.id
                where a.id = %s
                """,
                (user_id,),
            )

            account = cur.fetchone()

            if account is not None:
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
                    (user_id,),
                )
                host_row = cur.fetchone()
            else:
                host_row = None

    if account is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found",
        )

    first_name = account.pop("first_name")
    last_name = account.pop("last_name")

    account["full_name"] = (
        f"{first_name} {last_name}"
    )

    account["verified_owner"] = compute_host_trust(host_row)["verified_owner"]

    return account


def _ensure_owner_role(current_user: CurrentUserDep) -> None:
    if current_user.role != "owner":
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "update public.accounts set role = 'owner' where id = %s",
                    (current_user.id,),
                )


def _get_host_trust_profile(account_id) -> dict:
    with get_connection() as conn:
        with conn.cursor(row_factory=dict_row) as cur:
            cur.execute(
                """
                select
                    id as account_id,
                    email,
                    first_name,
                    last_name,
                    created_at as member_since
                from public.accounts
                where id = %s
                """,
                (account_id,),
            )
            account = cur.fetchone()
            if account is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Host account not found",
                )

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
                (account_id,),
            )
            host_row = cur.fetchone()

            cur.execute(
                """
                select
                    count(*) filter (where g.is_open = true)::integer as active_spaces_count,
                    coalesce(round(avg(g.score)::numeric, 1), 0)::float as average_rating
                from public.garages g
                where g.owner_id = %s
                  and g.archived_at is null
                """,
                (account_id,),
            )
            space_stats = cur.fetchone() or {}

            cur.execute(
                """
                select count(*)::integer as completed_bookings_count
                from public.bookings b
                join public.garages g on g.parking_id = b.parking_id
                where g.owner_id = %s
                  and b.status in ('checked_out', 'completed')
                """,
                (account_id,),
            )
            booking_stats = cur.fetchone() or {}

    merged = {**default_host_profile_fields(), **(host_row or {})}
    full_name = f"{account['first_name']} {account['last_name']}".strip()
    trust = compute_host_trust(host_row, full_name=full_name)

    return {
        "account_id": account["account_id"],
        "full_name": full_name,
        "email": account["email"],
        "member_since": account["member_since"],
        "completed_bookings_count": booking_stats.get("completed_bookings_count", 0),
        "active_spaces_count": space_stats.get("active_spaces_count", 0),
        "average_rating": float(space_stats.get("average_rating") or 0.0),
        **merged,
        **trust,
    }


@router.get(
    "/me",
    response_model=UserProfile,
)
def get_me(
    current_user: CurrentUserDep,
) -> dict:

    return _get_profile(
        current_user.id,
    )


@router.get(
    "/me/owner-dashboard",
    response_model=OwnerDashboardResponse,
)
def get_owner_dashboard(
    current_user: CurrentUserDep,
) -> dict:
    _ensure_owner_role(current_user)

    today = date.today()
    week_start = (
        today - timedelta(days=today.weekday())
    )
    week_end_exclusive = (
        week_start + timedelta(days=7)
    )

    with get_connection() as conn:
        with conn.cursor(row_factory=dict_row) as cur:
            cur.execute(
                """
                select
                    g.parking_id,
                    g.parking_name,
                    g.location,
                    g.address,
                    g.hourly_rate,
                    g.score,
                    g.is_open,
                    g.max_vehicle_size,
                    g.driveway_length_ft,
                    g.driveway_width_ft,

                    count(distinct b.id)
                        filter (
                            where paid.amount is not null
                        ) as weekly_bookings,

                    coalesce(
                        sum(paid.amount),
                        0
                    ) as weekly_earnings

                from public.garages g

                left join public.bookings b
                    on b.parking_id = g.parking_id
                    and b.booking_date >= %s
                    and b.booking_date < %s

                left join lateral (
                    select
                        max(p.amount) as amount
                    from public.payments p
                    where
                        p.booking_id = b.id
                        and p.status = 'paid'
                ) paid on true

                where g.owner_id = %s
                  and g.archived_at is null

                group by
                    g.parking_id,
                    g.parking_name,
                    g.location,
                    g.address,
                    g.hourly_rate,
                    g.score,
                    g.is_open,
                    g.max_vehicle_size,
                    g.driveway_length_ft,
                    g.driveway_width_ft

                order by
                    g.is_open desc,
                    g.parking_name asc
                """,
                (
                    week_start,
                    week_end_exclusive,
                    current_user.id,
                ),
            )

            garages = cur.fetchall()

    weekly_earnings = sum(
        (
            garage["weekly_earnings"]
            for garage in garages
        ),
        start=0,
    )

    weekly_bookings = sum(
        garage["weekly_bookings"]
        for garage in garages
    )

    active_spaces = sum(
        1
        for garage in garages
        if garage["is_open"]
    )

    average_rating = (
        sum(
            float(garage["score"])
            for garage in garages
        ) / len(garages)
        if garages
        else 0.0
    )

    return {
        "week_start": week_start,
        "week_end": (
            week_end_exclusive
            - timedelta(days=1)
        ),
        "weekly_earnings": weekly_earnings,
        "weekly_bookings": weekly_bookings,
        "average_rating": round(
            average_rating,
            1,
        ),
        "active_spaces": active_spaces,
        "garages": garages,
    }


@router.patch(
    "/me",
    response_model=UserProfile,
)
def update_me(
    payload: UserUpdate,
    current_user: CurrentUserDep,
) -> dict:
    has_name = payload.full_name is not None
    has_plate = payload.license_plate is not None
    has_car = payload.car_model is not None
    has_vehicle_size = payload.vehicle_size is not None

    if not has_name and not has_plate and not has_car and not has_vehicle_size:
        return _get_profile(current_user.id)

    with get_connection() as conn:
        with conn.cursor() as cur:
            if has_name:
                full_name = payload.full_name.strip()
                parts = full_name.split(maxsplit=1)
                if len(parts) != 2:
                    raise HTTPException(
                        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                        detail="Please provide both first and last name",
                    )
                first_name, last_name = parts
                cur.execute(
                    """
                    update public.accounts
                    set
                        first_name = %s,
                        last_name = %s
                    where id = %s
                    returning id
                    """,
                    (first_name, last_name, current_user.id),
                )
                if cur.fetchone() is None:
                    raise HTTPException(
                        status_code=status.HTTP_404_NOT_FOUND,
                        detail="Profile not found",
                    )

            if has_plate or has_car or has_vehicle_size:
                norm_plate = normalize_plate(payload.license_plate) if has_plate else None
                if has_plate and (not norm_plate or len(norm_plate) < 4):
                    raise HTTPException(
                        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                        detail="Please enter a valid vehicle registration plate",
                    )

                cur.execute(
                    """
                    select license_plate, car_model, vehicle_size
                    from public.user_profiles
                    where account_id = %s
                    """,
                    (current_user.id,),
                )
                existing = cur.fetchone()
                final_plate = norm_plate or (existing[0] if existing else None)
                final_car = (
                    payload.car_model.strip()
                    if has_car and payload.car_model
                    else (existing[1] if existing else "Passenger Car")
                )
                final_vehicle_size = (
                    payload.vehicle_size
                    if has_vehicle_size
                    else (existing[2] if existing else "sedan")
                )

                if not final_plate:
                    raise HTTPException(
                        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                        detail="License plate is required when saving vehicle details",
                    )

                cur.execute(
                    """
                    insert into public.user_profiles (
                        account_id,
                        license_plate,
                        car_model,
                        vehicle_size
                    )
                    values (%s, %s, %s, %s)
                    on conflict (account_id) do update
                        set license_plate = excluded.license_plate,
                            car_model = excluded.car_model,
                            vehicle_size = excluded.vehicle_size
                    """,
                    (
                        current_user.id,
                        final_plate,
                        final_car,
                        final_vehicle_size,
                    ),
                )

                if norm_plate:
                    cur.execute(
                        """
                        update public.bookings
                        set expected_plate = %s
                        where user_id = %s
                          and status in ('pending', 'confirmed')
                          and expected_plate is null
                        """,
                        (norm_plate, current_user.id),
                    )

    return _get_profile(current_user.id)


@router.get(
    "/me/host-profile",
    response_model=HostTrustProfileResponse,
)
def get_host_profile(
    current_user: CurrentUserDep,
) -> dict:
    _ensure_owner_role(current_user)
    return _get_host_trust_profile(current_user.id)


@router.put(
    "/me/host-profile",
    response_model=HostTrustProfileResponse,
)
def update_host_profile(
    payload: HostTrustProfileUpdate,
    current_user: CurrentUserDep,
) -> dict:
    _ensure_owner_role(current_user)

    try:
        contact_phone = normalize_phone(payload.contact_phone)
        emergency_contact_phone = normalize_phone(payload.emergency_contact_phone)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc

    gov_id_last4 = payload.gov_id_last4.upper().strip() if payload.gov_id_last4 else None
    if payload.identity_confirmed and (not payload.gov_id_type or not gov_id_last4):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Select Government ID type and last 4 digits before confirming identity.",
        )

    host_bio = payload.host_bio.strip() if payload.host_bio else None

    with get_connection() as conn:
        with conn.cursor() as cur:
            if payload.full_name is not None:
                parts = payload.full_name.strip().split(maxsplit=1)
                if len(parts) != 2:
                    raise HTTPException(
                        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                        detail="Please provide both first and last name",
                    )
                cur.execute(
                    """
                    update public.accounts
                    set first_name = %s, last_name = %s
                    where id = %s
                    """,
                    (parts[0], parts[1], current_user.id),
                )

            cur.execute(
                """
                insert into public.host_profiles (
                    account_id,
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
                    cctv_recording_available,
                    updated_at
                )
                values (
                    %s, %s, %s, %s, %s, %s, %s, %s, %s,
                    %s, %s, %s, %s, %s, %s, %s, %s, now()
                )
                on conflict (account_id) do update
                    set contact_phone = excluded.contact_phone,
                        emergency_contact_phone = excluded.emergency_contact_phone,
                        property_type = excluded.property_type,
                        ownership_status = excluded.ownership_status,
                        gov_id_type = excluded.gov_id_type,
                        gov_id_last4 = excluded.gov_id_last4,
                        identity_confirmed = excluded.identity_confirmed,
                        address_proof_confirmed = excluded.address_proof_confirmed,
                        response_time_label = excluded.response_time_label,
                        host_bio = excluded.host_bio,
                        is_resident_onsite = excluded.is_resident_onsite,
                        has_gated_entry = excluded.has_gated_entry,
                        provides_qr_gate_check = excluded.provides_qr_gate_check,
                        no_key_handover = excluded.no_key_handover,
                        women_safe_well_lit = excluded.women_safe_well_lit,
                        cctv_recording_available = excluded.cctv_recording_available,
                        updated_at = now()
                """,
                (
                    current_user.id,
                    contact_phone,
                    emergency_contact_phone,
                    payload.property_type,
                    payload.ownership_status,
                    payload.gov_id_type,
                    gov_id_last4,
                    payload.identity_confirmed,
                    payload.address_proof_confirmed,
                    payload.response_time_label,
                    host_bio,
                    payload.is_resident_onsite,
                    payload.has_gated_entry,
                    payload.provides_qr_gate_check,
                    payload.no_key_handover,
                    payload.women_safe_well_lit,
                    payload.cctv_recording_available,
                ),
            )

    return _get_host_trust_profile(current_user.id)
