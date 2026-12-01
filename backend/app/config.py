from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


SUPPORTED_CITIES: dict[str, dict[str, float | int | tuple[str, ...]]] = {
    "Mysuru": {
        "lat": 12.2958,
        "lng": 76.6394,
        "zoom": 13,
        "aliases": ("Mysore",),
    },
    "Bengaluru": {
        "lat": 12.9716,
        "lng": 77.5946,
        "zoom": 12,
        "aliases": ("Bangalore",),
    },
    "Mangaluru": {
        "lat": 12.9141,
        "lng": 74.8560,
        "zoom": 13,
        "aliases": ("Mangalore",),
    },
    "Hubballi": {
        "lat": 15.3647,
        "lng": 75.1240,
        "zoom": 13,
        "aliases": ("Hubli",),
    },
}

KARNATAKA_BOUNDS = {
    "southwest": (11.50, 74.00),
    "northeast": (18.50, 78.60),
}


def normalize_city(value: str | None) -> str | None:
    if not value:
        return None

    cleaned = value.strip().casefold()
    for canonical, config in SUPPORTED_CITIES.items():
        aliases = config["aliases"]
        if cleaned == canonical.casefold() or cleaned in (
            str(alias).casefold() for alias in aliases
        ):
            return canonical
    return None


class Settings(BaseSettings):
    app_name: str = "ParkMitra API"
    app_version: str = "1.0.0"
    environment: str = "development"

    database_url: str = ""

    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""

    stripe_secret_key: str = ""
    stripe_webhook_secret: str = ""
    qr_jwt_secret: str = ""

    frontend_url: str = "http://localhost:5173"
    cors_origins: str = "http://localhost:5173"

    model_config = SettingsConfigDict(
        env_file=(".env", "backend/.env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [
            origin.strip()
            for origin in self.cors_origins.split(",")
            if origin.strip()
        ]

    @property
    def database_configured(self) -> bool:
        return bool(self.database_url)

    @property
    def supabase_configured(self) -> bool:
        return bool(
            self.supabase_url
            and self.supabase_anon_key
        )

    @property
    def stripe_configured(self) -> bool:
        return bool(self.stripe_secret_key)

    @property
    def effective_qr_secret(self) -> str:
        if self.qr_jwt_secret.strip():
            return self.qr_jwt_secret.strip()
        import hashlib

        seed = (
            self.supabase_service_role_key
            or self.stripe_secret_key
            or self.database_url
        )
        if not seed:
            raise RuntimeError(
                "QR signing requires QR_JWT_SECRET or a server-side secret."
            )
        return hashlib.sha256(f"parkmitra-qr:{seed}".encode("utf-8")).hexdigest()


@lru_cache
def get_settings() -> Settings:
    return Settings()
