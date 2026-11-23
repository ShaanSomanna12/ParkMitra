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


def _supabase_user_id(access_token: str) -> UUID:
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
        return UUID(response.json()["id"])
    except (ValueError, KeyError, TypeError) as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Supabase Auth returned an invalid user identity.",
        ) from exc


def _get_supabase_account(auth_user_id: UUID) -> tuple:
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
    except UndefinedColumn as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Supabase account migration is not applied. "
                "Add the auth_user_id column and Auth user trigger."
            ),
        ) from exc

    if account is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                "This Supabase user is not linked to a ParkMitra account. "
                "Check the Auth user trigger and email confirmation."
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
        supabase_user_id = _supabase_user_id(credentials.credentials)
        account = _get_supabase_account(supabase_user_id)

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
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Owner account required",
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