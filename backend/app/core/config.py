from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parents[3]
BACKEND_DIR = ROOT_DIR / "backend"


class Settings(BaseSettings):
    app_name: str = "DocuFlow"
    environment: str = "development"
    secret_key: str = "change-this-development-secret-before-deploying"
    access_token_expire_minutes: int = 60 * 12
    database_url: str = f"sqlite:///{(BACKEND_DIR / 'storage' / 'docuflow.db').as_posix()}"
    frontend_origin: str = "http://localhost:5173"
    storage_dir: Path = BACKEND_DIR / "storage"
    max_upload_mb: int = 15
    gemini_api_key: str | None = None

    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
settings.storage_dir.mkdir(parents=True, exist_ok=True)
