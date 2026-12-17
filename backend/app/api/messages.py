from datetime import datetime
from typing import Sequence
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, or_, and_, desc, func, update, case
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.security import get_current_user
from app.core.rate_limit import user_rate_limit
from app.models.models import DirectMessage, Profile, Thought, UserRelation
from app.schemas.schemas import MessageCreate
from app.api.auth import serialize_profile
from app.api.safety import is_blocked_between

router = APIRouter(prefix="/api/messages", tags=["Inbox"])


async def _serialize_messages_batch(db: AsyncSession, rows: Sequence[DirectMessage]) -> list[dict]:
    if not rows:
        return []
    shared_ids = list({m.shared_thought_id for m in rows if m.shared_thought_id})
    shared_map: dict[uuid.UUID, dict] = {}
    if shared_ids:
        shared_rows = (
            await db.execute(
                select(Thought, Profile)
                .join(Profile, Thought.user_id == Profile.id)
                .where(Thought.id.in_(shared_ids))
            )
        ).all()
        for th, author in shared_rows:
            if not th.is_archived and not th.is_private:
                shared_map[th.id] = {
                    "id": str(th.id),
                    "originalThought": th.original_thought,
                    "aiSynthesizedOutput": th.transformed_output,
                    "imageUrl": th.image_url,
                    "videoUrl": th.video_url,
                    "videoPosterUrl": th.video_poster_url,
                    "authorName": "Thinker Anónimo" if th.is_anonymous else author.full_name,
                    "authorHandle": "@mente_en_paz" if th.is_anonymous else f"@{author.username.lstrip('@')}",
                    "isAnonymous": bool(th.is_anonymous),
                }

    return [
        {
            "id": str(m.id),
            "senderId": str(m.sender_id),
            "receiverId": str(m.receiver_id),
            "content": m.content,
            "sharedThought": shared_map.get(m.shared_thought_id) if m.shared_thought_id else None,
            "isRead": m.is_read,
            "createdAt": m.created_at.isoformat(),
        }
        for m in rows
    ]


async def _serialize_message(db: AsyncSession, m: DirectMessage) -> dict:
    return (await _serialize_messages_batch(db, [m]))[0]


@router.get("/threads")
async def list_threads(current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    uid = current_user.id
    peer_expr = case(
        (DirectMessage.sender_id == uid, DirectMessage.receiver_id),
        else_=DirectMessage.sender_id,
    )
    summary_rows = (
        await db.execute(
            select(
                peer_expr.label("peer_id"),
                func.max(DirectMessage.created_at).label("last_at"),
                func.sum(
                    case(
                        (and_(DirectMessage.receiver_id == uid, DirectMessage.is_read == False), 1),
                        else_=0,
                    )
                ).label("unread_cnt"),
            )
            .where(or_(DirectMessage.sender_id == uid, DirectMessage.receiver_id == uid))
            .group_by(peer_expr)
            .order_by(desc(func.max(DirectMessage.created_at)))
            .limit(100)
        )
    ).all()

    peer_ids = [row.peer_id for row in summary_rows if row.peer_id != uid]
    unread_by_peer = {row.peer_id: int(row.unread_cnt or 0) for row in summary_rows}
    last_msg_by_peer: dict[uuid.UUID, DirectMessage] = {}

    if peer_ids:
        ranked = (
            select(
                DirectMessage.id.label("msg_id"),
                peer_expr.label("peer_id"),
                func.row_number()
                .over(partition_by=peer_expr, order_by=[desc(DirectMessage.created_at), desc(DirectMessage.id)])
                .label("rn"),
            )
            .where(or_(DirectMessage.sender_id == uid, DirectMessage.receiver_id == uid))
            .subquery()
        )
        last_rows = (
            await db.execute(
                select(ranked.c.peer_id, DirectMessage)
                .join(DirectMessage, DirectMessage.id == ranked.c.msg_id)
                .where(ranked.c.rn == 1, ranked.c.peer_id.in_(peer_ids))
            )
        ).all()
        last_msg_by_peer = {pid: msg for pid, msg in last_rows}

    blocked_out = select(UserRelation.target_id).where(UserRelation.actor_id == uid, UserRelation.kind == "block")
    blocked_in = select(UserRelation.actor_id).where(UserRelation.target_id == uid, UserRelation.kind == "block")

    active_profiles: dict[uuid.UUID, Profile] = {}
    if peer_ids:
        for prof in (
            await db.execute(
                select(Profile).where(
                    Profile.id.in_(peer_ids),
                    Profile.is_demo == False,
                    Profile.id.notin_(blocked_out),
                    Profile.id.notin_(blocked_in),
                )
            )
        ).scalars().all():
            active_profiles[prof.id] = prof

    threads: list[dict] = []
    for pid in peer_ids:
        person = active_profiles.get(pid)
        if not person:
            continue
        last_msg = last_msg_by_peer.get(pid)
        threads.append(
            {
                "user": serialize_profile(person),
                "lastMessage": (
                    last_msg.content
                    if last_msg and last_msg.content
                    else ("Pensamiento compartido" if last_msg and last_msg.shared_thought_id else "")
                ),
                "lastAt": last_msg.created_at.isoformat() if last_msg else None,
                "unreadCount": unread_by_peer.get(pid, 0),
            }
        )

    # Fill up to 30 with recent discoverable thinkers so new users can start a chat.
    remaining = max(0, 30 - len(threads))
    if remaining > 0:
        exclude_ids = [uid, *peer_ids]
        extras = (
            await db.execute(
                select(Profile)
                .where(
                    Profile.id.notin_(exclude_ids),
                    Profile.is_demo == False,
                    Profile.id.notin_(blocked_out),
                    Profile.id.notin_(blocked_in),
                )
                .order_by(desc(Profile.created_at))
                .limit(remaining)
            )
        ).scalars().all()
        for person in extras:
            threads.append(
                {
                    "user": serialize_profile(person),
                    "lastMessage": "",
                    "lastAt": None,
                    "unreadCount": 0,
                }
            )

    threads.sort(key=lambda t: t["lastAt"] or "", reverse=True)
    return threads


@router.get("/{other_id}")
async def get_conversation(
    other_id: uuid.UUID,
    limit: int = Query(50, ge=1, le=100),
    before: datetime | None = Query(None),
    current_user: Profile = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if before is None:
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

    stmt = select(DirectMessage).where(
        or_(
            and_(DirectMessage.sender_id == current_user.id, DirectMessage.receiver_id == other_id),
            and_(DirectMessage.sender_id == other_id, DirectMessage.receiver_id == current_user.id),
        )
    )
    if before is not None:
        stmt = stmt.where(DirectMessage.created_at < before)

    rows = list(
        (
            await db.execute(
                stmt.order_by(desc(DirectMessage.created_at), desc(DirectMessage.id)).limit(limit)
            )
        ).scalars().all()
    )
    rows.reverse()
    return await _serialize_messages_batch(db, rows)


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
