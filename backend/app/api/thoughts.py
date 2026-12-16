import re
import uuid
from collections import Counter
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy import select, desc, func, text, or_, and_
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.security import get_current_user, get_optional_user
from app.core.rate_limit import user_rate_limit
from app.models.models import Thought, Profile, IdeaDataset, DailyReflection, Spark, Bounce, Neuron, Follow, UserRelation
from app.schemas.schemas import ThoughtCreate, ThoughtUpdate, SynthesizeRequest, DailyReflectionCreate
from app.services.vector_service import calcular_embedding, seleccionar_idea_lite
from app.services.llm_service import synthesize_with_ollama
from app.api.auth import serialize_profile, build_profile_with_stats

router = APIRouter(prefix="/api", tags=["Thoughts & AI"])

STOPWORDS = {
    "para", "como", "pero", "porque", "cuando", "donde", "quien", "sobre", "entre", "desde",
    "hasta", "todo", "toda", "todos", "todas", "algo", "nada", "mucho", "poco", "siempre",
    "nunca", "solo", "también", "tambien", "esta", "este", "esto", "estos", "estas", "tiene",
    "tengo", "tener", "hacer", "hago", "creo", "siento", "quiero", "puedo", "puede", "cada",
    "aqui", "aquí", "más", "mas", "muy", "bien", "vida", "cosas", "cosa", "mente",
    "that", "this", "with", "from", "have", "what", "when", "where", "which", "about", "there",
    "their", "they", "would", "could", "should", "just", "like", "more", "some", "into", "your",
    "feel", "think", "thought", "really", "always", "never", "today", "myself",
}


async def _serialize_thought(
    db: AsyncSession,
    t: Thought,
    author: Profile,
    current_user: Profile | None,
    author_cache: dict[uuid.UUID, dict] | None = None,
) -> dict:
    viewer_id = current_user.id if current_user else None

    if t.is_anonymous:
        author_payload = {
            "id": "anon",
            "name": "Thinker Anónimo",
            "handle": "@mente_en_paz",
            "avatar": "",
            "coverUrl": "",
            "bio": "",
            "roleTag": "Anónimo",
            "followingCount": 0,
            "followersCount": 0,
            "sparksReceived": 0,
            "isFollowing": False,
            "isDemo": False,
        }
    else:
        if author_cache is not None and author.id in author_cache:
            author_payload = author_cache[author.id]
        else:
            author_payload = await build_profile_with_stats(author, db, viewer_id, include_email=False)
            if author_cache is not None:
                author_cache[author.id] = author_payload

    sparks_count = (await db.execute(select(func.count()).select_from(Spark).where(Spark.thought_id == t.id))).scalar() or 0
    bounces_count = (await db.execute(select(func.count()).select_from(Bounce).where(Bounce.thought_id == t.id))).scalar() or 0

    if not t.is_anonymous and getattr(author, "is_demo", False):
        sparks_count += int(getattr(t, "demo_sparks_count", 0) or 0)
        bounces_count += int(getattr(t, "demo_bounces_count", 0) or 0)
    sparkers_rows = (
        await db.execute(
            select(Profile)
            .join(Spark, Spark.user_id == Profile.id)
            .where(Spark.thought_id == t.id)
            .order_by(desc(Spark.created_at))
            .limit(25)
        )
    ).scalars().all()

    neurons_rows = (
        await db.execute(
            select(Neuron, Profile)
            .join(Profile, Neuron.user_id == Profile.id)
            .where(Neuron.thought_id == t.id)
            .order_by(Neuron.created_at)
        )
    ).all()

    uid_str = str(current_user.id) if current_user else None
    neuron_stats_rows = (
        await db.execute(
            text(
                "SELECT n.id::text, COUNT(ns.id) AS cnt, "
                "COALESCE(BOOL_OR(ns.user_id = CAST(:uid AS uuid)), false) AS sparked "
                "FROM public.neurons n "
                "LEFT JOIN public.neuron_sparks ns ON ns.neuron_id = n.id "
                "WHERE n.thought_id = CAST(:tid AS uuid) "
                "GROUP BY n.id"
            ),
            {"tid": str(t.id), "uid": uid_str},
        )
    ).all()
    neuron_stats = {row[0]: (int(row[1]), bool(row[2])) for row in neuron_stats_rows}

    has_sparked = False
    has_bounced = False
    if current_user:
        has_sparked = bool((await db.execute(select(Spark).where(Spark.thought_id == t.id, Spark.user_id == current_user.id))).scalar_one_or_none())
        has_bounced = bool((await db.execute(select(Bounce).where(Bounce.thought_id == t.id, Bounce.user_id == current_user.id))).scalar_one_or_none())

    return {
        "id": str(t.id),
        "author": author_payload,
        "isMine": bool(current_user and t.user_id == current_user.id),
        "originalThought": t.original_thought,
        "moodTag": t.mood_tag,
        "crossedWith": {"type": t.cross_type, "sourceName": t.cross_source, "thoughtText": t.cross_quote} if t.cross_source else None,
        "aiSynthesizedOutput": t.transformed_output,
        "outputFormat": t.output_format,
        "imageUrl": t.image_url,
        "isZeroRollo": t.is_zero_rollo,
        "isAnonymous": t.is_anonymous,
        "isPrivate": t.is_private,
        "isArchived": t.is_archived,
        "sparksCount": sparks_count,
        "sparkers": [serialize_profile(sp) for sp in sparkers_rows],
        "bouncesCount": bounces_count,
        "hasSparked": has_sparked,
        "hasBounced": has_bounced,
        "createdAt": t.created_at.isoformat(),
        "comments": [
            {
                "id": str(n.id),
                "author": serialize_profile(na),
                "text": n.content,
                "createdAt": n.created_at.isoformat(),
                "sparksCount": neuron_stats.get(str(n.id), (0, False))[0],
                "hasSparked": neuron_stats.get(str(n.id), (0, False))[1],
                "isMine": bool(current_user and n.user_id == current_user.id),
            }
            for n, na in neurons_rows
        ],
    }


