import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import and_, delete, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth import serialize_profile
from app.core.database import get_db
from app.core.rate_limit import rate_limit, user_rate_limit
from app.core.security import get_current_user, get_optional_user
from app.models.models import ContentReport, FeedbackMessage, Follow, Neuron, Profile, Thought, UserRelation
from app.schemas.schemas import FeedbackCreate, ReportCreate

router = APIRouter(prefix="/api", tags=["Safety & Feedback"])


async def is_blocked_between(db: AsyncSession, user_a: uuid.UUID, user_b: uuid.UUID) -> bool:
    stmt = (
        select(UserRelation.id)
        .where(
            UserRelation.kind == "block",
            or_(
                and_(UserRelation.actor_id == user_a, UserRelation.target_id == user_b),
                and_(UserRelation.actor_id == user_b, UserRelation.target_id == user_a),
            ),
        )
        .limit(1)
    )
    return (await db.execute(stmt)).scalar_one_or_none() is not None


async def _set_relation(
    target_id: uuid.UUID,
    kind: str,
    current_user: Profile,
    db: AsyncSession,
) -> dict:
    if target_id == current_user.id:
        raise HTTPException(status_code=400, detail="No puedes aplicar esta acción sobre tu propia cuenta.")
    target = (await db.execute(select(Profile).where(Profile.id == target_id))).scalar_one_or_none()
    if not target:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")

    db.add(UserRelation(id=uuid.uuid4(), actor_id=current_user.id, target_id=target_id, kind=kind))
    try:
        if kind == "block":
            await db.execute(
                delete(Follow).where(
                    or_(
                        and_(Follow.follower_id == current_user.id, Follow.following_id == target_id),
                        and_(Follow.follower_id == target_id, Follow.following_id == current_user.id),
                    )
                )
            )
        await db.commit()
    except IntegrityError:
        await db.rollback()
    return {f"{kind}ed" if kind == "block" else "muted": True, "targetId": str(target_id)}


async def _remove_relation(
    target_id: uuid.UUID,
    kind: str,
    current_user: Profile,
    db: AsyncSession,
) -> dict:
    await db.execute(
        delete(UserRelation).where(
            UserRelation.actor_id == current_user.id,
            UserRelation.target_id == target_id,
            UserRelation.kind == kind,
        )
    )
    await db.commit()
    return {f"{kind}ed" if kind == "block" else "muted": False, "targetId": str(target_id)}


@router.get("/safety/relations")
async def list_safety_relations(
    current_user: Profile = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = (
        await db.execute(
            select(UserRelation.kind, Profile)
            .join(Profile, UserRelation.target_id == Profile.id)
            .where(UserRelation.actor_id == current_user.id)
        )
    ).all()
    blocked = [serialize_profile(p) for kind, p in rows if kind == "block"]
    muted = [serialize_profile(p) for kind, p in rows if kind == "mute"]
    return {"blocked": blocked, "muted": muted}


@router.post("/safety/users/{target_id}/block", dependencies=[Depends(user_rate_limit("safety_relation", 30, 60))])
async def block_user(
    target_id: uuid.UUID,
    current_user: Profile = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await _set_relation(target_id, "block", current_user, db)


@router.delete("/safety/users/{target_id}/block", dependencies=[Depends(user_rate_limit("safety_relation", 30, 60))])
async def unblock_user(
    target_id: uuid.UUID,
    current_user: Profile = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await _remove_relation(target_id, "block", current_user, db)


@router.post("/safety/users/{target_id}/mute", dependencies=[Depends(user_rate_limit("safety_relation", 30, 60))])
async def mute_user(
    target_id: uuid.UUID,
    current_user: Profile = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await _set_relation(target_id, "mute", current_user, db)


@router.delete("/safety/users/{target_id}/mute", dependencies=[Depends(user_rate_limit("safety_relation", 30, 60))])
async def unmute_user(
    target_id: uuid.UUID,
    current_user: Profile = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await _remove_relation(target_id, "mute", current_user, db)


@router.post(
    "/reports",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(user_rate_limit("reports_create", 10, 3600))],
)
async def create_report(
    payload: ReportCreate,
    current_user: Profile = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if payload.target_type == "user" and payload.target_id == current_user.id:
        raise HTTPException(status_code=400, detail="No puedes reportar tu propia cuenta.")

    model_map = {"thought": Thought, "neuron": Neuron, "user": Profile}
    target_model = model_map[payload.target_type]
    target = (
        await db.execute(select(target_model.id).where(target_model.id == payload.target_id))
    ).scalar_one_or_none()
    if not target:
        raise HTTPException(status_code=404, detail="Contenido no encontrado.")

    existing = (
        await db.execute(
            select(ContentReport.id).where(
                ContentReport.reporter_id == current_user.id,
                ContentReport.target_type == payload.target_type,
                ContentReport.target_id == payload.target_id,
                ContentReport.status == "open",
            )
        )
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="Ya enviaste un reporte para este contenido.")

    report = ContentReport(
        id=uuid.uuid4(),
        reporter_id=current_user.id,
        target_type=payload.target_type,
        target_id=payload.target_id,
        reason=payload.reason,
        details=payload.details.strip(),
        status="open",
    )
    db.add(report)
    await db.commit()
    return {"id": str(report.id), "status": report.status}


@router.post(
    "/feedback",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("feedback_ip", 5, 3600))],
)
async def create_feedback(
    payload: FeedbackCreate,
    current_user: Profile | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    # Privacy-first: only persist contact_email when explicitly provided by the sender.
    entry = FeedbackMessage(
        id=uuid.uuid4(),
        user_id=current_user.id if current_user else None,
        category=payload.category,
        subject=payload.subject,
        message=payload.message,
        contact_email=str(payload.contact_email) if payload.contact_email else "",
        page_path=payload.page_path,
        lang=payload.lang,
        status="new",
    )
    db.add(entry)
    await db.commit()
    return {"id": str(entry.id), "status": entry.status}
