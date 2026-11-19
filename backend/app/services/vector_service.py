import logging
import math
import httpx
from app.core.config import settings

logger = logging.getLogger(__name__)
_embedder = None


def _get_local_embedder():
    global _embedder
    if _embedder is None:
        from sentence_transformers import SentenceTransformer
        _embedder = SentenceTransformer("all-MiniLM-L6-v2")
    return _embedder


def _hf_embedding(texto: str) -> list[float]:
    url = "https://router.huggingface.co/hf-inference/models/sentence-transformers/all-MiniLM-L6-v2/pipeline/feature-extraction"
    headers = {"x-wait-for-model": "true"}
    if settings.HF_TOKEN:
        headers["Authorization"] = f"Bearer {settings.HF_TOKEN}"
    try:
        resp = httpx.post(url, headers=headers, json={"inputs": texto}, timeout=15.0)
        resp.raise_for_status()
        vec = resp.json()
        if isinstance(vec, list) and vec and isinstance(vec[0], list):
            vec = vec[0]
        if not isinstance(vec, list) or len(vec) != 384:
            raise ValueError(f"Dimensiones inesperadas: {len(vec) if isinstance(vec, list) else type(vec)}")
        norm = math.sqrt(sum(float(x) * float(x) for x in vec))
        if norm > 0:
            return [float(x) / norm for x in vec]
    except Exception as exc:
        logger.warning("Fallback embedding HF (%s)", exc)
    return [1e-6] + [0.0] * 383


def calcular_embedding(texto: str) -> list[float]:
    if settings.EMBEDDING_PROVIDER.lower() == "hf":
        return _hf_embedding(texto)
    return _get_local_embedder().encode(texto).tolist()
