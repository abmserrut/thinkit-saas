import re
import uuid
from collections import Counter, defaultdict
from typing import Sequence
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy import select, desc, func, text, or_, and_, bindparam
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.security import get_current_user, get_optional_user
from app.core.rate_limit import user_rate_limit
from app.models.models import Thought, Profile, IdeaDataset, DailyReflection, Spark, Bounce, Neuron, Follow, UserRelation, MediaAsset, utcnow
from app.schemas.schemas import ThoughtCreate, ThoughtUpdate, SynthesizeRequest, DailyReflectionCreate
from app.services.vector_service import calcular_embedding_async, seleccionar_idea_lite
from app.services.llm_service import synthesize_with_ollama
from app.services.storage_service import get_storage_adapter
from app.api.auth import serialize_profile, build_profile_with_stats, build_profiles_with_stats_batch

router = APIRouter(prefix="/api", tags=["Thoughts & AI"])

STOPWORDS = {
    "ahora", "alguien", "alguna", "algunas", "alguno", "algunos", "antes", "aquí", "aqui",
    "aunque", "bien", "buena", "bueno", "cada", "como", "cómo", "contra", "cosa", "cosas",
    "creo", "cuando", "cuándo", "cuanto", "cuánto", "decir", "dejar", "desde", "despues",
    "después", "dice", "dices", "dijo", "donde", "dónde", "ellas", "ellos", "entonces",
    "entre", "esta", "está", "estaba", "estamos", "estan", "están", "estar", "estas", "este",
    "esto", "estos", "estoy", "haber", "habia", "había", "hace", "hacen", "hacer", "hacia",
    "haciendo", "hago", "hasta", "hecho", "llega", "llegan", "llegando", "llegar", "llegó",
    "llevar", "luego", "mas", "más", "mejor", "menos", "mente", "mientras", "misma", "mismas",
    "mismo", "mismos", "muchas", "mucho", "muchos", "nuestra", "nuestras", "nuestro",
    "nuestros", "nunca", "nosotros", "nosotras", "otras", "otros", "para", "parece", "pasando",
    "pasar", "pero", "pocas", "poco", "pocos", "podemos", "podia", "podía", "poner", "porque",
    "porqué", "puede", "pueden", "puedes", "puedo", "queda", "quedar", "quien", "quién",
    "quienes", "quiénes", "quiere", "quieren", "quieres", "quiero", "sabe", "saber", "sabes",
    "segun", "según", "seguir", "seria", "sería", "siempre", "siendo", "siento", "sigue",
    "sobre", "solo", "tambien", "también", "tanta", "tanto", "tenemos", "tener", "tengo",
    "tenia", "tenía", "tiene", "tienen", "tienes", "toda", "todas", "todavia", "todavía",
    "todo", "todos", "usted", "ustedes", "veces", "vida", "volver", "nada", "algo", "muy",
    "about", "actually", "after", "again", "always", "anything", "because", "before", "being",
    "between", "cannot", "coming", "could", "doing", "during", "every", "everyone",
    "everything", "feel", "first", "from", "getting", "going", "gonna", "have", "having",
    "into", "just", "like", "little", "making", "maybe", "might", "more", "myself", "never",
    "nothing", "other", "people", "probably", "really", "right", "should", "since", "some",
    "someone", "something", "still", "stuff", "taking", "thank", "thanks", "that", "their",
    "them", "there", "these", "they", "thing", "things", "think", "thinking", "this", "those",
    "though", "thought", "through", "today", "under", "until", "using", "want", "wanted",
    "wants", "what", "when", "where", "which", "while", "with", "without", "would", "your",
    "youre", "yours", "yourself",
}


