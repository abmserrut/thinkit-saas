import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, or_, and_, asc, desc, func, update
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.security import get_current_user
from app.core.rate_limit import user_rate_limit
from app.models.models import DirectMessage, Profile, Thought
from app.schemas.schemas import MessageCreate
from app.api.auth import serialize_profile
from app.api.safety import is_blocked_between

router = APIRouter(prefix="/api/messages", tags=["Inbox"])


async def _serialize_message(db: AsyncSession, m: DirectMessage) -> dict:
    shared_preview = None
    if m.shared_thought_id:
        row = (
            await db.execute(
                select(Thought, Profile)
                .join(Profile, Thought.user_id == Profile.id)
                .where(Thought.id == m.shared_thought_id)
            )
        ).first()
        if row:
            th, author = row
            if not th.is_archived and not th.is_private:
                shared_preview = {
                    "id": str(th.id),
                    "originalThought": th.original_thought,
                    "aiSynthesizedOutput": th.transformed_output,
                    "imageUrl": th.image_url,
                    "authorName": "Thinker Anónimo" if th.is_anonymous else author.full_name,
                    "authorHandle": "@mente_en_paz" if th.is_anonymous else f"@{author.username.lstrip('@')}",
                }

    return {
        "id": str(m.id),
        "senderId": str(m.sender_id),
        "receiverId": str(m.receiver_id),
        "content": m.content,
        "sharedThought": shared_preview,
        "isRead": m.is_read,
        "createdAt": m.created_at.isoformat(),
    }


@router.get("/threads")
async def list_threads(current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    others = (
        await db.execute(
            select(Profile).where(Profile.id != current_user.id, Profile.is_demo == False).order_by(desc(Profile.created_at)).limit(30)
        )
    ).scalars().all()

    threads = []
    for person in others:
        last_msg = (
            await db.execute(
                select(DirectMessage)
                .where(
                    or_(
                        and_(DirectMessage.sender_id == current_user.id, DirectMessage.receiver_id == person.id),
                        and_(DirectMessage.sender_id == person.id, DirectMessage.receiver_id == current_user.id),
                    )
                )
                .order_by(desc(DirectMessage.created_at))
                .limit(1)
            )
        ).scalar_one_or_none()

        unread = (
            await db.execute(
                select(func.count())
                .select_from(DirectMessage)
                .where(
                    DirectMessage.sender_id == person.id,
                    DirectMessage.receiver_id == current_user.id,
                    DirectMessage.is_read == False,
                )
            )
        ).scalar() or 0

        threads.append(
            {
                "user": serialize_profile(person),
                "lastMessage": (
                    last_msg.content
                    if last_msg and last_msg.content
                    else ("Pensamiento compartido" if last_msg and last_msg.shared_thought_id else "")
                ),
                "lastAt": last_msg.created_at.isoformat() if last_msg else None,
                "unreadCount": unread,
            }
        )

    threads.sort(key=lambda t: t["lastAt"] or "", reverse=True)
    return threads


@router.get("/{other_id}")
async def get_conversation(
    other_id: uuid.UUID,
    current_user: Profile = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await db.execute(
        update(DirectMessage)
        .where(
            DirectMessage.sender_id == other_id,
            DirectMessage.receiver_id == current_user.id,
            DirectMessage.is_read == False,
        )
        .values(is_read=True)
    )
    await db.commit()

    rows = (
        await db.execute(
            select(DirectMessage)
            .where(
                or_(
                    and_(DirectMessage.sender_id == current_user.id, DirectMessage.receiver_id == other_id),
                    and_(DirectMessage.sender_id == other_id, DirectMessage.receiver_id == current_user.id),
                )
            )
            .order_by(asc(DirectMessage.created_at))
            .limit(100)
        )
    ).scalars().all()

    return [await _serialize_message(db, m) for m in rows]


@router.post("", status_code=201, dependencies=[Depends(user_rate_limit("dm_send", 30, 60))])
async def send_message(
    payload: MessageCreate,
    current_user: Profile = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if payload.receiver_id == current_user.id:
        raise HTTPException(status_code=400, detail="No puedes enviarte mensajes a ti mismo.")
    if not payload.content.strip() and not payload.shared_thought_id:
        raise HTTPException(status_code=400, detail="Escribe un mensaje o selecciona un pensamiento para compartir.")

    receiver = (await db.execute(select(Profile).where(Profile.id == payload.receiver_id))).scalar_one_or_none()
    if not receiver:
        raise HTTPException(status_code=404, detail="Destinatario no encontrado.")
    if getattr(receiver, "is_demo", False):
        raise HTTPException(status_code=403, detail="No puedes enviar mensajes a un perfil de ejemplo.")
    if payload.shared_thought_id:
        shared_th = (await db.execute(select(Thought).where(Thought.id == payload.shared_thought_id))).scalar_one_or_none()
        if not shared_th:
            raise HTTPException(status_code=404, detail="Pensamiento compartido no encontrado.")
        if shared_th.is_archived or shared_th.is_private:
            raise HTTPException(status_code=403, detail="No puedes compartir un pensamiento privado o archivado.")

    if await is_blocked_between(db, current_user.id, payload.receiver_id):
        raise HTTPException(status_code=403, detail="No puedes enviar mensajes a este usuario.")

    msg = DirectMessage(
        sender_id=current_user.id,
        receiver_id=payload.receiver_id,
        content=payload.content.strip(),
        shared_thought_id=payload.shared_thought_id,
    )
    db.add(msg)
    await db.commit()
    await db.refresh(msg)
    return await _serialize_message(db, msg)