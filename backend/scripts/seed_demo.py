import asyncio, secrets
from datetime import datetime, timedelta, timezone
from urllib.parse import quote
from sqlalchemy import select
from app.core.database import AsyncSessionLocal, engine
from app.core.security import hash_password
from app.models.models import Profile, Thought, Spark, Neuron, Follow

def _av(bg: str, fg: str, ch: str) -> str:
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="{bg}"/><circle cx="60" cy="46" r="22" fill="{fg}" opacity=".92"/><path d="M24 108c4-22 20-34 36-34s32 12 36 34" fill="{fg}" opacity=".92"/><text x="60" y="53" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="18" fill="{bg}">{ch}</text></svg>'
    return f"data:image/svg+xml;utf8,{quote(svg)}"

USERS = [
    ("elena_rios", "Elena Ríos", "Diseño & Claridad", "Obsesionada con interfaces calmas que devuelven atención.", "#4f46e5", "#eef2ff", "ER"),
    ("mateo_vega", "Mateo Vega", "Pensamiento Sistémico", "Conectando modelos mentales, producto y complejidad.", "#0f766e", "#f0fdfa", "MV"),
    ("sofia_navarro", "Sofía Navarro", "Hábitos & Mente", "Notas diarias sobre foco profundo y neurociencia práctica.", "#7c3aed", "#f5f3ff", "SN"),
    ("lucas_mendez", "Lucas Méndez", "Indie Builder", "Construyendo herramientas pequeñas con criterio largo.", "#be123c", "#fff1f2", "LM"),
    ("valeria_cruz", "Valeria Cruz", "Filosofía Aplicada", "Preguntas incómodas para pensar mejor sin ruido.", "#b45309", "#fffbeb", "VC"),
]
POSTS = [
    ("elena_rios", 68, "🧘 Calma", "dataset", "Diseño Calmo", "La mejor interfaz desaparece cuando el usuario logra pensar.", "insight", False, "Cada notificación que quitamos de la pantalla devuelve unos minutos reales de paz mental.", "La simplicidad no es quitar funciones: es proteger el silencio cognitivo para que la idea respire."),
    ("mateo_vega", 54, "💡 Eureka", "dataset", "Navaja de Occam", "Si un flujo requiere un tutorial de 10 minutos, el modelo mental está roto.", "action", False, "Llevo tres días complicando un onboarding cuando el usuario solo quiere probar el primer cruce en 15 segundos.", "1. Elimina pasos previos al primer valor.\n2. Muestra un ejemplo real vivo.\n3. Pide datos solo cuando aporten contexto."),
    ("sofia_navarro", 46, "🌱 Crecimiento", "none", None, None, "quote", False, "Escribir en voz alta tus dudas antes de dormir descarga la memoria de trabajo.", "«No necesitas resolver hoy toda la semana; basta con vaciar la mente en un lugar honesto.»"),
    ("lucas_mendez", 39, "🔥 Chispa", "thinker", "Mateo Vega", "El modelo mental se nota en el primer minuto.", "contrast", False, "A veces dudo si lanzar rápido con bordes ásperos o esperar a que todo brille.", "Lanzar temprano valida realidad; pulir en aislamiento valida ego. El punto medio es lanzar pequeño pero digno."),
    ("valeria_cruz", 32, "🤔 Duda", "dataset", "Estoicismo Práctico", "Controlamos la atención, casi nunca el resultado inmediato.", "question", False, "¿Cuántas metas perseguimos por inercia ajena y no por deseo propio?", "¿Qué proyecto mantendrías igual si nadie pudiera aplaudirlo en redes durante un año?"),
    ("elena_rios", 26, "💭 Divagación", "none", None, None, "insight", True, "Zero Rollo: el blanco alrededor de un texto también comunica respeto por quien lee.", "Cuando reduces la densidad visual, las ideas complejas dejan de intimidar y empiezan a dialogar."),
    ("sofia_navarro", 21, "💡 Eureka", "thinker", "Elena Ríos", "Proteger el silencio cognitivo.", "action", False, "Cambié revisar métricas cada hora por un bloque fijo los viernes.", "Reserva 25 minutos sin pestañas abiertas: una sola pregunta, una libreta y cero comparaciones."),
    ("mateo_vega", 17, "🔥 Chispa", "dataset", "Segundo Orden", "Toda solución rápida crea su siguiente cuello de botella.", "insight", False, "Optimizar velocidad sin claridad solo te lleva más rápido al lugar equivocado.", "Antes de acelerar una herramienta, comprueba qué hábito está amplificando."),
    ("lucas_mendez", 12, "🌱 Crecimiento", "none", None, None, "quote", False, "Cinco usuarios reales que vuelven cada semana valen más que mil clics curiosos.", "«Construye primero para cinco mentes atentas; la escala llega después como consecuencia.»"),
    ("valeria_cruz", 8, "🧘 Calma", "thinker", "Sofía Navarro", "Vaciar la mente antes de dormir.", "insight", True, "Pensar lento es casi un acto rebelde en feeds diseñados para reaccionar en 2 segundos.", "Una idea necesita pausa para cruzar con otra distinta; la prisa solo repite clichés."),
    ("lucas_mendez", 5, "💡 Eureka", "dataset", "Fricción Positiva", "Un pequeño freno consciente evita decisiones impulsivas.", "action", False, "Cruzar mi borrador con otra perspectiva me ahorró reescribir todo un módulo.", "1. Escribe la idea cruda.\n2. Crúzala con un ángulo opuesto.\n3. Quédate solo con la acción mínima de hoy."),
    ("elena_rios", 3, "🔥 Chispa", "none", None, None, "question", False, "¿Qué cambiaría en tu trabajo si tus herramientas no compitieran por tu dopamina?", "¿Cuántas horas recuperarías esta semana si tus apps solo hablaran cuando tú las llamas?"),
]
NEURONS = [
    (0, "mateo_vega", 65, "Totalmente: el diseño calmo se siente como entrar a una biblioteca ordenada."),
    (1, "lucas_mendez", 50, "Regla de oro para cualquier SaaS: primer resultado útil antes de pedir configuración."),
    (4, "sofia_navarro", 30, "Esa pregunta me hizo archivar dos tareas que llevaba semanas arrastrando por inercia."),
    (7, "valeria_cruz", 15, "Pensar en segundo orden cambia por completo qué decides automatizar."),
]

