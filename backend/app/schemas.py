"""Pydantic request and response schemas."""

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class HealthResponse(BaseModel):
    """Health check response."""

    status: str


class CatalogEntry(BaseModel):
    """Single entry from catalog.json."""

    name: str
    description: str
    filename: str


class TemplateResponse(BaseModel):
    """Legal template metadata and Markdown content."""

    entry: CatalogEntry
    content: str


class SignupRequest(BaseModel):
    """User registration payload."""

    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    name: str = Field(default="", max_length=120)


class SigninRequest(BaseModel):
    """User sign-in payload."""

    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserResponse(BaseModel):
    """Public user profile returned by auth endpoints."""

    id: int
    email: str
    name: str
    created_at: str


class PartyValuesPayload(BaseModel):
    """Typed, bounded party info passed as current MNDA context."""

    model_config = ConfigDict(extra="ignore")

    company: str = Field(default="", max_length=200)
    printName: str = Field(default="", max_length=200)
    title: str = Field(default="", max_length=200)
    noticeAddress: str = Field(default="", max_length=500)
    date: str = Field(default="", max_length=32)


class TermPayload(BaseModel):
    """Typed term payload for MNDA or confidentiality term."""

    model_config = ConfigDict(extra="ignore")

    kind: str = Field(default="", max_length=32)
    years: int | None = None


class MndaValuesPayload(BaseModel):
    """Typed, bounded snapshot of current Mutual NDA form values."""

    model_config = ConfigDict(extra="ignore")

    purpose: str = Field(default="", max_length=2000)
    effectiveDate: str = Field(default="", max_length=32)
    mndaTerm: TermPayload | None = None
    confidentialityTerm: TermPayload | None = None
    governingLaw: str = Field(default="", max_length=200)
    jurisdiction: str = Field(default="", max_length=200)
    modifications: str = Field(default="", max_length=4000)
    party1: PartyValuesPayload = Field(default_factory=PartyValuesPayload)
    party2: PartyValuesPayload = Field(default_factory=PartyValuesPayload)


class ChatMessage(BaseModel):
    """Single message turn in a drafting conversation."""

    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)


class ChatRequest(BaseModel):
    """Stateless Mutual NDA chat request payload."""

    messages: list[ChatMessage] = Field(min_length=1, max_length=50)
    current_values: MndaValuesPayload = Field(default_factory=MndaValuesPayload)


class ChatResponse(BaseModel):
    """Assistant reply and normalized partial field updates."""

    assistant_message: str
    updates: dict[str, Any] = Field(default_factory=dict)