@router.get("/dataset")
async def list_dataset(db: AsyncSession = Depends(get_db)):
    rows = (await db.execute(select(IdeaDataset))).scalars().all()
    return [{"id": str(r.id), "title": r.title, "source": r.source, "concept": r.concept, "category": r.category} for r in rows]


@router.get("/thinkers")
async def list_thinkers(
    q: str | None = Query(None),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_user: Profile | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Profile)
    if q and q.strip():
        p = f"%{q.strip()}%"
        stmt = stmt.where(or_(Profile.full_name.ilike(p), Profile.username.ilike(p), Profile.bio.ilike(p), Profile.role_tag.ilike(p)))
    stmt = stmt.order_by(desc(Profile.created_at)).offset(offset).limit(limit)
    rows = (await db.execute(stmt)).scalars().all()
    viewer_id = current_user.id if current_user else None
    return [await build_profile_with_stats(r, db, viewer_id) for r in rows]


@router.get("/users/{user_id}")
async def get_user_profile(
    user_id: uuid.UUID,
    current_user: Profile | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    target = (await db.execute(select(Profile).where(Profile.id == user_id))).scalar_one_or_none()
    if not target:
        raise HTTPException(status_code=404, detail="Thinker no encontrado.")
    viewer_id = current_user.id if current_user else None
    return await build_profile_with_stats(target, db, viewer_id, include_email=(viewer_id == target.id))


@router.get("/users/{user_id}/network")
async def get_user_network(
    user_id: uuid.UUID,
    current_user: Profile | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    viewer_id = current_user.id if current_user else None
    followers_rows = (
        await db.execute(select(Profile).join(Follow, Follow.follower_id == Profile.id).where(Follow.following_id == user_id).limit(50))
    ).scalars().all()
    following_rows = (
        await db.execute(select(Profile).join(Follow, Follow.following_id == Profile.id).where(Follow.follower_id == user_id).limit(50))
    ).scalars().all()
    return {
        "followers": [await build_profile_with_stats(p, db, viewer_id) for p in followers_rows],
        "following": [await build_profile_with_stats(p, db, viewer_id) for p in following_rows],
    }


@router.get("/users/{user_id}/thoughts")
async def get_user_thoughts(
    user_id: uuid.UUID,
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_user: Profile | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(Thought, Profile)
        .join(Profile, Thought.user_id == Profile.id)
        .where(
            Thought.user_id == user_id,
            Thought.is_private == False,
            Thought.is_archived == False,
            Thought.is_anonymous == False,
        )
        .order_by(desc(Thought.created_at))
        .offset(offset)
        .limit(limit)
    )
    items = (await db.execute(stmt)).all()
    cache: dict[uuid.UUID, dict] = {}
    return [await _serialize_thought(db, t, author, current_user, cache) for t, author in items]


@router.get("/trends")
async def get_trends(db: AsyncSession = Depends(get_db)):
    rows = (
        await db.execute(
            select(Thought.original_thought, Thought.mood_tag)
            .where(Thought.is_private == False, Thought.is_archived == False)
            .order_by(desc(Thought.created_at))
            .limit(200)
        )
    ).all()

    word_counts: Counter[str] = Counter()
    for text_val, _mood in rows:
        words = re.findall(r"[a-záéíóúñ]{5,}", text_val.lower())
        for w in set(words):
            if w not in STOPWORDS:
                word_counts[w] += 1

    trends = []
    for word, count in word_counts.most_common(4):
        tag = f"#{word.capitalize()}"
        trends.append({
            "tag": tag,
            "query": word,
            "subtitle": f"{count} {'pensamiento reciente' if count == 1 else 'pensamientos recientes'}",
        })
    if not trends:
        trends = [{"tag": "#PrimerasChispas", "query": "", "subtitle": "Comparte la primera idea del día"}]
    return trends


@router.post(
    "/thoughts/synthesize",
    dependencies=[
        Depends(user_rate_limit("synthesize_min", 8, 60)),
        Depends(user_rate_limit("synthesize_day", 40, 86400)),
    ],
)
async def synthesize_thought(
    payload: SynthesizeRequest,
    _current_user: Profile = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    cross_source = payload.cross_source
    cross_quote = payload.cross_quote
    if not cross_source or not cross_quote:
        q_vec = calcular_embedding(payload.thought)
        if q_vec is not None:
            rag_res = await db.execute(select(IdeaDataset).where(IdeaDataset.embedding.is_not(None)).order_by(IdeaDataset.embedding.cosine_distance(q_vec)).limit(1))
            best = rag_res.scalar_one_or_none()
        else:
            all_ideas = (await db.execute(select(IdeaDataset))).scalars().all()
            best = seleccionar_idea_lite(payload.thought, all_ideas)
        if best:
            cross_source, cross_quote = best.source, best.concept

    output = await synthesize_with_ollama(payload.thought, cross_source, cross_quote, payload.format)
    return {"synthesized_output": output, "rag_cross_source": cross_source, "rag_cross_quote": cross_quote}


@router.api_route("/thoughts", methods=["GET", "HEAD"])
async def get_thoughts(
    zero_rollo: bool = Query(False),
    following_only: bool = Query(False),
    q: str | None = Query(None),
    limit: int = Query(60, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_user: Profile | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    if following_only and not current_user:
        return []
    stmt = (
        select(Thought, Profile)
        .join(Profile, Thought.user_id == Profile.id)
        .where(Thought.is_private == False, Thought.is_archived == False, Thought.is_zero_rollo == zero_rollo)
    )
    if current_user:
        hidden_users_subq = select(UserRelation.target_id).where(UserRelation.actor_id == current_user.id)
        blocked_by_subq = select(UserRelation.actor_id).where(
            UserRelation.target_id == current_user.id,
            UserRelation.kind == "block",
        )
        stmt = stmt.where(
            Thought.user_id.notin_(hidden_users_subq),
            Thought.user_id.notin_(blocked_by_subq),
        )
    if following_only and current_user:
        followed_subq = select(Follow.following_id).where(Follow.follower_id == current_user.id)
        stmt = stmt.where(Thought.is_anonymous == False, Thought.user_id.in_(followed_subq))
    if q and q.strip():
        p = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Thought.original_thought.ilike(p),
                Thought.transformed_output.ilike(p),
                Thought.cross_source.ilike(p),
                and_(
                    Thought.is_anonymous == False,
                    or_(Profile.full_name.ilike(p), Profile.username.ilike(p)),
                ),
            )
        )
    stmt = stmt.order_by(desc(Thought.created_at)).offset(offset).limit(limit)
    items = (await db.execute(stmt)).all()
    cache: dict[uuid.UUID, dict] = {}
    return [await _serialize_thought(db, t, author, current_user, cache) for t, author in items]


@router.get("/thoughts/me")
async def get_my_thoughts(current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    stmt = select(Thought).where(Thought.user_id == current_user.id).order_by(desc(Thought.created_at)).limit(100)
    items = (await db.execute(stmt)).scalars().all()
    cache: dict[uuid.UUID, dict] = {}
    return [await _serialize_thought(db, t, current_user, current_user, cache) for t in items]


@router.get("/thoughts/bounced")
async def get_bounced_thoughts(current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    stmt = (
        select(Thought, Profile)
        .join(Bounce, Bounce.thought_id == Thought.id)
        .join(Profile, Thought.user_id == Profile.id)
        .where(Bounce.user_id == current_user.id, Thought.is_private == False, Thought.is_archived == False)
        .order_by(desc(Bounce.created_at))
        .limit(50)
    )
    items = (await db.execute(stmt)).all()
    cache: dict[uuid.UUID, dict] = {}
    return [await _serialize_thought(db, t, author, current_user, cache) for t, author in items]


@router.post("/thoughts", status_code=201, dependencies=[Depends(user_rate_limit("thoughts_create", 10, 60))])
async def create_thought(payload: ThoughtCreate, current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    vec = calcular_embedding(payload.original_thought)
    t = Thought(
        user_id=current_user.id,
        original_thought=payload.original_thought,
        mood_tag=payload.mood_tag,
        cross_type=payload.cross_type,
        cross_source=payload.cross_source,
        cross_quote=payload.cross_quote,
        transformed_output=payload.transformed_output,
        output_format=payload.output_format,
        image_url=payload.image_url,
        is_zero_rollo=payload.is_zero_rollo,
        is_anonymous=payload.is_anonymous,
        is_private=payload.is_private,
        embedding=vec,
    )
    db.add(t)
    await db.commit()
    await db.refresh(t)
    return {"id": str(t.id), "status": "created"}


@router.patch("/thoughts/{thought_id}", dependencies=[Depends(user_rate_limit("thoughts_edit", 20, 60))])
async def update_thought(thought_id: uuid.UUID, payload: ThoughtUpdate, current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    t = (await db.execute(select(Thought).where(Thought.id == thought_id))).scalar_one_or_none()
    if not t:
        raise HTTPException(status_code=404, detail="Pensamiento no encontrado.")
    if t.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Solo el autor puede modificar este pensamiento.")
    if payload.original_thought is not None and payload.original_thought.strip():
        t.original_thought = payload.original_thought.strip()
        t.embedding = calcular_embedding(t.original_thought)
    if payload.mood_tag is not None:
        t.mood_tag = payload.mood_tag
    if payload.transformed_output is not None:
        t.transformed_output = payload.transformed_output
    if payload.is_private is not None:
        t.is_private = payload.is_private
    if payload.is_archived is not None:
        t.is_archived = payload.is_archived
    if payload.image_url is not None:
        t.image_url = payload.image_url.strip() or None
    await db.commit()
    await db.refresh(t)
    return await _serialize_thought(db, t, current_user, current_user)


@router.delete("/thoughts/{thought_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(user_rate_limit("thoughts_delete", 20, 60))])
async def delete_thought(thought_id: uuid.UUID, current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    t = (await db.execute(select(Thought).where(Thought.id == thought_id))).scalar_one_or_none()
    if not t:
        raise HTTPException(status_code=404, detail="Pensamiento no encontrado.")
    if t.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Solo el autor puede eliminar este pensamiento.")
    await db.delete(t)
    await db.commit()


@router.get("/daily")
async def get_daily(current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    rows = (await db.execute(select(DailyReflection).where(DailyReflection.user_id == current_user.id).order_by(desc(DailyReflection.created_at)))).scalars().all()
    return [
        {"id": str(r.id), "date": r.created_at.strftime("%d %b %Y"), "mood": r.mood, "energyLevel": r.energy_level, "thoughtNote": r.thought_note, "closingReflection": r.closing_reflection}
        for r in rows
    ]


@router.post("/daily", status_code=201, dependencies=[Depends(user_rate_limit("daily_create", 15, 60))])
async def create_daily(payload: DailyReflectionCreate, current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    entry = DailyReflection(
        user_id=current_user.id,
        mood=payload.mood,
        energy_level=payload.energy_level,
        thought_note=payload.thought_note,
        closing_reflection=payload.closing_reflection,
    )
    db.add(entry)
    await db.commit()
    await db.refresh(entry)
    return {"id": str(entry.id), "date": entry.created_at.strftime("%d %b %Y"), "mood": entry.mood, "energyLevel": entry.energy_level, "thoughtNote": entry.thought_note, "closingReflection": entry.closing_reflection}
