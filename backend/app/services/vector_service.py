import logging
import math
import random
import re
from typing import Any, Sequence
import httpx
from fastapi.concurrency import run_in_threadpool
from app.core.config import settings

logger = logging.getLogger(__name__)
_embedder = None
_embedder_model: str | None = None

_STOPWORDS = {
    "para", "como", "pero", "porque", "cuando", "donde", "sobre", "entre", "desde",
    "hasta", "todo", "toda", "todos", "nada", "algo", "mucho", "poco", "siempre",
    "nunca", "solo", "esto", "esta", "este", "esos", "esas", "unos", "unas",
    "that", "this", "with", "from", "have", "what", "when", "where", "which",
    "about", "into", "just", "more", "only", "your", "their", "they", "them",
}


def _hf_model_url() -> str:
    model = settings.EMBEDDING_MODEL.strip() or "all-MiniLM-L6-v2"
    repo_id = model if "/" in model else f"sentence-transformers/{model}"
    return f"https://router.huggingface.co/hf-inference/models/{repo_id}/pipeline/feature-extraction"


def _normalize_hf_vector(vec: Any) -> list[float] | None:
    if isinstance(vec, list) and vec and isinstance(vec[0], list):
        vec = vec[0]
    if not isinstance(vec, list) or len(vec) != 384:
        return None
    norm = math.sqrt(sum(float(x) * float(x) for x in vec))
    return [float(x) / norm for x in vec] if norm > 0 else None


def _get_local_embedder():
    global _embedder, _embedder_model
    model = settings.EMBEDDING_MODEL.strip() or "all-MiniLM-L6-v2"
    if _embedder is None or _embedder_model != model:
        from sentence_transformers import SentenceTransformer
        _embedder = SentenceTransformer(model)
        _embedder_model = model
    return _embedder


def _hf_headers() -> dict[str, str]:
    headers = {"x-wait-for-model": "true"}
    if settings.HF_TOKEN:
        headers["Authorization"] = f"Bearer {settings.HF_TOKEN}"
    return headers


def _hf_embedding(texto: str) -> list[float] | None:
    try:
        resp = httpx.post(_hf_model_url(), headers=_hf_headers(), json={"inputs": texto}, timeout=15.0)
        resp.raise_for_status()
        return _normalize_hf_vector(resp.json())
    except Exception as exc:
        logger.warning("Fallback embedding HF (%s)", exc)
        return None


async def _hf_embedding_async(texto: str) -> list[float] | None:
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(_hf_model_url(), headers=_hf_headers(), json={"inputs": texto})
            resp.raise_for_status()
            return _normalize_hf_vector(resp.json())
    except Exception as exc:
        logger.warning("Fallback embedding HF (%s)", exc)
        return None


def calcular_embedding(texto: str) -> list[float] | None:
    provider = settings.EMBEDDING_PROVIDER.lower()
    if provider == "lite":
        return None
    if provider == "hf":
        return _hf_embedding(texto)
    return _get_local_embedder().encode(texto).tolist()


async def calcular_embedding_async(texto: str) -> list[float] | None:
    provider = settings.EMBEDDING_PROVIDER.lower()
    if provider == "lite":
        return None
    if provider == "hf":
        return await _hf_embedding_async(texto)
    return await run_in_threadpool(calcular_embedding, texto)


def seleccionar_idea_lite(texto: str, ideas: Sequence[Any]) -> Any | None:
    if not ideas:
        return None
    tokens = {
        w for w in re.findall(r"[a-záéíóúñü]{4,}", texto.lower())
        if w not in _STOPWORDS
    }
    if not tokens:
        return random.choice(list(ideas))

    scored: list[tuple[int, Any]] = []
    for idea in ideas:
        haystack = f"{getattr(idea, 'title', '')} {getattr(idea, 'concept', '')} {getattr(idea, 'source', '')} {getattr(idea, 'category', '')}".lower()
        score = sum(1 for tok in tokens if tok in haystack)
        scored.append((score, idea))

    best_score = max(s for s, _ in scored)
    if best_score == 0:
        return random.choice(list(ideas))
    top_candidates = [idea for s, idea in scored if s == best_score]
    return random.choice(top_candidates)
