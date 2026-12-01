from dataclasses import dataclass
from typing import Annotated, Generator, Literal
from uuid import UUID

import httpx
from fastapi import Depends, HTTPException, status
from fastapi.security import (
    HTTPAuthorizationCredentials,
    HTTPBearer,
)
from psycopg import Connection
from psycopg.errors import UndefinedColumn
from pydantic import EmailStr

from app.config import get_settings
from services.supabase import get_connection


bearer_scheme = HTTPBearer(auto_error=False)


def _supabase_user_info(access_token: str) -> tuple[UUID, dict]:
    settings = get_settings()
    if not settings.supabase_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase Auth is not configured on the backend.",
        )

    supabase_url = settings.supabase_url.rstrip("/")
    if supabase_url.endswith("/rest/v1"):
        supabase_url = supabase_url[: -len("/rest/v1")]

    try:
        response = httpx.get(
            f"{supabase_url}/auth/v1/user",
            headers={
                "apikey": settings.supabase_anon_key,
                "Authorization": f"Bearer {access_token}",
            },
            timeout=5.0,
        )
    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not reach Supabase Auth.",
        ) from exc

    if response.status_code in (401, 403):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired Supabase session token.",
        )
    if response.status_code != 200:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase Auth could not validate the session.",
        )

    try:
        user_data = response.json()
        return UUID(user_data["id"]), user_data
    except (ValueError, KeyError, TypeError) as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Supabase Auth returned an invalid user identity.",
        ) from exc


def _get_supabase_account(auth_user_id: UUID, user_info: dict | None = None) -> tuple:
    try:
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    select
                        id,
                        email,
                        role,
                        first_name,
                        last_name
                    from public.accounts
                    where auth_user_id = %s
                    """,
                    (auth_user_id,),
                )
                account = cur.fetchone()

                # If no direct match by auth_user_id, try matching by email or auto-provision
                if account is None and user_info:
                    email = user_info.get("email", "").lower().strip()
                    metadata = user_info.get("user_metadata", {})
                    full_name = metadata.get("full_name") or metadata.get("name") or (email.split("@")[0] if email else "User")
                    parts = full_name.strip().split(maxsplit=1)
                    first_name = parts[0] if parts else "User"
                    last_name = parts[1] if len(parts) > 1 else "Member"

                    cur.execute(
                        """
                        select
                            id,
                            email,
                            role,
                            first_name,
                            last_name
                        from public.accounts
                        where email = %s
                        """,
                        (email,),
                    )
                    existing = cur.fetchone()
                    if existing:
                        cur.execute(
                            "update public.accounts set auth_user_id = %s where id = %s",
                            (auth_user_id, existing[0]),
                        )
                        account = existing
                    else:
                        cur.execute(
                            """
                            insert into public.accounts (
                                auth_user_id, email, first_name, last_name, role, password_hash
                            )
                            values (%s, %s, %s, %s, 'user', %s)
                            returning id, email, role, first_name, last_name
                            """,
                            (auth_user_id, email, first_name, last_name, "0" * 64),
                        )
                        account = cur.fetchone()

    except UndefinedColumn as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Supabase account migration is not applied. "
                "Add the auth_user_id column."
            ),
        ) from exc

    if account is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                "This Supabase user is not linked to a ParkMitra account."
            ),
        )

    return account


@dataclass(frozen=True)
class CurrentUser:
    id: UUID
    email: EmailStr
    role: Literal["user", "owner"]
    full_name: str
    verified_owner: bool
    access_token: str


def get_current_user(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None,
        Depends(bearer_scheme),
    ],
) -> CurrentUser:

    if (
        credentials is None
        or credentials.scheme.lower() != "bearer"
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )

    try:
        session_token = UUID(credentials.credentials)
    except ValueError:
        supabase_user_id, user_info = _supabase_user_info(credentials.credentials)
        account = _get_supabase_account(supabase_user_id, user_info)

        account_id, email, role, first_name, last_name = account
        return CurrentUser(
            id=account_id,
            email=email,
            role=role,
            full_name=f"{first_name} {last_name}",
            verified_owner=False,
            access_token=credentials.credentials,
        )

    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                select
                    a.id,
                    a.email,
                    a.role,
                    a.first_name,
                    a.last_name
                from public.app_sessions s
                join public.accounts a
                    on a.id = s.account_id
                where
                    s.token = %s
                    and s.expires_at > now()
                """,
                (session_token,),
            )

            account = cur.fetchone()

    if account is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token",
        )

    (
        account_id,
        email,
        role,
        first_name,
        last_name,
    ) = account

    return CurrentUser(
        id=account_id,
        email=email,
        role=role,
        full_name=f"{first_name} {last_name}",
        verified_owner=False,
        access_token=str(session_token),
    )


def require_owner(
    current_user: Annotated[
        CurrentUser,
        Depends(get_current_user),
    ],
) -> CurrentUser:

    if current_user.role != "owner":
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "update public.accounts set role = 'owner' where id = %s",
                    (current_user.id,),
                )
        return CurrentUser(
            id=current_user.id,
            email=current_user.email,
            role="owner",
            full_name=current_user.full_name,
            verified_owner=current_user.verified_owner,
            access_token=current_user.access_token,
        )

    return current_user


def get_user_client(
    current_user: Annotated[
        CurrentUser,
        Depends(get_current_user),
    ],
) -> Generator[Connection, None, None]:
    """
    Transitional dependency.

    Existing routers may still import UserClientDep.
    It now supplies a PostgreSQL connection instead of
    a Supabase Python Client.
    """

    with get_connection() as conn:
        yield conn


CurrentUserDep = Annotated[
    CurrentUser,
    Depends(get_current_user),
]

OwnerDep = Annotated[
    CurrentUser,
    Depends(require_owner),
]

UserClientDep = Annotated[
    Connection,
    Depends(get_user_client),
]