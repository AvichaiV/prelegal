"""Password hashing, opaque session management, and auth dependencies."""

import hashlib
import secrets
import sqlite3
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import Depends, HTTPException, Request, Response, status
from pwdlib import PasswordHash

from app.config import Settings, get_settings
from app.db import get_db
from app.schemas import UserResponse

password_hasher = PasswordHash.recommended()
DUMMY_PASSWORD_HASH = password_hasher.hash("prelegal-dummy-password-for-timing")


def hash_password(password: str) -> str:
    """Hash a plaintext password with Argon2id."""
    return password_hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    """Verify a plaintext password against a stored hash."""
    return password_hasher.verify(password, password_hash)


def hash_session_token(token: str) -> str:
    """Return the SHA-256 hex digest of a session token."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _cookie_kwargs(settings: Settings) -> dict[str, object]:
    return {
        "key": settings.session_cookie_name,
        "httponly": True,
        "samesite": "lax",
        "secure": settings.cookie_secure,
        "path": "/",
    }


def create_session(conn: sqlite3.Connection, user_id: int, ttl_seconds: int) -> str:
    """Create a persistent session row and return the raw opaque token."""
    token = secrets.token_urlsafe(32)
    expires_at = (datetime.now(UTC) + timedelta(seconds=ttl_seconds)).isoformat()
    conn.execute(
        "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
        (hash_session_token(token), user_id, expires_at),
    )
    conn.commit()
    return token


def issue_session(
    conn: sqlite3.Connection,
    response: Response,
    user_id: int,
    settings: Settings,
) -> None:
    """Create a session row and attach its HttpOnly cookie to the response."""
    token = create_session(conn, user_id, settings.session_ttl_seconds)
    response.set_cookie(
        value=token,
        max_age=settings.session_ttl_seconds,
        **_cookie_kwargs(settings),
    )


def delete_session(conn: sqlite3.Connection, token: str) -> None:
    """Delete a session by raw token if it exists."""
    conn.execute("DELETE FROM sessions WHERE token_hash = ?", (hash_session_token(token),))
    conn.commit()


def clear_session_cookie(response: Response, settings: Settings) -> None:
    """Remove the session cookie from the client."""
    response.delete_cookie(**_cookie_kwargs(settings))


def get_user_by_session(conn: sqlite3.Connection, token: str) -> UserResponse | None:
    """Look up an active, non-expired session and return its user."""
    token_hash = hash_session_token(token)
    row = conn.execute(
        """
        SELECT u.id, u.email, u.name, u.created_at, s.expires_at
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ?
        """,
        (token_hash,),
    ).fetchone()
    if row is None:
        return None

    if datetime.fromisoformat(row["expires_at"]) <= datetime.now(UTC):
        conn.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash,))
        conn.commit()
        return None

    return UserResponse.model_validate(dict(row))


def get_current_user(
    request: Request,
    conn: Annotated[sqlite3.Connection, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> UserResponse:
    """FastAPI dependency returning the authenticated user or raising 401."""
    token = request.cookies.get(settings.session_cookie_name)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
        )

    user = get_user_by_session(conn, token)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session",
        )
    return user
