"""Safe catalog.json and Markdown template loading."""

import json
import re
from pathlib import Path

from app.schemas import CatalogEntry, TemplateResponse

SAFE_FILENAME_REGEX = re.compile(r"^[A-Za-z0-9._-]+\.md$")


def _is_safe_filename(filename: str) -> bool:
    return bool(SAFE_FILENAME_REGEX.match(filename)) and Path(filename).name == filename


def load_catalog(repo_root: Path) -> list[CatalogEntry]:
    """Read and validate all entries from catalog.json."""
    catalog_path = repo_root / "catalog.json"
    raw = json.loads(catalog_path.read_text(encoding="utf-8"))
    if not isinstance(raw, list):
        raise TypeError("Invalid catalog.json: expected a JSON array.")

    entries = [CatalogEntry.model_validate(item) for item in raw]
    for entry in entries:
        if not _is_safe_filename(entry.filename):
            raise ValueError(f"Invalid template filename in catalog: {entry.filename}")
    return entries


def load_template(repo_root: Path, filename: str) -> TemplateResponse | None:
    """Load a cataloged Markdown template with path-traversal protection."""
    if not _is_safe_filename(filename):
        return None

    catalog = load_catalog(repo_root)
    entry = next((item for item in catalog if item.filename == filename), None)
    if entry is None:
        return None

    templates_dir = (repo_root / "templates").resolve()
    template_path = (templates_dir / entry.filename).resolve()
    if not template_path.is_relative_to(templates_dir) or not template_path.is_file():
        return None

    content = template_path.read_text(encoding="utf-8")
    return TemplateResponse(entry=entry, content=content)
