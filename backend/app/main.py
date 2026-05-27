"""
main.py — FastAPI application entry point.

Registers all routers, handles startup/shutdown lifecycle,
and mounts the APScheduler for background jobs.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import os
from dotenv import load_dotenv

load_dotenv()

from app.database import connect_db, close_db
from app.services.scheduler import start_scheduler, stop_scheduler
from app.controllers.message_controller import router as message_router
from app.controllers.ai_controller import router as ai_router
from app.controllers.user_controller import router as user_router


# ── Lifespan (startup + shutdown) ─────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    await connect_db()
    start_scheduler()
    print("\n[Start] PriorityPing Backend is running!")
    print(f"   Docs: http://localhost:8000/docs\n")
    yield
    # Shutdown
    stop_scheduler()
    await close_db()


# ── App ───────────────────────────────────────────────────────────────────────
app = FastAPI(
    title="PriorityPing API",
    description="AI-powered WhatsApp message filtering backend",
    version="1.0.0",
    lifespan=lifespan,
)

# ── CORS ──────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Restrict in production
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routers ───────────────────────────────────────────────────────────────────
app.include_router(message_router)
app.include_router(ai_router)
app.include_router(user_router)


# ── Health check ──────────────────────────────────────────────────────────────
@app.get("/health", tags=["health"])
async def health():
    return {"service": "priorityping-backend", "status": "ok"}


@app.get("/", tags=["health"])
async def root():
    return {
        "name": "PriorityPing API",
        "version": "1.0.0",
        "docs": "/docs",
    }
