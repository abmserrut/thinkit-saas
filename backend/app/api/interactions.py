import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import Profile, Spark, Bounce, Neuron, Follow
from app.schemas.schemas import NeuronCreate
from app.api.auth import serialize_profile

router = APIRouter(prefix="/api", tags=["Interactions"])


@router.post("/thoughts/{thought_id}/spark")
async def toggle_spark(
    thought_id: uuid.UUID,
    current_user: Profile = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    existing = (
        await db.execute(select(Spark).where(Spark.thought_id == thought_id, Spark.user_id == current_user.id))
    ).scalar_one_or_none()
    if existing:
        await db.delete(existing)
        await db.commit()
        return {"sparked": False}
    db.add(Spark(thought_id=thought_id, user_id=current_user.id))
    await db.commit()
    return {"sparked": True}


@router.post("/thoughts/{thought_id}/bounce")
async def toggle_bounce(
    thought_id: uuid.UUID,
    current_user: Profile = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    existing = (
        await db.execute(select(Bounce).where(Bounce.thought_id == thought_id, Bounce.user_id == current_user.id))
    ).scalar_one_or_none()
    if existing:
        await db.delete(existing)
        await db.commit()
        return {"bounced": False}
    db.add(Bounce(thought_id=thought_id, user_id=current_user.id))
    await db.commit()
    return {"bounced": True}


@router.post("/thoughts/{thought_id}/neurons", status_code=201)
async def add_neuron(
    thought_id: uuid.UUID,
    payload: NeuronCreate,
    current_user: Profile = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    neuron = Neuron(thought_id=thought_id, user_id=current_user.id, content=payload.content.strip())
    db.add(neuron)
    await db.commit()
    await db.refresh(neuron)
    return {
        "id": str(neuron.id),
        "author": serialize_profile(current_user),
        "text": neuron.content,
        "createdAt": neuron.created_at.isoformat(),
        "sparksCount": 0,
    }


@router.post("/users/{target_id}/follow")
async def toggle_follow(
    target_id: uuid.UUID,
    current_user: Profile = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if target_id == current_user.id:
        raise HTTPException(status_code=400, detail="No puedes seguirte a ti mismo.")
    existing = (
        await db.execute(
            select(Follow).where(Follow.follower_id == current_user.id, Follow.following_id == target_id)
        )
    ).scalar_one_or_none()
    if existing:
        await db.delete(existing)
        await db.commit()
        return {"following": False}
    db.add(Follow(follower_id=current_user.id, following_id=target_id))
    await db.commit()
    return {"following": True}