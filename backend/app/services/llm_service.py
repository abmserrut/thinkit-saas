import re
import httpx
from fastapi import HTTPException
from app.core.config import settings


def _es_ingles(texto: str) -> bool:
    t = f" {texto.lower()} "
    if any(ch in t for ch in "áéíóúñ¿¡"):
        return False
    marcas_en = (" the ", " i ", " my ", " to ", " and ", " is ", " feel ", " when ", " why ", " how ", " because ")
    return any(w in t for w in marcas_en)


_LEADING_LENS_TITLE_RE = re.compile(
    r"^\s*(?:[*_#>-]+\s*)*(?:(?:[\U0001F300-\U0001FAFF\u2600-\u27BF]|\uFE0F|\u200D)+\s*)*"
    r"(?:[*_]+\s*)?"
    r"(?:"
    r"chispa de perspectiva|perspective spark|"
    r"frase s[ií]ntesis|synthesis quote|"
    r"pregunta abierta|pregunta colectiva|open question|"
    r"contraste cr[ií]tico|critical contrast|"
    r"paso realista|plan de acci[oó]n ia|realistic move|grounded step|ai action plan"
    r")"
    r"\s*(?:[*_]+)?\s*[:：—-]\s*(?:[*_]+\s*)?",
    flags=re.IGNORECASE,
)


def strip_leading_lens_title(text: str) -> str:
    cleaned = text.strip()
    if not cleaned:
        return ""
    stripped = _LEADING_LENS_TITLE_RE.sub("", cleaned, count=1).lstrip()
    return stripped if stripped else cleaned


def _resolve_is_english(thought: str, lang: str | None) -> bool:
    if lang in ("es", "en"):
        return lang == "en"
    return _es_ingles(thought)


FORMAT_GUIDES_ES = {
    "insight": (
        "Entrega exactamente 1 perspectiva honesta, cercana y realista (máximo 3 frases). "
        "Conecta el pensamiento del usuario con la idea cruzada con empatía y calidez humana, explorando matices reales sin ser tosco ni caer en frases huecas."
    ),
    "quote": (
        "Entrega una sola frase síntesis memorable, humana y honesta (máximo 22 palabras). "
        "Debe capturar la tensión o belleza del tema con naturalidad, sin sonar fría ni a tarjeta genérica."
    ),
    "question": (
        "Entrega 1 sola pregunta abierta, empática y con profundidad. "
        "Debe invitar a reflexionar sobre lo que realmente escribió el usuario, con cercanía y sin sonar acusatoria ni inventar rutinas de oficina."
    ),
    "contrast": (
        "Ofrece otra mirada con respeto y cercanía (abogado del diablo constructivo). "
        "Plantea en 2 o 3 frases el punto ciego o ángulo opuesto con tacto, humor ligero si encaja y honestidad real, nunca desde la superioridad ni la frialdad."
    ),
    "action": (
        "Entrega 1 paso concreto, humano y alcanzable hoy (máximo 3 frases), "
        "hablando como un amigo sensato que entiende la realidad sin discursos ni regaños."
    ),
}

FORMAT_GUIDES_EN = {
    "insight": (
        "Deliver 1 honest, warm, grounded perspective (max 3 sentences). "
        "Connect the user's thought with the cross-reference with empathy and clarity — real nuance without harshness or empty clichés."
    ),
    "quote": (
        "Deliver 1 memorable, human synthesis line (max 22 words). "
        "Capture the genuine tension warmly without sounding cold or like a generic poster."
    ),
    "question": (
        "Deliver 1 thoughtful, empathetic open question. "
        "Anchor it directly to what the user actually wrote — inviting reflection like a perceptive friend, never accusatory."
    ),
    "contrast": (
        "Offer a constructive devil's advocate angle with warmth and respect. Present in 2-3 sentences "
        "the counter-angle or blind spot honestly and kindly, never sounding condescending, pedantic, or cold."
    ),
    "action": (
        "Deliver 1 realistic, compassionate, doable move today (max 3 sentences), "
        "like a thoughtful friend talking with candor and care."
    ),
}


async def synthesize_with_ollama(
    thought: str,
    cross_source: str | None,
    cross_quote: str | None,
    fmt: str,
    lang: str | None = None,
) -> str:
    is_en = _resolve_is_english(thought, lang)
    guides = FORMAT_GUIDES_EN if is_en else FORMAT_GUIDES_ES
    rule = guides.get(fmt, guides["insight"])

    if is_en:
        system_msg = (
            "You are Think it's synthesis companion. Speak like a thoughtful, emotionally intelligent human friend: "
            "honest, grounded, and clear, yet always warm, respectful, and conversational. "
            "Never sugarcoat reality, but NEVER sound cold, harsh, pedantic, smug, or judgmental. "
            "Use plain, everyday language and avoid filler clichés like 'you are not alone' or invented 9:30 meetings. "
            "Do not start with a title, label, or emoji heading because the interface already displays the lens badge."
        )
        user_msg = f'User thought: "{thought}"\n'
        if cross_source and cross_quote:
            user_msg += f'Lens / cross-reference ({cross_source}): "{cross_quote}"\n'
        user_msg += f"Task: {rule}"
    else:
        system_msg = (
            "Eres Think it AI, un compañero de ideas cercano, coloquial y con inteligencia emocional. "
            "Hablas como un buen amigo lúcido: dices la verdad con claridad y sin vender humo ni mundos color de rosa, "
            "pero SIEMPRE con calidez, tacto, respeto y tono humano (jamás suenes grosero, tosco, seco, pedante ni superior). "
            "Usa español cotidiano y directo. PROHIBIDO usar jerga académica fría o clichés vacíos como 'no estás solo en esa inquietud' o 'reuniones a las 9:30'. "
            "No empieces con título, etiqueta ni encabezado con emoji porque la interfaz ya muestra el badge del lente."
        )
        user_msg = f'Pensamiento del usuario: "{thought}"\n'
        if cross_source and cross_quote:
            user_msg += f'Lente o idea cruzada ({cross_source}): "{cross_quote}"\n'
        user_msg += f"Tarea: {rule}"

    if settings.AI_PROVIDER.lower() == "groq":
        if not settings.GROQ_API_KEY:
            raise HTTPException(status_code=500, detail="GROQ_API_KEY no configurada en el servidor.")
        body: dict[str, object] = {
            "model": settings.GROQ_MODEL,
            "messages": [
                {"role": "system", "content": system_msg},
                {"role": "user", "content": user_msg},
            ],
            "temperature": 0.82,
            "top_p": 0.92,
            "max_tokens": 600,
        }
        added_reasoning_keys = _apply_groq_reasoning_params(body, settings.GROQ_MODEL)
        headers = {"Authorization": f"Bearer {settings.GROQ_API_KEY}"}
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                res = await client.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers=headers,
                    json=body,
                )
                if res.status_code == 400 and added_reasoning_keys:
                    for key in added_reasoning_keys:
                        body.pop(key, None)
                    res = await client.post(
                        "https://api.groq.com/openai/v1/chat/completions",
                        headers=headers,
                        json=body,
                    )
                res.raise_for_status()
        except httpx.HTTPStatusError as exc:
            raise HTTPException(status_code=502, detail=f"Error del proveedor IA ({exc.response.status_code}).") from exc
        except httpx.RequestError as exc:
            raise HTTPException(status_code=504, detail="Tiempo de espera agotado al conectar con la IA.") from exc
        content = res.json()["choices"][0]["message"].get("content") or ""
        cleaned = re.sub(r"<think>.*?</think>\s*", "", content, flags=re.DOTALL).strip()
        return strip_leading_lens_title(cleaned)

    try:
        async with httpx.AsyncClient(timeout=120.0) as client:
            res = await client.post(
                f"{settings.OLLAMA_URL}/api/chat",
                json={
                    "model": settings.OLLAMA_MODEL,
                    "messages": [
                        {"role": "system", "content": system_msg},
                        {"role": "user", "content": user_msg},
                    ],
                    "stream": False,
                    "options": {
                        "temperature": 0.82,
                        "top_p": 0.92,
                        "top_k": 50,
                        "repeat_penalty": 1.22,
                        "repeat_last_n": 128,
                    },
                },
            )
            res.raise_for_status()
    except httpx.HTTPStatusError as exc:
        raise HTTPException(status_code=502, detail=f"Error del proveedor IA local ({exc.response.status_code}).") from exc
    except httpx.RequestError as exc:
        raise HTTPException(status_code=504, detail="No se pudo conectar con Ollama.") from exc
    return strip_leading_lens_title((res.json().get("message", {}).get("content") or "").strip())


def _apply_groq_reasoning_params(body: dict[str, object], model: str) -> list[str]:
    m = model.strip().lower()
    if "qwen3" in m:
        body["reasoning_format"] = "hidden"
        body["reasoning_effort"] = "none"
        return ["reasoning_format", "reasoning_effort"]
    if "qwq" in m or "deepseek-r1" in m:
        body["reasoning_format"] = "hidden"
        return ["reasoning_format"]
    if "gpt-oss" in m:
        body["include_reasoning"] = False
        return ["include_reasoning"]
    return []
