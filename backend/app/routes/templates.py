"""Read-only catalog and template routes."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from app.config import Settings, get_settings
from app.schemas import CatalogEntry, TemplateResponse
from app.templates import load_catalog, load_template

router = APIRouter(tags=["templates"])


@router.get("/catalog", response_model=list[CatalogEntry])
def get_catalog(settings: Annotated[Settings, Depends(get_settings)]) -> list[CatalogEntry]:
    """Return all legal templates listed in catalog.json."""
    return load_catalog(settings.repo_root)


@router.get("/templates/{filename}", response_model=TemplateResponse)
def get_template(
    filename: str,
    settings: Annotated[Settings, Depends(get_settings)],
) -> TemplateResponse:
    """Return a single cataloged template's metadata and Markdown content."""
    template = load_template(settings.repo_root, filename)
    if template is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Template not found",
        )
    return template
