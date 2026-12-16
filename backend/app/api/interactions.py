import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, text, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.security import get_current_user
from app.core.rate_limit import user_rate_limit
from app.models.models import Profile, Thought, Spark, Bounce, Neuron, Follow
from app.schemas.schemas import NeuronCreate, NeuronUpdate
from app.api.auth import serialize_profile
from app.api.safety import is_blocked_between

router = APIRouter(prefix="/api", tags=["Interactions"])


async def _ensure_accessible_thought(thought_id: uuid.UUID, current_user: Profile, db: AsyncSession) -> Thought:
    thought = (await db.execute(select(Thought).where(Thought.id == thought_id))).scalar_one_or_none()
    if not thought:
        raise HTTPException(status_code=404, detail="Pensamiento no encontrado.")
    if thought.is_archived or (thought.is_private and thought.user_id != current_user.id):
        raise HTTPException(status_code=403, detail="No tienes permiso para interactuar con este pensamiento.")
    if thought.user_id != current_user.id and await is_blocked_between(db, current_user.id, thought.user_id):
        raise HTTPException(status_code=403, detail="No tienes permiso para interactuar con este pensamiento.")
    return thought


@router.post("/thoughts/{thought_id}/spark", dependencies=[Depends(user_rate_limit("interact_toggle", 60, 60))])
async def toggle_spark(thought_id: uuid.UUID, current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    await _ensure_accessible_thought(thought_id, current_user, db)
    existing = (await db.execute(select(Spark).where(Spark.thought_id == thought_id, Spark.user_id == current_user.id))).scalar_one_or_none()
    if existing:
        await db.delete(existing)
        await db.commit()
        return {"sparked": False}
    db.add(Spark(thought_id=thought_id, user_id=current_user.id))
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
    return {"sparked": True}


@router.post("/thoughts/{thought_id}/bounce", dependencies=[Depends(user_rate_limit("interact_toggle", 60, 60))])
async def toggle_bounce(thought_id: uuid.UUID, current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    await _ensure_accessible_thought(thought_id, current_user, db)
    existing = (await db.execute(select(Bounce).where(Bounce.thought_id == thought_id, Bounce.user_id == current_user.id))).scalar_one_or_none()
    if existing:
        await db.delete(existing)
        await db.commit()
        return {"bounced": False}
    db.add(Bounce(thought_id=thought_id, user_id=current_user.id))
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
    return {"bounced": True}


@router.post("/thoughts/{thought_id}/neurons", status_code=201, dependencies=[Depends(user_rate_limit("neuron_write", 20, 60))])
async def add_neuron(thought_id: uuid.UUID, payload: NeuronCreate, current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    await _ensure_accessible_thought(thought_id, current_user, db)
    neuron = Neuron(thought_id=thought_id, user_id=current_user.id, content=payload.content.strip())
    db.add(neuron)
    await db.commit()
    await db.refresh(neuron)
    return {"id": str(neuron.id), "author": serialize_profile(current_user), "text": neuron.content, "createdAt": neuron.created_at.isoformat(), "sparksCount": 0, "hasSparked": False, "isMine": True}


@router.patch("/neurons/{neuron_id}", dependencies=[Depends(user_rate_limit("neuron_write", 20, 60))])
async def update_neuron(neuron_id: uuid.UUID, payload: NeuronUpdate, current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    neuron = (await db.execute(select(Neuron).where(Neuron.id == neuron_id))).scalar_one_or_none()
    if not neuron:
        raise HTTPException(status_code=404, detail="Neurona no encontrada.")
    if neuron.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Solo puedes editar tus propias neuronas.")
    neuron.content = payload.content.strip()
    await db.commit()
    await db.refresh(neuron)
    return {"id": str(neuron.id), "text": neuron.content}


@router.delete("/neurons/{neuron_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(user_rate_limit("neuron_write", 20, 60))])
async def delete_neuron(neuron_id: uuid.UUID, current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    neuron = (await db.execute(select(Neuron).where(Neuron.id == neuron_id))).scalar_one_or_none()
    if not neuron:
        raise HTTPException(status_code=404, detail="Neurona no encontrada.")
    thought = (await db.execute(select(Thought).where(Thought.id == neuron.thought_id))).scalar_one_or_none()
    if neuron.user_id != current_user.id and (not thought or thought.user_id != current_user.id):
        raise HTTPException(status_code=403, detail="No tienes permiso para eliminar esta neurona.")
    await db.delete(neuron)
    await db.commit()


@router.post("/neurons/{neuron_id}/spark", dependencies=[Depends(user_rate_limit("interact_toggle", 60, 60))])
async def toggle_neuron_spark(neuron_id: uuid.UUID, current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    neuron = (await db.execute(select(Neuron).where(Neuron.id == neuron_id))).scalar_one_or_none()
    if not neuron:
        raise HTTPException(status_code=404, detail="Neurona no encontrada.")
    await _ensure_accessible_thought(neuron.thought_id, current_user, db)

    existing = (await db.execute(text("SELECT id FROM public.neuron_sparks WHERE neuron_id = CAST(:nid AS uuid) AND user_id = CAST(:uid AS uuid)"), {"nid": str(neuron_id), "uid": str(current_user.id)})).first()
    if existing:
        await db.execute(text("DELETE FROM public.neuron_sparks WHERE neuron_id = CAST(:nid AS uuid) AND user_id = CAST(:uid AS uuid)"), {"nid": str(neuron_id), "uid": str(current_user.id)})
        await db.commit()
        sparked = False
    else:
        try:
            await db.execute(text("INSERT INTO public.neuron_sparks (neuron_id, user_id) VALUES (CAST(:nid AS uuid), CAST(:uid AS uuid))"), {"nid": str(neuron_id), "uid": str(current_user.id)})
            await db.commit()
        except IntegrityError:
            await db.rollback()
        sparked = True
    count_res = (await db.execute(text("SELECT COUNT(*) FROM public.neuron_sparks WHERE neuron_id = CAST(:nid AS uuid)"), {"nid": str(neuron_id)})).scalar() or 0
    return {"sparked": sparked, "sparksCount": int(count_res)}


@router.post("/users/{target_id}/follow", dependencies=[Depends(user_rate_limit("follow_toggle", 30, 60))])
async def toggle_follow(target_id: uuid.UUID, current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    if target_id == current_user.id:
        raise HTTPException(status_code=400, detail="No puedes seguirte a ti mismo.")
    target = (await db.execute(select(Profile).where(Profile.id == target_id))).scalar_one_or_none()
    if not target:
        raise HTTPException(status_code=404, detail="Thinker no encontrado.")
    existing = (await db.execute(select(Follow).where(Follow.follower_id == current_user.id, Follow.following_id == target_id))).scalar_one_or_none()
    if existing:
        await db.delete(existing)
        await db.commit()
        following = False
    else:
        if await is_blocked_between(db, current_user.id, target_id):
            raise HTTPException(status_code=403, detail="No puedes seguir a este usuario.")
        db.add(Follow(follower_id=current_user.id, following_id=target_id))
        try:
            await db.commit()
        except IntegrityError:
            await db.rollback()
        following = True
    followers_count = (await db.execute(select(func.count()).select_from(Follow).where(Follow.following_id == target_id))).scalar() or 0
    if getattr(target, "is_demo", False):
        followers_count += int(getattr(target, "demo_followers_count", 0) or 0)
    return {"following": following, "followersCount": int(followers_count)}
