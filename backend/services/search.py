from collections import defaultdict
from datetime import date, time
from typing import Any
from uuid import UUID

from psycopg import Connection
from psycopg.rows import dict_row

from app.config import normalize_city
from models.vehicle import VehicleSize, vehicle_fits
from services.host_trust import build_public_owner_summary


ACTIVE_BOOKING_STATUSES = (
    "pending",
    "confirmed",
    "checked_in",
)


def _hydrate_spaces(
    conn: Connection,
    rows: list[dict[str, Any]],
) -> list[dict[str, Any]]:

    if not rows:
        return []

    parking_ids = [
        row["parking_id"]
        for row in rows
    ]
    owner_ids = list({row["owner_id"] for row in rows})

    availability_by_space = defaultdict(list)
    review_count_by_space = defaultdict(int)
    host_profile_by_owner: dict[UUID, dict[str, Any]] = {}
    completed_by_owner: dict[UUID, int] = defaultdict(int)

    with conn.cursor(row_factory=dict_row) as cur:

        cur.execute(
            """
            select
                parking_id,
                day_of_week,
                start_time,
                end_time
            from public.garage_availability
            where parking_id = any(%s)
            order by
                parking_id,
                day_of_week,
                start_time
            """,
            (parking_ids,),
        )

        for availability in cur.fetchall():
            availability_by_space[
                availability["parking_id"]
            ].append(
                {
                    "day_of_week":
                        availability["day_of_week"],
                    "start_time":
                        availability["start_time"],
                    "end_time":
                        availability["end_time"],
                }
            )

        cur.execute(
            """
            select
                parking_id,
                count(*)::integer as review_count
            from public.reviews
            where parking_id = any(%s)
            group by parking_id
            """,
            (parking_ids,),
        )

        for review_row in cur.fetchall():
            review_count_by_space[
                review_row["parking_id"]
            ] = review_row["review_count"]

        cur.execute(
            """
            select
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
                cctv_recording_available
            from public.host_profiles
            where account_id = any(%s)
            """,
            (owner_ids,),
        )
        for host_row in cur.fetchall():
            host_profile_by_owner[host_row["account_id"]] = host_row

        cur.execute(
            """
            select
                g.owner_id,
                count(*)::integer as completed_count
            from public.bookings b
            join public.garages g on g.parking_id = b.parking_id
            where g.owner_id = any(%s)
              and b.status in ('checked_out', 'completed')
            group by g.owner_id
            """,
            (owner_ids,),
        )
        for stay_row in cur.fetchall():
            completed_by_owner[stay_row["owner_id"]] = stay_row["completed_count"]

    hydrated = []

    for row in rows:
        parking_id = row["parking_id"]

        owner_first_name = row.pop(
            "owner_first_name"
        )
        owner_last_name = row.pop(
            "owner_last_name"
        )
        owner_created_at = row.pop(
            "owner_created_at",
            None,
        )
        full_name = f"{owner_first_name} {owner_last_name}".strip()

        row["owner"] = build_public_owner_summary(
            owner_id=row["owner_id"],
            full_name=full_name,
            member_since=owner_created_at,
            profile_row=host_profile_by_owner.get(row["owner_id"]),
            completed_bookings_count=completed_by_owner.get(row["owner_id"], 0),
        )

        row["availability"] = (
            availability_by_space[parking_id]
        )

        row["review_count"] = (
            review_count_by_space[parking_id]
        )

        hydrated.append(row)

    return hydrated


def list_parking_spaces(
    conn: Connection,
    owner_id: UUID | None = None,
    active_only: bool = True,
    location: str | None = None,
    limit: int = 50,
) -> list[dict[str, Any]]:

    clauses = ["g.archived_at is null"]
    params: list[Any] = []

    if owner_id is not None:
        clauses.append("g.owner_id = %s")
        params.append(owner_id)

    if active_only:
        clauses.append("g.is_open = true")

    if location is not None:
        clauses.append(
            "lower(g.location) = lower(%s)"
        )
        params.append(location)

    where_clause = ""

    if clauses:
        where_clause = (
            "where " + " and ".join(clauses)
        )

    params.append(limit)

    with conn.cursor(row_factory=dict_row) as cur:
        cur.execute(
            f"""
            select
                g.parking_id,
                g.owner_id,
                g.parking_name,
                g.location,
                g.address,
                g.hourly_rate,
                g.score,
                g.max_vehicle_size,
                g.driveway_length_ft,
                g.driveway_width_ft,
                g.is_open,
                g.latitude,
                g.longitude,
                g.has_lighting,
                g.has_cctv,
                g.is_covered,
                g.description,
                g.created_at,
                a.first_name as owner_first_name,
                a.last_name as owner_last_name,
                a.created_at as owner_created_at
            from public.garages g
            join public.accounts a
                on a.id = g.owner_id
            {where_clause}
            order by g.parking_id
            limit %s
            """,
            params,
        )

        rows = cur.fetchall()

    return _hydrate_spaces(
        conn,
        rows,
    )


