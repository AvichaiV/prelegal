"""Application configuration loaded from environment variables."""

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv
from fastapi import Request

DEFAULT_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7


def _parse_bool(value: str | None, default: bool) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    """Runtime settings for the Prelegal backend."""

    repo_root: Path
    database_path: Path
    static_dir: Path
    reset_db_on_start: bool = False
    session_ttl_seconds: int = DEFAULT_SESSION_TTL_SECONDS
    cookie_secure: bool = False
    session_cookie_name: str = "prelegal_session"


def load_settings() -> Settings:
    """Build Settings from environment variables with local defaults."""
    default_root = Path(__file__).resolve().parents[2]
    repo_root = Path(os.environ.get("REPO_ROOT", default_root)).resolve()
    load_dotenv(repo_root / ".env", override=False)
    database_path = Path(
        os.environ.get("DATABASE_PATH", repo_root / "backend" / "prelegal.db")
    ).resolve()
    static_dir = Path(
        os.environ.get("STATIC_DIR", repo_root / "frontend" / "out")
    ).resolve()

    return Settings(
        repo_root=repo_root,
        database_path=database_path,
        static_dir=static_dir,
        reset_db_on_start=_parse_bool(os.environ.get("RESET_DB_ON_START"), False),
        session_ttl_seconds=int(
            os.environ.get("SESSION_TTL_SECONDS", str(DEFAULT_SESSION_TTL_SECONDS))
        ),
        cookie_secure=_parse_bool(os.environ.get("COOKIE_SECURE"), False),
    )


def get_settings(request: Request) -> Settings:
    """FastAPI dependency returning application settings."""
    return request.app.state.settings
