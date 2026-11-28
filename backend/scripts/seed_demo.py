import asyncio, secrets
from datetime import datetime, timedelta, timezone
from sqlalchemy import select, delete
from app.core.database import AsyncSessionLocal, engine
from app.core.security import hash_password
from app.models.models import Profile, Thought, Spark, Neuron, Follow

USERS = [
    ("elena_rios", "Elena Ríos", "Observadora Cotidiana", "Aprendiendo a vivir más lento, cuidar la calma y disfrutar las tardes sin prisa.", "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=300&auto=format&fit=crop&q=80", "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&auto=format&fit=crop&q=80", 310, 1420),
    ("mateo_vega", "Mateo Vega", "Pacificador Cotidiano", "Quiet mornings, better questions, and living without constant urgency.", "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&auto=format&fit=crop&q=80", "https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1200&auto=format&fit=crop&q=80", 85, 640),
    ("sofia_navarro", "Sofía Navarro", "Mente & Emociones", "Notas honestas sobre hábitos, inteligencia emocional y días normales.", "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300&auto=format&fit=crop&q=80", "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=1200&auto=format&fit=crop&q=80", 195, 920),
    ("lucas_mendez", "Lucas Méndez", "Experimentador", "Música, café, caminatas largas y aprender a soltar el perfeccionismo.", "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=300&auto=format&fit=crop&q=80", "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1200&auto=format&fit=crop&q=80", 140, 512),
    ("valeria_cruz", "Valeria Cruz", "Chispa Filosófica", "Preguntas pequeñas para entender lo que sentimos y elegir con calma.", "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80", "https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1200&auto=format&fit=crop&q=80", 164, 785),
]
POSTS = [
    ("elena_rios", 64, "🤔 Duda", "dataset", "Bienestar Real", "Descansar no es el premio por terminar tus tareas; es la gasolina para vivirlas sin amargarte.", "insight", False, 38, 12, "Siento mucha culpa cuando paro un domingo por la tarde sin hacer nada productivo.", "Tu mente no es una máquina para medir en horas útiles. El ocio sin culpa es donde regresan la claridad y las ganas."),
    ("mateo_vega", 52, "💭 Divagación", "thinker", "Elena Ríos", "Quiet mornings and asking better questions.", "quote", False, 52, 19, "Why do we answer 'so busy' when someone asks how we are, as if exhaustion were a badge of honor?", "«Being busy is not the same as feeling alive. Next time, share one small thing that genuinely moved you today.»"),
    ("sofia_navarro", 44, "🌱 Crecimiento", "none", None, None, "insight", False, 29, 8, "Escribir en voz alta lo que me pesa antes de dormir me quita el nudo del pecho casi al instante.", "Cuando sacas una emoción de la cabeza y la pones en palabras simples, deja de sentirse gigante."),
    ("lucas_mendez", 36, "🔥 Chispa", "dataset", "Productividad Suave", "La mente confunde el tamaño del reto con un peligro real.", "action", False, 44, 14, "Paso semanas esperando el momento perfecto para empezar algo que me ilusiona por miedo a hacerlo torpe.", "1. Permítete un primer intento imperfecto hoy.\n2. Hazlo solo 10 minutos sin juzgarte.\n3. Recuerda que empezar mal siempre supera a imaginar perfecto."),
    ("valeria_cruz", 28, "🤔 Duda", "dataset", "Estoicismo Práctico", "Cuidamos la opinión ajena más que nuestra propia paz.", "question", False, 31, 9, "¿Cuántas metas perseguimos por inercia o por encajar y no porque de verdad nos hagan bien?", "Si nadie pudiera verte ni aplaudirte durante un año entero, ¿qué seguirías eligiendo con alegría?"),
    ("elena_rios", 22, "🧘 Calma", "none", None, None, "insight", True, 41, 15, "Me cuesta mucho decirle a un amigo que hoy no tengo energía para sostener sus dramas porque siento que fallo.", "Poner un límite con cariño no es alejar a la gente; es enseñar cómo quererte sin vaciarte por dentro."),
    ("sofia_navarro", 18, "💡 Eureka", "none", None, None, "action", False, 27, 7, "Taking five quiet minutes to breathe and jot down one thought before checking my phone changed my mornings.", "1. Leave the phone across the room overnight.\n2. Write one honest sentence about how you feel.\n3. Choose one gentle intention for the day."),
    ("mateo_vega", 14, "🧘 Calma", "dataset", "Relaciones Humanas", "Escuchar sin prisa es una de las formas más raras de cariño.", "insight", False, 63, 22, "A veces quien te cuenta algo difícil no quiere consejos rápidos, solo sentir que no está solo.", "Antes de intentar arreglar el problema de alguien, pregunta con calma: ¿quieres que te escuche o que pensemos soluciones?"),
    ("lucas_mendez", 10, "🌱 Crecimiento", "none", None, None, "quote", False, 35, 11, "Cumplirte una promesa pequeña cada día cambia por completo la confianza que sientes contigo.", "«La autoestima silenciosa nace cada vez que haces lo que te prometiste, incluso cuando nadie mira.»"),
    ("valeria_cruz", 7, "🧘 Calma", "thinker", "Sofía Navarro", "Poner límites amables también es cuidarse.", "insight", True, 48, 16, "Responder mensajes de noche por miedo a parecer poco comprometida me estaba quitando el sueño.", "Responder a la mañana siguiente con amabilidad y claridad entrena relaciones sanas sin perder tu descanso."),
    ("lucas_mendez", 4, "🤔 Duda", "none", None, None, "contrast", False, 24, 6, "Comparison quietly steals the joy of your own pace when every feed looks like a highlight reel.", "Social speed rewards noise; real life unfolds in quiet chapters you only see from the inside."),
    ("elena_rios", 2, "🌱 Crecimiento", "thinker", "Valeria Cruz", "Preguntas que devuelven paz.", "question", False, 57, 18, "Decir 'todavía no lo sé' en voz alta da vértigo al principio, pero luego se siente extrañamente liberador.", "¿En qué tema de tu vida te daría paz soltar hoy la obligación de tener todas las respuestas?"),
]
NEURONS = [
    (0, "mateo_vega", 60, "Totalmente: empecé a bloquear la tarde del domingo como cita sagrada para descansar sin culpa."),
    (0, "sofia_navarro", 58, "Descansar bien es parte de cuidarnos, no un premio que haya que justificar."),
    (1, "elena_rios", 49, "Love this. Tomorrow I want to answer with whatever genuinely made me smile today."),
    (2, "lucas_mendez", 40, "Sacarlo de la cabeza al papel siempre baja el volumen del ruido mental."),
    (3, "valeria_cruz", 33, "El perfeccionismo muchas veces es solo miedo bien vestido."),
    (5, "sofia_navarro", 20, "Qué alivio leer esto: cuidar tu energía también protege la amistad real."),
    (7, "elena_rios", 12, "Esa pregunta antes de opinar me ha evitado mil malentendidos con gente que quiero."),
    (9, "mateo_vega", 5, "Poner horario humano a tus respuestas te devuelve la paz de la noche."),
]