def get_parking_space(
    conn: Connection,
    parking_id: str,
) -> dict[str, Any] | None:

    with conn.cursor(row_factory=dict_row) as cur:
        cur.execute(
            """
            select
                g.parking_id,
                g.owner_id,
                g.parking_name,
                g.location,
                g.address,
                g.hourly_rate,
                g.score,
                g.max_vehicle_size,
                g.driveway_length_ft,
                g.driveway_width_ft,
                g.is_open,
                g.latitude,
                g.longitude,
                g.has_lighting,
                g.has_cctv,
                g.is_covered,
                g.description,
                g.created_at,
                a.first_name as owner_first_name,
                a.last_name as owner_last_name,
                a.created_at as owner_created_at
            from public.garages g
            join public.accounts a
                on a.id = g.owner_id
            where g.parking_id = %s
              and g.archived_at is null
            """,
            (
                parking_id.upper().strip(),
            ),
        )

        row = cur.fetchone()

    if row is None:
        return None

    return _hydrate_spaces(
        conn,
        [row],
    )[0]


def _within_availability(
    space: dict[str, Any],
    booking_date: date,
    start_time: time,
    end_time: time,
) -> bool:

    windows = space["availability"]

    # No availability rows means the garage
    # is available whenever it is open.
    if not windows:
        return True

    weekday = booking_date.weekday()

    return any(
        window["day_of_week"] == weekday
        and window["start_time"] <= start_time
        and window["end_time"] >= end_time
        for window in windows
    )


def _has_conflict(
    bookings: list[dict[str, Any]],
    start_time: time,
    end_time: time,
) -> bool:

    return any(
        start_time < booking["end_time"]
        and end_time > booking["start_time"]
        for booking in bookings
    )


def _rank_spaces(
    spaces: list[dict[str, Any]],
) -> list[dict[str, Any]]:

    if not spaces:
        return []

    prices = [
        float(space["hourly_rate"])
        for space in spaces
    ]

    min_price = min(prices)
    max_price = max(prices)

    cheapest_id = min(
        spaces,
        key=lambda item: float(
            item["hourly_rate"]
        ),
    )["parking_id"]

    highest_rated_id = max(
        spaces,
        key=lambda item: float(
            item["score"]
        ),
    )["parking_id"]

    for space in spaces:
        price = float(space["hourly_rate"])

        if max_price == min_price:
            price_score = 1.0
        else:
            price_score = (
                1
                - (
                    (price - min_price)
                    / (max_price - min_price)
                )
            )

        rating_score = (
            float(space["score"]) / 5
        )

        convenience_score = (
            sum(
                [
                    space["has_lighting"],
                    space["has_cctv"],
                    space["is_covered"],
                ]
            )
            / 3
        )

        # Internal recommendation value only.
        # Public rating remains the 0-5 star score.
        recommendation_score = (
            0.45 * price_score
            + 0.35 * rating_score
            + 0.20 * convenience_score
        )

        space["recommendation_score"] = round(
            recommendation_score,
            3,
        )

    spaces.sort(
        key=lambda item: item[
            "recommendation_score"
        ],
        reverse=True,
    )

    for index, space in enumerate(spaces):
        if index == 0:
            space["label"] = "Best Overall"

        elif (
            space["parking_id"]
            == cheapest_id
        ):
            space["label"] = "Cheapest"

        elif (
            space["parking_id"]
            == highest_rated_id
        ):
            space["label"] = "Highest Rated"

        else:
            space["label"] = "Best Value"

    return spaces


def search_parking(
    conn: Connection,
    location: str,
    booking_date: date,
    start_time: time,
    end_time: time,
    vehicle_size: VehicleSize = "sedan",
    limit: int = 5,
) -> list[dict[str, Any]]:

    canonical_location = normalize_city(location)
    if canonical_location is None:
        raise ValueError("Unsupported Karnataka city")

    spaces = list_parking_spaces(
        conn=conn,
        active_only=True,
        location=canonical_location,
        limit=100,
    )

    candidates = [
        space
        for space in spaces
        if vehicle_fits(vehicle_size, space["max_vehicle_size"])
        and _within_availability(
            space,
            booking_date,
            start_time,
            end_time,
        )
    ]

    if not candidates:
        return []

    parking_ids = [
        space["parking_id"]
        for space in candidates
    ]

    bookings_by_space = defaultdict(list)

    with conn.cursor(
        row_factory=dict_row
    ) as cur:
        cur.execute(
            """
            select
                parking_id,
                start_time,
                end_time,
                status
            from public.bookings
            where
                parking_id = any(%s)
                and booking_date = %s
                and status = any(%s)
            """,
            (
                parking_ids,
                booking_date,
                list(ACTIVE_BOOKING_STATUSES),
            ),
        )

        for booking in cur.fetchall():
            bookings_by_space[
                booking["parking_id"]
            ].append(booking)

    available = [
        space
        for space in candidates
        if not _has_conflict(
            bookings_by_space[
                space["parking_id"]
            ],
            start_time,
            end_time,
        )
    ]

    return _rank_spaces(
        available
    )[:limit]