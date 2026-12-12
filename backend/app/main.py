"""Main FastAPI application."""

import logging
import logging.handlers
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

from app.api import (
    admin,
    aliases,
    auth,
    community_requests,
    edits,
    global_edits,
    post_tags,
    posts,
    queue,
    submissions,
    users,
)
from app.core.config import settings
from app.core.database import Base, engine

# Configure logging
log_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "logs")
os.makedirs(log_dir, exist_ok=True)

# Create handlers
stream_handler = logging.StreamHandler()
file_handler = logging.handlers.RotatingFileHandler(
    os.path.join(log_dir, "backend.log"),
    maxBytes=10 * 1024 * 1024,  # 10MB per file
    backupCount=5,  # Keep 5 old files (50MB total)
)

# Set format
formatter = logging.Formatter("%(asctime)s - %(name)s - %(levelname)s - %(message)s")
stream_handler.setFormatter(formatter)
file_handler.setFormatter(formatter)

# Configure root logger
root_logger = logging.getLogger()
root_logger.setLevel(logging.INFO)
root_logger.addHandler(stream_handler)
root_logger.addHandler(file_handler)

# Also configure uvicorn loggers explicitly
for logger_name in ["uvicorn", "uvicorn.access", "uvicorn.error"]:
    logger = logging.getLogger(logger_name)
    # Clear existing handlers to avoid duplicates
    logger.handlers.clear()
    logger.addHandler(stream_handler)
    logger.addHandler(file_handler)
    logger.setLevel(logging.INFO)
    logger.propagate = False  # Don't propagate to root logger

# Import all models to ensure they're registered with SQLAlchemy

# Create database tables
Base.metadata.create_all(bind=engine)

# Create upload directory if it doesn't exist
os.makedirs(settings.upload_dir, exist_ok=True)

# Initialize rate limiter
limiter = Limiter(key_func=get_remote_address, default_limits=["100 per minute"])

# Initialize FastAPI app
app = FastAPI(
    title="Patreon Character Submission API",
    description="API for managing character commission requests from Patreon supporters",
    version="1.0.0",
)

# Add rate limiter to app state
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url] if settings.environment == "production" else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files for uploads
app.mount("/uploads", StaticFiles(directory=settings.upload_dir), name="uploads")

# Mount static files (thumbnails and archives)
static_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "static")
if os.path.exists(static_dir):
    app.mount("/static", StaticFiles(directory=static_dir, follow_symlink=True), name="static")

# Include routers
app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(users.router, prefix="/api/users", tags=["Users"])
app.include_router(submissions.router, prefix="/api/submissions", tags=["Submissions"])
app.include_router(queue.router, prefix="/api/queue", tags=["Queue"])
app.include_router(admin.router, prefix="/api/admin", tags=["Admin"])

# Phase 1: Community Features
app.include_router(posts.router, prefix="/api/posts", tags=["Posts"])
app.include_router(post_tags.router, prefix="/api/posts", tags=["Post Tags"])
app.include_router(post_tags.review_router, prefix="/api/review", tags=["Review"])
app.include_router(community_requests.router, prefix="/api/requests", tags=["Community Requests"])
app.include_router(edits.router, prefix="/api/edits", tags=["Post Edits"])
app.include_router(global_edits.router, tags=["Global Edits"])
app.include_router(aliases.router, prefix="/api/aliases", tags=["Value Aliases"])


@app.get("/")
async def root():
    """Root endpoint."""
    return {
        "message": "Patreon Character Submission API",
        "version": "1.0.0",
        "docs": "/docs",
    }


@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "healthy"}
