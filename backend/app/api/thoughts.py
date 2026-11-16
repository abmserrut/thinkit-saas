from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, desc, func
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.security import get_current_user, get_optional_user
from app.models.models import Thought, Profile, IdeaDataset, DailyReflection, Spark, Bounce, Neuron
from app.schemas.schemas import ThoughtCreate, SynthesizeRequest, DailyReflectionCreate
from app.services.vector_service import calcular_embedding
from app.services.llm_service import synthesize_with_ollama
from app.api.auth import serialize_profile

router = APIRouter(prefix="/api", tags=["Thoughts & AI"])


@router.get("/dataset")
async def list_dataset(db: AsyncSession = Depends(get_db)):
    rows = (await db.execute(select(IdeaDataset))).scalars().all()
    return [
        {"id": str(r.id), "title": r.title, "source": r.source, "concept": r.concept, "category": r.category}
        for r in rows
    ]


@router.get("/thinkers")
async def list_thinkers(db: AsyncSession = Depends(get_db)):
    rows = (await db.execute(select(Profile).order_by(desc(Profile.created_at)).limit(15))).scalars().all()
    return [serialize_profile(r) for r in rows]


@router.post("/thoughts/synthesize")
async def synthesize_thought(payload: SynthesizeRequest, db: AsyncSession = Depends(get_db)):
    cross_source = payload.cross_source
    cross_quote = payload.cross_quote
    if not cross_source or not cross_quote:
        q_vec = calcular_embedding(payload.thought)
        rag_res = await db.execute(
            select(IdeaDataset)
            .where(IdeaDataset.embedding.is_not(None))
            .order_by(IdeaDataset.embedding.cosine_distance(q_vec))
            .limit(1)
        )
        best = rag_res.scalar_one_or_none()
        if best:
            cross_source, cross_quote = best.source, best.concept

    output = await synthesize_with_ollama(payload.thought, cross_source, cross_quote, payload.format)
    return {"synthesized_output": output, "rag_cross_source": cross_source, "rag_cross_quote": cross_quote}


@router.get("/thoughts")
async def get_thoughts(
    zero_rollo: bool = Query(False),
    current_user: Profile | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(Thought, Profile)
        .join(Profile, Thought.user_id == Profile.id)
        .where(Thought.is_private == False, Thought.is_zero_rollo == zero_rollo)
        .order_by(desc(Thought.created_at))
        .limit(50)
    )
    items = (await db.execute(stmt)).all()
    output = []
    for t, author in items:
        sparks_count = (await db.execute(select(func.count()).select_from(Spark).where(Spark.thought_id == t.id))).scalar() or 0
        bounces_count = (await db.execute(select(func.count()).select_from(Bounce).where(Bounce.thought_id == t.id))).scalar() or 0
        neurons_rows = (
            await db.execute(
                select(Neuron, Profile)
                .join(Profile, Neuron.user_id == Profile.id)
                .where(Neuron.thought_id == t.id)
                .order_by(Neuron.created_at)
            )
        ).all()
        has_sparked = False
        has_bounced = False
        if current_user:
            has_sparked = bool(
                (await db.execute(select(Spark).where(Spark.thought_id == t.id, Spark.user_id == current_user.id))).scalar_one_or_none()
            )
            has_bounced = bool(
                (await db.execute(select(Bounce).where(Bounce.thought_id == t.id, Bounce.user_id == current_user.id))).scalar_one_or_none()
            )

        output.append(
            {
                "id": str(t.id),
                "author": {"id": "anon", "name": "Thinker Anónimo", "handle": "@mente_en_paz", "avatar": ""}
                if t.is_anonymous
                else serialize_profile(author),
                "originalThought": t.original_thought,
                "moodTag": t.mood_tag,
                "crossedWith": {"type": t.cross_type, "sourceName": t.cross_source, "thoughtText": t.cross_quote}
                if t.cross_source
                else None,
                "aiSynthesizedOutput": t.transformed_output,
                "outputFormat": t.output_format,
                "imageUrl": t.image_url,
                "isZeroRollo": t.is_zero_rollo,
                "isAnonymous": t.is_anonymous,
                "isPrivate": t.is_private,
                "sparksCount": sparks_count,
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
                        "sparksCount": 0,
                    }
                    for n, na in neurons_rows
                ],
            }
        )
    return output


@router.post("/thoughts", status_code=201)
async def create_thought(
    payload: ThoughtCreate,
    current_user: Profile = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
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


@router.get("/daily")
async def get_daily(current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    rows = (
        await db.execute(
            select(DailyReflection).where(DailyReflection.user_id == current_user.id).order_by(desc(DailyReflection.created_at))
        )
    ).scalars().all()
    return [
        {
            "id": str(r.id),
            "date": r.created_at.strftime("%d %b %Y"),
            "mood": r.mood,
            "energyLevel": r.energy_level,
            "thoughtNote": r.thought_note,
            "closingReflection": r.closing_reflection,
        }
        for r in rows
    ]


@router.post("/daily", status_code=201)
async def create_daily(
    payload: DailyReflectionCreate,
    current_user: Profile = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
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
    return {
        "id": str(entry.id),
        "date": entry.created_at.strftime("%d %b %Y"),
        "mood": entry.mood,
        "energyLevel": entry.energy_level,
        "thoughtNote": entry.thought_note,
        "closingReflection": entry.closing_reflection,
    }