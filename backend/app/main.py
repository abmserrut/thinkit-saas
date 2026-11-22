from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select
from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.models.models import IdeaDataset
from app.services.vector_service import calcular_embedding
from app.services.multimodal_service import UPLOAD_DIR
from app.api import auth, thoughts, interactions, multimodal, messages


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with AsyncSessionLocal() as db:
        missing = (await db.execute(select(IdeaDataset).where(IdeaDataset.embedding.is_(None)))).scalars().all()
        for item in missing:
            item.embedding = calcular_embedding(f"{item.title}. {item.concept}")
        if missing:
            await db.commit()
    yield


app = FastAPI(title="Think it API", version="1.1.0", lifespan=lifespan)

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


@app.api_route("/api/health", methods=["GET", "HEAD"])
async def health():
    return {"status": "ok"}