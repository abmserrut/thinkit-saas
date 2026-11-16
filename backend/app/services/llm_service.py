import httpx
from app.core.config import settings


def _es_ingles(texto: str) -> bool:
    t = f" {texto.lower()} "
    if any(ch in t for ch in "áéíóúñ¿¡"):
        return False
    marcas_en = (" the ", " i ", " my ", " to ", " and ", " is ", " feel ", " when ", " why ", " how ", " because ")
    return any(w in t for w in marcas_en)


async def synthesize_with_ollama(
    thought: str,
    cross_source: str | None,
    cross_quote: str | None,
    fmt: str,
) -> str:
    if _es_ingles(thought):
        user_msg = f'Thought: "{thought}"\n'
        if cross_source and cross_quote:
            user_msg += f'Crossed with: {cross_source} -> "{cross_quote}"\n'
        user_msg += f"Requested format: {fmt}"
    else:
        user_msg = f'Pensamiento: "{thought}"\n'
        if cross_source and cross_quote:
            user_msg += f'Cruzado con: {cross_source} -> "{cross_quote}"\n'
        user_msg += f"Formato solicitado: {fmt}"

    async with httpx.AsyncClient(timeout=120.0) as client:
        res = await client.post(
            f"{settings.OLLAMA_URL}/api/chat",
            json={
                "model": settings.OLLAMA_MODEL,
                "messages": [{"role": "user", "content": user_msg}],
                "stream": False,
                "options": {"temperature": 0.7},
            },
        )
        res.raise_for_status()
        return res.json()["message"]["content"].strip()