"""FastAPI application factory and static frontend mounting."""

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app.config import Settings, load_settings
from app.db import init_db
from app.routes import auth, chat, documents, health, templates


def create_app(settings: Settings | None = None) -> FastAPI:
    """Create and configure the Prelegal FastAPI application."""
    app_settings = settings or load_settings()

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncGenerator[None, None]:
        init_db(app_settings.database_path, reset=app_settings.reset_db_on_start)
        yield

    application = FastAPI(title="Prelegal", lifespan=lifespan)
    application.state.settings = app_settings

    api_app = FastAPI(title="Prelegal API")
    api_app.state.settings = app_settings
    api_app.include_router(health.router)
    api_app.include_router(auth.router)
    api_app.include_router(templates.router)
    api_app.include_router(chat.router)
    api_app.include_router(documents.router)
    application.mount("/api", api_app)

    if app_settings.static_dir.is_dir():
        application.mount(
            "/",
            StaticFiles(directory=app_settings.static_dir, html=True),
            name="frontend",
        )

    return application


app = create_app()