async def main():
    now = datetime.now(timezone.utc)
    async with AsyncSessionLocal() as db:
        pmap = {}
        for un, fn, role, bio, bg, fg, ch in USERS:
            p = (await db.execute(select(Profile).where(Profile.username == un))).scalar_one_or_none()
            if not p:
                p = Profile(email=f"{un}@demo.thinkit.local", password_hash=hash_password(secrets.token_urlsafe(48)), username=un, full_name=fn, role_tag=role, bio=bio, avatar_url=_av(bg, fg, ch), is_demo=True)
                db.add(p); await db.flush()
            pmap[un] = p
        tlist = []
        for un, hrs, mood, ct, cs, cq, fmt, zr, orig, out in POSTS:
            uid = pmap[un].id
            th = (await db.execute(select(Thought).where(Thought.user_id == uid, Thought.original_thought == orig))).scalar_one_or_none()
            if not th:
                th = Thought(user_id=uid, mood_tag=mood, cross_type=ct, cross_source=cs, cross_quote=cq, output_format=fmt, is_zero_rollo=zr, original_thought=orig, transformed_output=out, created_at=now - timedelta(hours=hrs))
                db.add(th); await db.flush()
            tlist.append(th)
        for f1, f2 in [("elena_rios", "mateo_vega"), ("mateo_vega", "elena_rios"), ("sofia_navarro", "elena_rios"), ("lucas_mendez", "mateo_vega"), ("valeria_cruz", "sofia_navarro")]:
            u1, u2 = pmap[f1].id, pmap[f2].id
            if not (await db.execute(select(Follow).where(Follow.follower_id == u1, Follow.following_id == u2))).scalar_one_or_none():
                db.add(Follow(follower_id=u1, following_id=u2))
        for idx, un in [(0, "mateo_vega"), (0, "sofia_navarro"), (1, "elena_rios"), (3, "valeria_cruz"), (4, "lucas_mendez"), (7, "elena_rios"), (9, "mateo_vega")]:
            uid, tid = pmap[un].id, tlist[idx].id
            if not (await db.execute(select(Spark).where(Spark.user_id == uid, Spark.thought_id == tid))).scalar_one_or_none():
                db.add(Spark(user_id=uid, thought_id=tid))
        for idx, un, hrs, txt in NEURONS:
            uid, tid = pmap[un].id, tlist[idx].id
            if not (await db.execute(select(Neuron).where(Neuron.user_id == uid, Neuron.thought_id == tid, Neuron.content == txt))).scalar_one_or_none():
                db.add(Neuron(user_id=uid, thought_id=tid, content=txt, created_at=now - timedelta(hours=hrs)))
        await _polish(db, pmap, tlist, now)
        await db.commit()
        print(f"OK seed_demo: {len(pmap)} perfiles demo, {len(tlist)} pensamientos")
    await engine.dispose()


