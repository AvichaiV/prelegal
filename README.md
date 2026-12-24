# Prelegal

A web platform for drafting all 11 [Common Paper](https://commonpaper.com) standard legal agreements via AI chat or manual editing.

> **Built with:** This project was created using **Antigravity** with model **Gemini Neon** (Thinking effort: **Medium**).

## Architecture

- **`templates/` & `catalog.json`:** 12 Common Paper Markdown legal agreement templates (CC BY 4.0) indexed in `catalog.json`.
- **`frontend/`:** Next.js (App Router) + TypeScript + Tailwind CSS static export (`out/`), featuring Sign Up / Sign In authentication, per-user saved documents ("My Documents" drawer + Save/Open/Delete), and a split-pane workspace supporting all 11 Common Paper legal document types with an **AI Chat** drafting assistant, Manual Form toggle, on-demand template loading, live preview, and client-side PDF/Markdown downloads.
- **`backend/`:** Python `uv` + FastAPI server serving the static frontend on `http://localhost:8000`, an ephemeral SQLite database (recreated on container start) with user auth (`/api/auth/*`), per-user saved documents (`/api/documents/*`), authenticated multi-document AI chat (`/api/chat` via LiteLLM + OpenRouter/Cerebras Structured Outputs), `/api/health`, `/api/catalog`, and `/api/templates/{filename}`.
- **`Dockerfile`, `docker-compose.yml`, & `scripts/`:** Multi-stage Docker build and cross-platform start/stop scripts.

## Quick Start (Docker)

Requires **Docker** (with Docker Compose) and a `.env` file in the project root containing `OPENROUTER_API_KEY=<your-key>` for AI Chat.

```bash
# macOS
./scripts/start-mac.sh
./scripts/stop-mac.sh

# Linux
./scripts/start-linux.sh
./scripts/stop-linux.sh

# Windows (PowerShell)
.\scripts\start-windows.ps1
.\scripts\stop-windows.ps1
```

Open [http://localhost:8000](http://localhost:8000).

## Local Development & Tests

### Backend (`backend/`)

```bash
cd backend
uv sync
uv run uvicorn app.main:app --reload --port 8000
uv run pytest
uv run ruff check .
```

### Frontend (`frontend/`)

```bash
cd frontend
npm install
npm run dev          # http://localhost:3000
npm run build        # Static export to frontend/out/
npm run typecheck
npm run lint
npm test             # Vitest unit & component tests
npm run test:e2e     # Playwright E2E against static export (or set PLAYWRIGHT_BASE_URL)
```

## Licenses

- **Project source code:** [MIT License](LICENSE)
- **Legal document templates (`templates/`):** [Common Paper](https://github.com/CommonPaper), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([templates/LICENSE.txt](templates/LICENSE.txt)).
