"""Authenticated AI chat route for drafting all supported Common Paper legal documents."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from app.auth import get_current_user
from app.chat import ChatConfigError, ChatUpstreamError, generate_chat_reply
from app.schemas import ChatRequest, ChatResponse, UserResponse

router = APIRouter(tags=["chat"])


@router.post("/chat", response_model=ChatResponse)
def post_chat(
    payload: ChatRequest,
    _current_user: Annotated[UserResponse, Depends(get_current_user)],
) -> ChatResponse:
    """Process a user chat turn and return reply, document selection, and field updates."""
    try:
        assistant_message, document_type, suggested_document_type, updates = generate_chat_reply(
            payload.messages,
            payload.document_type,
            payload.current_values,
        )
    except ChatConfigError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except ChatUpstreamError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc

    return ChatResponse(
        assistant_message=assistant_message,
        document_type=document_type,
        suggested_document_type=suggested_document_type,
        updates=updates,
    )
