"""Pydantic request and response schemas."""

from pydantic import BaseModel, EmailStr, Field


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
