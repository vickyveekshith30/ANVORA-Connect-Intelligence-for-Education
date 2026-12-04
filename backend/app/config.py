from functools import lru_cache
from pathlib import Path
from dotenv import load_dotenv
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = BASE_DIR / ".env"
load_dotenv(ENV_FILE, override=False)


class Settings(BaseSettings):
    app_name: str = "CampusPulse AI Backend"
    app_env: str = "development"
    backend_port: int = 8000
    frontend_url: str = "http://localhost:3000"
    jwt_secret: str = "campuspulse-dev-super-secret-key-change-in-prod"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 720

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    database_url: str = ""
    local_sqlite_path: str = str(BASE_DIR / "data" / "campus_pulse.db")

    whatsapp_webhook_url: str = ""
    smtp_webhook_url: str = ""
    frontend_base_url: str = "http://localhost:3000"
    fast2sms_api_key: str = ""
    sms_dry_run: bool = False

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def storage_mode(self) -> str:
        if self.database_url:
            return "postgres"
        if self.supabase_url and self.supabase_service_role_key:
            return "supabase"
        return "sqlite"


@lru_cache
def get_settings() -> Settings:
    return Settings()
