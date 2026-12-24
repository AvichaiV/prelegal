"""Pydantic request and response schemas."""

from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints

from app.document_registry import DocumentTypeId

FieldKey = Annotated[str, StringConstraints(max_length=64)]
FieldValue = Annotated[str, StringConstraints(max_length=4000)]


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


class DocumentValuesPayload(BaseModel):
    """Typed, bounded snapshot of current values for Mutual NDA or generic documents."""

    model_config = ConfigDict(extra="ignore")

    fields: dict[FieldKey, FieldValue] = Field(default_factory=dict, max_length=32)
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
    """Stateless legal drafting chat request payload."""

    messages: list[ChatMessage] = Field(min_length=1, max_length=50)
    document_type: DocumentTypeId | None = None
    current_values: DocumentValuesPayload = Field(default_factory=DocumentValuesPayload)


class ChatResponse(BaseModel):
    """Assistant reply, resolved document selection, and normalized field updates."""

    assistant_message: str
    document_type: DocumentTypeId | None = None
    suggested_document_type: DocumentTypeId | None = None
    updates: dict[str, Any] = Field(default_factory=dict)


DocumentTitle = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class DocumentPayload(BaseModel):
    """Payload for creating or updating a user-owned saved legal document."""

    document_type: DocumentTypeId
    title: DocumentTitle
    values: DocumentValuesPayload = Field(default_factory=DocumentValuesPayload)
    messages: list[ChatMessage] = Field(default_factory=list, max_length=50)


class DocumentSummary(BaseModel):
    """Compact summary returned when listing a user's saved documents."""

    id: int
    document_type: DocumentTypeId
    title: str
    created_at: str
    updated_at: str


class DocumentDetail(DocumentSummary):
    """Full saved document including persisted values and chat history."""

    values: dict[str, Any]
    messages: list[ChatMessage]
