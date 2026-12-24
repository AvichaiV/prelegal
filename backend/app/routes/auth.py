"""User authentication routes."""

import sqlite3
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status

from app.auth import (
    DUMMY_PASSWORD_HASH,
    clear_session_cookie,
    delete_session,
    get_current_user,
    hash_password,
    issue_session,
    verify_password,
)
from app.config import Settings, get_settings
from app.db import get_db
from app.schemas import SigninRequest, SignupRequest, UserResponse

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/signup", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def signup(
    payload: SignupRequest,
    response: Response,
    conn: Annotated[sqlite3.Connection, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> UserResponse:
    """Register a new user account and open an authenticated session."""
    email = payload.email.strip().lower()
    password_hash = hash_password(payload.password)

    try:
        row = conn.execute(
            """
            INSERT INTO users (email, name, password_hash)
            VALUES (?, ?, ?)
            RETURNING id, email, name, created_at
            """,
            (email, payload.name.strip(), password_hash),
        ).fetchone()
        conn.commit()
    except sqlite3.IntegrityError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        ) from exc

    issue_session(conn, response, row["id"], settings)
    return UserResponse.model_validate(dict(row))


@router.post("/signin", response_model=UserResponse)
def signin(
    payload: SigninRequest,
    response: Response,
    conn: Annotated[sqlite3.Connection, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> UserResponse:
    """Authenticate an existing user and open a new session."""
    email = payload.email.strip().lower()
    row = conn.execute(
        "SELECT id, email, name, password_hash, created_at FROM users WHERE email = ?",
        (email,),
    ).fetchone()

    stored_hash = row["password_hash"] if row is not None else DUMMY_PASSWORD_HASH
    password_ok = verify_password(payload.password, stored_hash)
    if row is None or not password_ok:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    issue_session(conn, response, row["id"], settings)
    return UserResponse.model_validate(dict(row))


@router.post("/signout", status_code=status.HTTP_204_NO_CONTENT)
def signout(
    request: Request,
    response: Response,
    conn: Annotated[sqlite3.Connection, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> None:
    """Invalidate the current session and clear the session cookie."""
    token = request.cookies.get(settings.session_cookie_name)
    if token:
        delete_session(conn, token)
    clear_session_cookie(response, settings)


@router.get("/me", response_model=UserResponse)
def me(current_user: Annotated[UserResponse, Depends(get_current_user)]) -> UserResponse:
    """Return the currently authenticated user."""
    return current_user