_ANON_AUTHOR_PAYLOAD = {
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


async def _serialize_thoughts_batch(
    db: AsyncSession,
    items: Sequence[tuple[Thought, Profile]],
    current_user: Profile | None,
) -> list[dict]:
    if not items:
        return []
    viewer_id = current_user.id if current_user else None
    thought_ids = [t.id for t, _ in items]
    public_authors = [author for t, author in items if not t.is_anonymous]
    author_map = await build_profiles_with_stats_batch(public_authors, db, viewer_id, include_email=False)

    sparks_counts = {
        tid: int(cnt)
        for tid, cnt in (
            await db.execute(
                select(Spark.thought_id, func.count())
                .where(Spark.thought_id.in_(thought_ids))
                .group_by(Spark.thought_id)
            )
        ).all()
    }
    bounces_counts = {
        tid: int(cnt)
        for tid, cnt in (
            await db.execute(
                select(Bounce.thought_id, func.count())
                .where(Bounce.thought_id.in_(thought_ids))
                .group_by(Bounce.thought_id)
            )
        ).all()
    }

    ranked_sparks = (
        select(
            Spark.thought_id.label("thought_id"),
            Spark.user_id.label("user_id"),
            func.row_number()
            .over(partition_by=Spark.thought_id, order_by=[desc(Spark.created_at), desc(Spark.user_id)])
            .label("rn"),
        )
        .where(Spark.thought_id.in_(thought_ids))
        .subquery()
    )
    sparkers_by_thought: dict[uuid.UUID, list[dict]] = defaultdict(list)
    for tid, sp in (
        await db.execute(
            select(ranked_sparks.c.thought_id, Profile)
            .join(Profile, Profile.id == ranked_sparks.c.user_id)
            .where(ranked_sparks.c.rn <= 25)
            .order_by(ranked_sparks.c.thought_id, ranked_sparks.c.rn)
        )
    ).all():
        sparkers_by_thought[tid].append(serialize_profile(sp))

    neurons_rows = (
        await db.execute(
            select(Neuron, Profile)
            .join(Profile, Neuron.user_id == Profile.id)
            .where(Neuron.thought_id.in_(thought_ids))
            .order_by(Neuron.created_at)
        )
    ).all()

    neuron_stats: dict[str, tuple[int, bool]] = {}
    if neurons_rows:
        neuron_ids = [n.id for n, _ in neurons_rows]
        uid_str = str(current_user.id) if current_user else None
        ns_stmt = text(
            "SELECT ns.neuron_id::text, COUNT(ns.id) AS cnt, "
            "COALESCE(BOOL_OR(ns.user_id = CAST(:uid AS uuid)), false) AS sparked "
            "FROM public.neuron_sparks ns "
            "WHERE ns.neuron_id IN :nids "
            "GROUP BY ns.neuron_id"
        ).bindparams(bindparam("nids", expanding=True))
        for row in (await db.execute(ns_stmt, {"nids": neuron_ids, "uid": uid_str})).all():
            neuron_stats[row[0]] = (int(row[1]), bool(row[2]))

    neurons_by_thought: dict[uuid.UUID, list[dict]] = defaultdict(list)
    for n, na in neurons_rows:
        cnt, sparked = neuron_stats.get(str(n.id), (0, False))
        neurons_by_thought[n.thought_id].append(
            {
                "id": str(n.id),
                "author": serialize_profile(na),
                "text": n.content,
                "createdAt": n.created_at.isoformat(),
                "sparksCount": cnt,
                "hasSparked": sparked,
                "isMine": bool(current_user and n.user_id == current_user.id),
            }
        )

    viewer_sparked: set[uuid.UUID] = set()
    viewer_bounced: set[uuid.UUID] = set()
    if current_user:
        viewer_sparked = set(
            (
                await db.execute(
                    select(Spark.thought_id).where(Spark.user_id == current_user.id, Spark.thought_id.in_(thought_ids))
                )
            ).scalars().all()
        )
        viewer_bounced = set(
            (
                await db.execute(
                    select(Bounce.thought_id).where(Bounce.user_id == current_user.id, Bounce.thought_id.in_(thought_ids))
                )
            ).scalars().all()
        )

    output: list[dict] = []
    for t, author in items:
        author_payload = dict(_ANON_AUTHOR_PAYLOAD) if t.is_anonymous else author_map[author.id]
        sparks_count = sparks_counts.get(t.id, 0)
        bounces_count = bounces_counts.get(t.id, 0)
        if not t.is_anonymous and getattr(author, "is_demo", False):
            sparks_count += int(getattr(t, "demo_sparks_count", 0) or 0)
            bounces_count += int(getattr(t, "demo_bounces_count", 0) or 0)
        output.append(
            {
                "id": str(t.id),
                "author": author_payload,
                "isMine": bool(current_user and t.user_id == current_user.id),
                "originalThought": t.original_thought,
                "moodTag": t.mood_tag,
                "crossedWith": {"type": t.cross_type, "sourceName": t.cross_source, "thoughtText": t.cross_quote} if t.cross_source else None,
                "aiSynthesizedOutput": t.transformed_output,
                "outputFormat": t.output_format,
                "imageUrl": t.image_url,
                "videoUrl": t.video_url,
                "videoPosterUrl": t.video_poster_url,
                "videoDurationSec": t.video_duration_sec,
                "isZeroRollo": t.is_zero_rollo,
                "isAnonymous": t.is_anonymous,
                "isPrivate": t.is_private,
                "isArchived": t.is_archived,
                "sparksCount": sparks_count,
                "sparkers": sparkers_by_thought.get(t.id, []),
                "bouncesCount": bounces_count,
                "hasSparked": t.id in viewer_sparked,
                "hasBounced": t.id in viewer_bounced,
                "createdAt": t.created_at.isoformat(),
                "comments": neurons_by_thought.get(t.id, []),
            }
        )
    return output


async def _serialize_thought(
    db: AsyncSession,
    t: Thought,
    author: Profile,
    current_user: Profile | None,
    author_cache: dict[uuid.UUID, dict] | None = None,
) -> dict:
    return (await _serialize_thoughts_batch(db, [(t, author)], current_user))[0]


async def _delete_remote_media_assets(assets: Sequence[MediaAsset]) -> None:
    """Best-effort remote cleanup; never blocks the user-facing request."""
    if not assets:
        return
    adapter = get_storage_adapter()
    keys_by_bucket: dict[str, list[str]] = defaultdict(list)
    for asset in assets:
        for key in (asset.object_key, asset.poster_key):
            if key:
                keys_by_bucket[asset.bucket].append(key)
    for bucket, keys in keys_by_bucket.items():
        await adapter.delete_objects(bucket, keys)


@router.get("/dataset")
async def list_dataset(db: AsyncSession = Depends(get_db)):
    rows = (await db.execute(select(IdeaDataset))).scalars().all()
    return [{"id": str(r.id), "title": r.title, "source": r.source, "concept": r.concept, "category": r.category} for r in rows]


@router.get("/thinkers")
async def list_thinkers(
    q: str | None = Query(None),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    demo_only: bool = Query(False),
    current_user: Profile | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Profile).where(Profile.is_demo == demo_only)
    if q and q.strip():
        p = f"%{q.strip()}%"
        stmt = stmt.where(or_(Profile.full_name.ilike(p), Profile.username.ilike(p), Profile.bio.ilike(p), Profile.role_tag.ilike(p)))
    stmt = stmt.order_by(desc(Profile.created_at)).offset(offset).limit(limit)
    rows = (await db.execute(stmt)).scalars().all()
    viewer_id = current_user.id if current_user else None
    stats = await build_profiles_with_stats_batch(rows, db, viewer_id)
    return [stats[r.id] for r in rows]


@router.get("/users/by-handle/{handle}")
async def get_user_by_handle(
    handle: str,
    current_user: Profile | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    clean = handle.strip().lstrip("@").lower()
    if not clean or len(clean) > 60:
        raise HTTPException(status_code=404, detail="Thinker no encontrado.")
    rows = (
        await db.execute(
            select(Profile)
            .where(func.lower(Profile.username).in_([clean, f"@{clean}"]))
            .limit(1)
        )
    ).scalars().all()
    target = rows[0] if rows else None
    if not target:
        raise HTTPException(status_code=404, detail="Thinker no encontrado.")
    viewer_id = current_user.id if current_user else None
    return await build_profile_with_stats(target, db, viewer_id, include_email=(viewer_id == target.id))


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
    stats = await build_profiles_with_stats_batch([*followers_rows, *following_rows], db, viewer_id)
    return {
        "followers": [stats[p.id] for p in followers_rows],
        "following": [stats[p.id] for p in following_rows],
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
    return await _serialize_thoughts_batch(db, items, current_user)


@router.get("/trends")
async def get_trends(db: AsyncSession = Depends(get_db)):
    rows = (
        await db.execute(
            select(Thought.original_thought, Thought.mood_tag)
            .join(Profile, Thought.user_id == Profile.id)
            .where(Thought.is_private == False, Thought.is_archived == False, Profile.is_demo == False)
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
            "count": count,
            "subtitle": f"{count} {'pensamiento reciente' if count == 1 else 'pensamientos recientes'}",
        })
    if not trends:
        trends = [{
            "tag": "#PrimerasChispas",
            "query": "",
            "count": 0,
            "isFallback": True,
            "subtitle": "Comparte la primera idea del día",
        }]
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
        q_vec = await calcular_embedding_async(payload.thought)
        if q_vec is not None:
            rag_res = await db.execute(select(IdeaDataset).where(IdeaDataset.embedding.is_not(None)).order_by(IdeaDataset.embedding.cosine_distance(q_vec)).limit(1))
            best = rag_res.scalar_one_or_none()
        else:
            all_ideas = (await db.execute(select(IdeaDataset))).scalars().all()
            best = seleccionar_idea_lite(payload.thought, all_ideas)
        if best:
            cross_source, cross_quote = best.source, best.concept

    output = await synthesize_with_ollama(payload.thought, cross_source, cross_quote, payload.format, lang=payload.lang)
    return {"synthesized_output": output, "rag_cross_source": cross_source, "rag_cross_quote": cross_quote}


@router.api_route("/thoughts", methods=["GET", "HEAD"])
async def get_thoughts(
    zero_rollo: bool = Query(False),
    following_only: bool = Query(False),
    demo_only: bool = Query(False),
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
        .where(
            Thought.is_private == False,
            Thought.is_archived == False,
            Thought.is_zero_rollo == zero_rollo,
            Profile.is_demo == demo_only,
        )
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
    return await _serialize_thoughts_batch(db, items, current_user)


@router.get("/thoughts/me")
async def get_my_thoughts(current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    stmt = select(Thought).where(Thought.user_id == current_user.id).order_by(desc(Thought.created_at)).limit(100)
    items = (await db.execute(stmt)).scalars().all()
    return await _serialize_thoughts_batch(db, [(t, current_user) for t in items], current_user)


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
    return await _serialize_thoughts_batch(db, items, current_user)


@router.get("/thoughts/{thought_id}")
async def get_thought_by_id(
    thought_id: uuid.UUID,
    current_user: Profile | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(Thought, Profile)
        .join(Profile, Thought.user_id == Profile.id)
        .where(Thought.id == thought_id, Thought.is_archived == False)
    )
    if current_user:
        hidden_users_subq = select(UserRelation.target_id).where(UserRelation.actor_id == current_user.id)
        blocked_by_subq = select(UserRelation.actor_id).where(
            UserRelation.target_id == current_user.id,
            UserRelation.kind == "block",
        )
        stmt = stmt.where(
            or_(Thought.is_private == False, Thought.user_id == current_user.id),
            Thought.user_id.notin_(hidden_users_subq),
            Thought.user_id.notin_(blocked_by_subq),
        )
    else:
        stmt = stmt.where(Thought.is_private == False)
    items = (await db.execute(stmt.limit(1))).all()
    if not items:
        raise HTTPException(status_code=404, detail="Pensamiento no encontrado.")
    return (await _serialize_thoughts_batch(db, items, current_user))[0]


@router.post("/thoughts", status_code=201, dependencies=[Depends(user_rate_limit("thoughts_create", 10, 60))])
async def create_thought(payload: ThoughtCreate, current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    video_asset: MediaAsset | None = None
    if payload.video_asset_id is not None:
        if payload.is_private:
            raise HTTPException(status_code=400, detail="Los pensamientos con video deben ser públicos.")
        if payload.image_url and payload.image_url.strip():
            raise HTTPException(status_code=400, detail="Un pensamiento no puede incluir imagen y video a la vez.")
        video_asset = (
            await db.execute(
                select(MediaAsset).where(
                    MediaAsset.id == payload.video_asset_id,
                    MediaAsset.user_id == current_user.id,
                    MediaAsset.status == "ready",
                    MediaAsset.thought_id.is_(None),
                )
            )
        ).scalar_one_or_none()
        if not video_asset:
            raise HTTPException(status_code=400, detail="El video no está listo o no te pertenece.")

    vec = await calcular_embedding_async(payload.original_thought)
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
        video_url=video_asset.public_url if video_asset else None,
        video_poster_url=video_asset.poster_url if video_asset else None,
        video_duration_sec=video_asset.duration_sec if video_asset else None,
        is_zero_rollo=payload.is_zero_rollo,
        is_anonymous=payload.is_anonymous,
        is_private=payload.is_private,
        embedding=vec,
    )
    db.add(t)
    if video_asset is not None:
        await db.flush()
        video_asset.thought_id = t.id
        video_asset.status = "attached"
        video_asset.updated_at = utcnow()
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

    linked_video_assets: list[MediaAsset] = []
    if payload.remove_video and t.video_url:
        linked_video_assets = list(
            (await db.execute(select(MediaAsset).where(MediaAsset.thought_id == t.id))).scalars().all()
        )
        now = utcnow()
        for asset in linked_video_assets:
            asset.status = "deleted"
            asset.updated_at = now
        t.video_url = None
        t.video_poster_url = None
        t.video_duration_sec = None

    if payload.is_private is True and t.video_url:
        raise HTTPException(status_code=400, detail="Quita el video antes de hacer privado este pensamiento.")
    if payload.image_url is not None and payload.image_url.strip() and t.video_url:
        raise HTTPException(status_code=400, detail="Quita el video antes de adjuntar una imagen.")

    if payload.original_thought is not None and payload.original_thought.strip():
        t.original_thought = payload.original_thought.strip()
        t.embedding = await calcular_embedding_async(t.original_thought)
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
    await _delete_remote_media_assets(linked_video_assets)
    return await _serialize_thought(db, t, current_user, current_user)


@router.delete("/thoughts/{thought_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(user_rate_limit("thoughts_delete", 20, 60))])
async def delete_thought(thought_id: uuid.UUID, current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    t = (await db.execute(select(Thought).where(Thought.id == thought_id))).scalar_one_or_none()
    if not t:
        raise HTTPException(status_code=404, detail="Pensamiento no encontrado.")
    if t.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Solo el autor puede eliminar este pensamiento.")
    linked_video_assets: list[MediaAsset] = []
    if t.video_url:
        linked_video_assets = list(
            (await db.execute(select(MediaAsset).where(MediaAsset.thought_id == t.id))).scalars().all()
        )
        now = utcnow()
        for asset in linked_video_assets:
            asset.status = "deleted"
            asset.updated_at = now
    await db.delete(t)
    await db.commit()
    await _delete_remote_media_assets(linked_video_assets)


@router.get("/daily")
async def get_daily(current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    rows = (await db.execute(select(DailyReflection).where(DailyReflection.user_id == current_user.id).order_by(desc(DailyReflection.created_at)))).scalars().all()
    return [
        {"id": str(r.id), "date": r.created_at.isoformat(), "mood": r.mood, "energyLevel": r.energy_level, "thoughtNote": r.thought_note, "closingReflection": r.closing_reflection}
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
    return {"id": str(entry.id), "date": entry.created_at.isoformat(), "mood": entry.mood, "energyLevel": entry.energy_level, "thoughtNote": entry.thought_note, "closingReflection": entry.closing_reflection}
