from contextlib import asynccontextmanager
import os
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select
from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.data.seed_bank import THINKIT_BANK_ITEMS
from app.models.models import IdeaDataset
from app.services.vector_service import calcular_embedding_async
from app.services.multimodal_service import UPLOAD_DIR
from app.api import auth, thoughts, interactions, multimodal, messages, safety


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with AsyncSessionLocal() as db:
        existing_titles = set((await db.execute(select(IdeaDataset.title))).scalars().all())
        added = 0
        for title, source, concept, category in THINKIT_BANK_ITEMS:
            if title not in existing_titles:
                db.add(
                    IdeaDataset(
                        title=title,
                        source=source,
                        concept=concept,
                        category=category,
                        embedding=await calcular_embedding_async(f"{title}. {concept}"),
                    )
                )
                added += 1
        missing = (await db.execute(select(IdeaDataset).where(IdeaDataset.embedding.is_(None)))).scalars().all()
        for item in missing:
            item.embedding = await calcular_embedding_async(f"{item.title}. {item.concept}")
        if added or missing:
            await db.commit()
    yield


_disable_docs = os.getenv("DISABLE_DOCS", "").lower() == "true"
app = FastAPI(
    title="Think it API",
    version="1.2.0",
    lifespan=lifespan,
    docs_url=None if _disable_docs else "/docs",
    redoc_url=None if _disable_docs else "/redoc",
    openapi_url=None if _disable_docs else "/openapi.json",
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    return response

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.FRONTEND_ORIGIN.split(",")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

app.include_router(auth.router)
app.include_router(thoughts.router)
app.include_router(interactions.router)
app.include_router(multimodal.router)
app.include_router(messages.router)
app.include_router(safety.router)


@app.api_route("/api/health", methods=["GET", "HEAD"])
async def health():
    return {"status": "ok"}