MEDIA_METRICS = {
    "elena_rios": ("https://images.unsplash.com/photo-1517841905240-472988babdf9?w=300&auto=format&fit=crop&q=80", "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&auto=format&fit=crop&q=80", 310, 1420),
    "mateo_vega": ("https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&auto=format&fit=crop&q=80", "https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1200&auto=format&fit=crop&q=80", 85, 640),
    "sofia_navarro": ("https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300&auto=format&fit=crop&q=80", "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=1200&auto=format&fit=crop&q=80", 195, 920),
    "lucas_mendez": ("https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=300&auto=format&fit=crop&q=80", "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1200&auto=format&fit=crop&q=80", 140, 512),
    "valeria_cruz": ("https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80", "https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1200&auto=format&fit=crop&q=80", 164, 785),
}


POST_METRICS = [(38,12),(52,19),(29,8),(44,14),(31,9),(41,15),(27,7),(63,22),(35,11),(48,16),(24,6),(57,18)]
EXTRA_NEURONS = [
    (0, "sofia_navarro", 62, "Yo desactivé todos los badges rojos del teléfono y mi foco cambió en 48 horas."),
    (2, "elena_rios", 44, "Vaciar la cabeza antes de dormir es mano de santo para bajar revoluciones."),
    (3, "mateo_vega", 36, "Lanzar pequeño y conversar con 5 usuarios reales siempre gana a adivinar."),
    (5, "lucas_mendez", 24, "Ese aire visual hace que leer un texto largo dé gusto y no pereza."),
    (6, "valeria_cruz", 19, "Un bloque fijo los viernes vale oro frente a mirar métricas cada hora."),
    (8, "elena_rios", 10, "Cinco mentes atentas que regresan valen más que mil clics de paso."),
    (10, "mateo_vega", 4, "Cruzar con el ángulo opuesto te ahorra semanas de trabajo innecesario."),
    (11, "sofia_navarro", 2, "Probablemente ganaría dos horas limpias cada mañana sin interrupciones."),
]
async def _polish(db, pmap, tlist, now):
    for un, (av, cov, fg, fw) in MEDIA_METRICS.items():
        pr = pmap[un]; pr.avatar_url = av; pr.cover_url = cov; pr.demo_following_count = fg; pr.demo_followers_count = fw
    for i, th in enumerate(tlist):
        sp, bn = POST_METRICS[i % len(POST_METRICS)]; th.demo_sparks_count = sp; th.demo_bounces_count = bn
    for idx, un, hrs, txt in EXTRA_NEURONS:
        uid, tid = pmap[un].id, tlist[idx].id
        if not (await db.execute(select(Neuron).where(Neuron.user_id == uid, Neuron.thought_id == tid, Neuron.content == txt))).scalar_one_or_none():
            db.add(Neuron(user_id=uid, thought_id=tid, content=txt, created_at=now - timedelta(hours=hrs)))

if __name__ == "__main__":
    asyncio.run(main())
