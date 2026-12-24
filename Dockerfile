FROM node:22-alpine AS frontend-builder

WORKDIR /workspace
COPY catalog.json ./
COPY templates ./templates
COPY frontend/package.json frontend/package-lock.json ./frontend/

WORKDIR /workspace/frontend
RUN npm ci
COPY frontend ./
RUN npm run build

FROM ghcr.io/astral-sh/uv:python3.12-bookworm-slim

WORKDIR /app/backend
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

COPY catalog.json /app/catalog.json
COPY templates /app/templates
COPY backend/app /app/backend/app
COPY --from=frontend-builder /workspace/frontend/out /app/frontend/out

RUN useradd --create-home --shell /bin/sh appuser \
    && mkdir -p /app/data \
    && chown -R appuser:appuser /app/data

ENV REPO_ROOT=/app \
    STATIC_DIR=/app/frontend/out \
    DATABASE_PATH=/app/data/prelegal.db \
    RESET_DB_ON_START=true

USER appuser
EXPOSE 8000

HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
    CMD ["/app/backend/.venv/bin/python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=2)"]

CMD ["/app/backend/.venv/bin/uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
