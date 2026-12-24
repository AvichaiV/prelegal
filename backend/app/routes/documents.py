"""User-scoped CRUD routes for saved legal documents."""

import json
import sqlite3
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from app.auth import get_current_user
from app.db import get_db
from app.schemas import (
    ChatMessage,
    DocumentDetail,
    DocumentPayload,
    DocumentSummary,
    UserResponse,
)

router = APIRouter(prefix="/documents", tags=["documents"])


def _row_to_summary(row: sqlite3.Row) -> DocumentSummary:
    return DocumentSummary(
        id=row["id"],
        document_type=row["document_type"],
        title=row["title"],
        created_at=row["created_at"],
        updated_at=row["updated_at"],
    )


def _row_to_detail(row: sqlite3.Row) -> DocumentDetail:
    raw_values = json.loads(row["values_json"])
    raw_messages = json.loads(row["messages_json"])
    return DocumentDetail(
        id=row["id"],
        document_type=row["document_type"],
        title=row["title"],
        created_at=row["created_at"],
        updated_at=row["updated_at"],
        values=raw_values if isinstance(raw_values, dict) else {},
        messages=(
            [ChatMessage.model_validate(msg) for msg in raw_messages]
            if isinstance(raw_messages, list)
            else []
        ),
    )


def _serialize_payload(payload: DocumentPayload) -> tuple[str, str]:
    values_json = json.dumps(payload.values.model_dump(exclude_none=True))
    messages_json = json.dumps([msg.model_dump() for msg in payload.messages])
    return values_json, messages_json


@router.get("", response_model=list[DocumentSummary])
def list_documents(
    current_user: Annotated[UserResponse, Depends(get_current_user)],
    conn: Annotated[sqlite3.Connection, Depends(get_db)],
) -> list[DocumentSummary]:
    """List all saved documents owned by the authenticated user."""
    rows = conn.execute(
        """
        SELECT id, document_type, title, created_at, updated_at
        FROM documents
        WHERE user_id = ?
        ORDER BY updated_at DESC, id DESC
        """,
        (current_user.id,),
    ).fetchall()
    return [_row_to_summary(row) for row in rows]


@router.post("", response_model=DocumentDetail, status_code=status.HTTP_201_CREATED)
def create_document(
    payload: DocumentPayload,
    current_user: Annotated[UserResponse, Depends(get_current_user)],
    conn: Annotated[sqlite3.Connection, Depends(get_db)],
) -> DocumentDetail:
    """Create a new saved document owned by the authenticated user."""
    values_json, messages_json = _serialize_payload(payload)

    row = conn.execute(
        """
        INSERT INTO documents (user_id, document_type, title, values_json, messages_json)
        VALUES (?, ?, ?, ?, ?)
        RETURNING id, document_type, title, values_json, messages_json, created_at, updated_at
        """,
        (current_user.id, payload.document_type, payload.title, values_json, messages_json),
    ).fetchone()
    conn.commit()
    return _row_to_detail(row)


@router.get("/{document_id}", response_model=DocumentDetail)
def get_document(
    document_id: int,
    current_user: Annotated[UserResponse, Depends(get_current_user)],
    conn: Annotated[sqlite3.Connection, Depends(get_db)],
) -> DocumentDetail:
    """Fetch a single saved document owned by the authenticated user."""
    row = conn.execute(
        """
        SELECT id, document_type, title, values_json, messages_json, created_at, updated_at
        FROM documents
        WHERE id = ? AND user_id = ?
        """,
        (document_id, current_user.id),
    ).fetchone()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )
    return _row_to_detail(row)


@router.put("/{document_id}", response_model=DocumentDetail)
def update_document(
    document_id: int,
    payload: DocumentPayload,
    current_user: Annotated[UserResponse, Depends(get_current_user)],
    conn: Annotated[sqlite3.Connection, Depends(get_db)],
) -> DocumentDetail:
    """Replace a saved document owned by the authenticated user."""
    values_json, messages_json = _serialize_payload(payload)

    row = conn.execute(
        """
        UPDATE documents
        SET document_type = ?,
            title = ?,
            values_json = ?,
            messages_json = ?,
            updated_at = datetime('now')
        WHERE id = ? AND user_id = ?
        RETURNING id, document_type, title, values_json, messages_json, created_at, updated_at
        """,
        (
            payload.document_type,
            payload.title,
            values_json,
            messages_json,
            document_id,
            current_user.id,
        ),
    ).fetchone()
    conn.commit()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )
    return _row_to_detail(row)


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    document_id: int,
    current_user: Annotated[UserResponse, Depends(get_current_user)],
    conn: Annotated[sqlite3.Connection, Depends(get_db)],
) -> None:
    """Delete a saved document owned by the authenticated user."""
    cursor = conn.execute(
        "DELETE FROM documents WHERE id = ? AND user_id = ?",
        (document_id, current_user.id),
    )
    conn.commit()
    if cursor.rowcount == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )
