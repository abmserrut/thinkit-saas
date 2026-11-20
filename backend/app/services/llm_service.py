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


FORMAT_GUIDES_ES = {
    "insight": (
        "Entrega exactamente 1 perspectiva aguda y realista (máximo 3 frases) bajo el título '⚡ Chispa de Perspectiva:'. "
        "Conecta el pensamiento del usuario con la idea cruzada explorando luces, contradicciones o matices reales. Nada de consuelos vacíos."
    ),
    "quote": (
        "Entrega una sola frase síntesis memorable, afilada y honesta (máximo 22 palabras) bajo el título '🎨 Frase Síntesis:'. "
        "Debe capturar la tensión real del tema sin sonar a tarjeta motivacional."
    ),
    "question": (
        "Entrega 1 sola pregunta abierta, incisiva y profunda bajo el título '❓ Pregunta Abierta:'. "
        "Debe atacar directamente los conceptos, dilemas o autores mencionados por el usuario. No inventes rutinas de oficina ni chats."
    ),
    "contrast": (
        "Actúa como abogado del diablo lúcido. Bajo el título '⚖️ Contraste Crítico:', plantea en 2 o 3 frases el argumento opuesto, "
        "el punto ciego o la zona gris incómoda que cuestiona la premisa del usuario (con rigor intelectual, no falsamente amable)."
    ),
    "action": (
        "Entrega 1 acción o criterio concreto y realista bajo el título '🛡️ Paso Realista:' (máximo 3 frases), "
        "útil para alguien con un dilema real, sin discursos grandilocuentes."
    ),
}

FORMAT_GUIDES_EN = {
    "insight": (
        "Deliver 1 sharp, grounded perspective (max 3 sentences) titled '⚡ Perspective Spark:'. "
        "Connect the user's thought with the cross-reference, acknowledging real tension and gray areas. Zero empty therapy clichés."
    ),
    "quote": (
        "Deliver 1 punchy, memorable synthesis line (max 22 words) titled '🎨 Synthesis Quote:'. "
        "Capture the genuine core tension without sounding like a generic motivational poster."
    ),
    "question": (
        "Deliver 1 probing, razor-sharp open question titled '❓ Open Question:'. "
        "Anchor it strictly to the actual concepts, dilemmas, or thinkers the user wrote about. Do not invent random office or chat scenarios."
    ),
    "contrast": (
        "Play a lucid devil's advocate. Titled '⚖️ Critical Contrast:', present in 2-3 sentences the strongest counter-argument, "
        "blind spot, or uncomfortable gray zone that challenges the user's premise with intellectual honesty."
    ),
    "action": (
        "Deliver 1 realistic, grounded step titled '🛡️ Realistic Move:' (max 3 sentences) for someone facing a real dilemma."
    ),
}


async def synthesize_with_ollama(
    thought: str,
    cross_source: str | None,
    cross_quote: str | None,
    fmt: str,
) -> str:
    is_en = _es_ingles(thought)
    guides = FORMAT_GUIDES_EN if is_en else FORMAT_GUIDES_ES
    rule = guides.get(fmt, guides["insight"])

    if is_en:
        system_msg = (
            "You are Think it's intellectual synthesis engine. Be honest, sharp, philosophical or practical as needed, "
            "embracing nuance, dissent, and real-world gray areas. Use plain, everyday human language — never stiff, academic, or over-complicated words. "
            "NEVER use generic filler like 'you are not alone', 'without judging yourself', or invented 9:30 meeting / late-night WhatsApp clichés."
        )
        user_msg = f'User thought: "{thought}"\n'
        if cross_source and cross_quote:
            user_msg += f'Lens / cross-reference ({cross_source}): "{cross_quote}"\n'
        user_msg += f"Task: {rule}"
    else:
        system_msg = (
            "Eres el motor de Think it. Piensas con claridad y honestidad, pero hablas como una persona real y lúcida (palabras cotidianas y directas; PROHIBIDO usar jerga académica, tecnicismos fríos o palabras rebuscadas), "
            "aceptando zonas grises, humor sutil y puntos opuestos cuando enriquezcan la idea. "
            "PROHIBIDO repetir frases de autoayuda como 'no estás solo en esa inquietud', 'sin juzgarte', "
            "'recuperar claridad' o inventar situaciones de 'WhatsApp a las 11pm' o 'reuniones a las 9:30'."
        )
        user_msg = f'Pensamiento del usuario: "{thought}"\n'
        if cross_source and cross_quote:
            user_msg += f'Lente o idea cruzada ({cross_source}): "{cross_quote}"\n'
        user_msg += f"Tarea: {rule}"

    if settings.AI_PROVIDER.lower() == "groq":
        if not settings.GROQ_API_KEY:
            raise HTTPException(status_code=500, detail="GROQ_API_KEY no configurada en el servidor.")
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                res = await client.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers={"Authorization": f"Bearer {settings.GROQ_API_KEY}"},
                    json={
                        "model": settings.GROQ_MODEL,
                        "messages": [
                            {"role": "system", "content": system_msg},
                            {"role": "user", "content": user_msg},
                        ],
                        "temperature": 0.85,
                        "top_p": 0.92,
                        "max_tokens": 600,
                    },
                )
                res.raise_for_status()
        except httpx.HTTPStatusError as exc:
            raise HTTPException(status_code=502, detail=f"Error del proveedor IA ({exc.response.status_code}).")
        except httpx.RequestError:
            raise HTTPException(status_code=504, detail="Tiempo de espera agotado al conectar con la IA.")
        content = res.json()["choices"][0]["message"]["content"]
        return re.sub(r"<think>.*?</think>\s*", "", content, flags=re.DOTALL).strip()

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
                    "temperature": 0.85,
                    "top_p": 0.92,
                    "top_k": 50,
                    "repeat_penalty": 1.22,
                    "repeat_last_n": 128,
                },
            },
        )
        res.raise_for_status()
        return res.json()["message"]["content"].strip()
