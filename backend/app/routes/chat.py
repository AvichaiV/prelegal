"""Stateless AI chat route for drafting Mutual NDAs."""

from fastapi import APIRouter, HTTPException, status

from app.chat import ChatConfigError, ChatUpstreamError, generate_chat_reply
from app.schemas import ChatRequest, ChatResponse

router = APIRouter(tags=["chat"])


@router.post("/chat", response_model=ChatResponse)
def post_chat(payload: ChatRequest) -> ChatResponse:
    """Process a user chat turn and return the assistant reply plus field updates."""
    try:
        assistant_message, updates = generate_chat_reply(
            payload.messages,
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

    return ChatResponse(assistant_message=assistant_message, updates=updates)