async def main():
    now = datetime.now(timezone.utc)
    async with AsyncSessionLocal() as db:
        pmap = {}
        for un, fn, role, bio, av, cov, fg, fw in USERS:
            p = (await db.execute(select(Profile).where(Profile.username == un))).scalar_one_or_none()
            if not p:
                p = Profile(email=f"{un}@demo.thinkit.local", password_hash=hash_password(secrets.token_urlsafe(48)), username=un, is_demo=True)
                db.add(p)
            p.full_name, p.role_tag, p.bio, p.avatar_url, p.cover_url = fn, role, bio, av, cov
            p.demo_following_count, p.demo_followers_count, p.is_demo = fg, fw, True
            await db.flush()
            pmap[un] = p
        await db.execute(delete(Thought).where(Thought.user_id.in_([p.id for p in pmap.values()])))
        await db.flush()
        tlist = []
        for un, hrs, mood, ct, cs, cq, fmt, zr, sp, bn, orig, out in POSTS:
            th = Thought(user_id=pmap[un].id, mood_tag=mood, cross_type=ct, cross_source=cs, cross_quote=cq, output_format=fmt, is_zero_rollo=zr, demo_sparks_count=sp, demo_bounces_count=bn, original_thought=orig, transformed_output=out, created_at=now - timedelta(hours=hrs))
            db.add(th); await db.flush(); tlist.append(th)
        for f1, f2 in [("elena_rios", "mateo_vega"), ("mateo_vega", "elena_rios"), ("sofia_navarro", "elena_rios"), ("lucas_mendez", "mateo_vega"), ("valeria_cruz", "sofia_navarro")]:
            u1, u2 = pmap[f1].id, pmap[f2].id
            if not (await db.execute(select(Follow).where(Follow.follower_id == u1, Follow.following_id == u2))).scalar_one_or_none():
                db.add(Follow(follower_id=u1, following_id=u2))
        for idx, un, hrs, txt in NEURONS:
            db.add(Neuron(user_id=pmap[un].id, thought_id=tlist[idx].id, content=txt, created_at=now - timedelta(hours=hrs)))
        await db.commit()
        print(f"OK seed_demo: {len(pmap)} perfiles, {len(tlist)} pensamientos")
    await engine.dispose()

if __name__ == "__main__":
    asyncio.run(main())
