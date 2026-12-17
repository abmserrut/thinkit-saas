from datetime import datetime, timedelta, timezone
from typing import Sequence
from urllib.parse import quote
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse
from sqlalchemy import select, func, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.security import (
    create_access_token,
    generate_auth_token,
    get_current_user,
    hash_auth_token,
    hash_password,
    verify_and_update_password,
)
from app.core.rate_limit import rate_limit
from app.models.models import AuthToken, Profile, Follow, Spark, Thought
from app.schemas.schemas import (
    EmailActionRequest,
    LoginRequest,
    ProfileUpdate,
    RegisterRequest,
    ResetPasswordRequest,
    VerifyEmailRequest,
)
from app.services.email_service import (
    build_existing_account_notice,
    build_reset_email,
    build_verification_email,
    get_frontend_app_url,
    is_email_enabled,
    send_transactional_email,
)

router = APIRouter(prefix="/api/auth", tags=["Auth"])

VERIFY_TOKEN_TTL = timedelta(hours=24)
RESET_TOKEN_TTL = timedelta(minutes=30)


def _generic_register_message(lang: str) -> str:
    if lang == "en":
        return "If the email is valid, check your inbox to confirm your account."
    return "Si el correo es válido, revisa tu bandeja de entrada para confirmar tu cuenta."


async def _issue_token(db: AsyncSession, user_id: uuid.UUID, purpose: str, ttl: timedelta) -> str:
    now = datetime.now(timezone.utc)
    await db.execute(
        update(AuthToken)
        .where(AuthToken.user_id == user_id, AuthToken.purpose == purpose, AuthToken.used_at.is_(None))
        .values(used_at=now)
    )
    raw_token, token_hash = generate_auth_token()
    db.add(
        AuthToken(
            id=uuid.uuid4(),
            user_id=user_id,
            purpose=purpose,
            token_hash=token_hash,
            expires_at=now + ttl,
        )
    )
    return raw_token


def serialize_profile(
    p: Profile,
    following_count: int = 0,
    followers_count: int = 0,
    sparks_received: int = 0,
    is_following: bool = False,
    include_email: bool = False,
) -> dict:
    data = {
        "id": str(p.id),
        "name": p.full_name,
        "handle": f"@{p.username.lstrip('@')}",
        "avatar": p.avatar_url or "",
        "coverUrl": p.cover_url or "",
        "bio": p.bio,
        "roleTag": p.role_tag,
        "followingCount": following_count,
        "followersCount": followers_count,
        "sparksReceived": sparks_received,
        "isFollowing": is_following,
        "isDemo": bool(getattr(p, "is_demo", False)),
        "joinedAt": p.created_at.strftime("%B %Y"),
    }
    if include_email:
        data["email"] = p.email
        data["emailVerified"] = bool(getattr(p, "email_verified", True))
    return data


async def build_profiles_with_stats_batch(
    profiles: Sequence[Profile],
    db: AsyncSession,
    viewer_id=None,
    include_email: bool = False,
) -> dict[uuid.UUID, dict]:
    if not profiles:
        return {}
    unique = {p.id: p for p in profiles}
    ids = list(unique.keys())

    following_map = {
        uid: int(cnt)
        for uid, cnt in (
            await db.execute(
                select(Follow.follower_id, func.count())
                .where(Follow.follower_id.in_(ids))
                .group_by(Follow.follower_id)
            )
        ).all()
    }
    followers_map = {
        uid: int(cnt)
        for uid, cnt in (
            await db.execute(
                select(Follow.following_id, func.count())
                .where(Follow.following_id.in_(ids))
                .group_by(Follow.following_id)
            )
        ).all()
    }
    sparks_map = {
        uid: int(cnt)
        for uid, cnt in (
            await db.execute(
                select(Thought.user_id, func.count())
                .select_from(Spark)
                .join(Thought, Spark.thought_id == Thought.id)
                .where(Thought.user_id.in_(ids), Thought.is_private == False)
                .group_by(Thought.user_id)
            )
        ).all()
    }

    demo_ids = [uid for uid, prof in unique.items() if getattr(prof, "is_demo", False)]
    demo_sparks_map: dict[uuid.UUID, int] = {}
    if demo_ids:
        demo_sparks_map = {
            uid: int(total or 0)
            for uid, total in (
                await db.execute(
                    select(Thought.user_id, func.coalesce(func.sum(Thought.demo_sparks_count), 0))
                    .where(Thought.user_id.in_(demo_ids))
                    .group_by(Thought.user_id)
                )
            ).all()
        }

    viewer_following: set[uuid.UUID] = set()
    if viewer_id:
        other_ids = [uid for uid in ids if uid != viewer_id]
        if other_ids:
            viewer_following = set(
                (
                    await db.execute(
                        select(Follow.following_id).where(
                            Follow.follower_id == viewer_id,
                            Follow.following_id.in_(other_ids),
                        )
                    )
                ).scalars().all()
            )

    result: dict[uuid.UUID, dict] = {}
    for uid, prof in unique.items():
        following_count = following_map.get(uid, 0)
        followers_count = followers_map.get(uid, 0)
        sparks_received = sparks_map.get(uid, 0)
        if getattr(prof, "is_demo", False):
            following_count += int(getattr(prof, "demo_following_count", 0) or 0)
            followers_count += int(getattr(prof, "demo_followers_count", 0) or 0)
            sparks_received += demo_sparks_map.get(uid, 0)
        result[uid] = serialize_profile(
            prof,
            following_count,
            followers_count,
            sparks_received,
            is_following=(uid in viewer_following),
            include_email=include_email,
        )
    return result


async def build_profile_with_stats(p: Profile, db: AsyncSession, viewer_id=None, include_email: bool = False) -> dict:
    return (await build_profiles_with_stats_batch([p], db, viewer_id, include_email=include_email))[p.id]


@router.get("/capabilities")
async def auth_capabilities():
    return {"email_enabled": is_email_enabled()}


@router.post("/register", status_code=status.HTTP_201_CREATED, dependencies=[Depends(rate_limit("register", 5, 300))])
async def register(payload: RegisterRequest, db: AsyncSession = Depends(get_db)):
    clean_email = payload.email.strip().lower()
    clean_handle = payload.username.strip().lstrip("@").lower()
    email_enabled = is_email_enabled()

    # Check public handle first so duplicate-handle behavior never differs by email existence.
    existing_handle = (
        await db.execute(select(Profile.id).where(Profile.username == clean_handle))
    ).scalar_one_or_none()
    if existing_handle:
        raise HTTPException(status_code=409, detail="Ese nombre de usuario no está disponible.")

    existing_email = (
        await db.execute(select(Profile).where(Profile.email == clean_email))
    ).scalar_one_or_none()
    if existing_email:
        if email_enabled:
            if not getattr(existing_email, "is_demo", False):
                subj, html_body, text_body = build_existing_account_notice(get_frontend_app_url(), payload.lang)
                await send_transactional_email(clean_email, subj, html_body, text_body)
            return JSONResponse(
                status_code=status.HTTP_202_ACCEPTED,
                content={"requires_verification": True, "message": _generic_register_message(payload.lang)},
            )
        raise HTTPException(
            status_code=400,
            detail="No se pudo completar el registro con esos datos. Verifica tu correo o inicia sesión.",
        )

    hashed = await run_in_threadpool(hash_password, payload.password)
    user = Profile(
        id=uuid.uuid4(),
        email=clean_email,
        password_hash=hashed,
        username=clean_handle,
        full_name=payload.full_name.strip(),
        email_verified=not email_enabled,
    )
    db.add(user)

    raw_token: str | None = None
    if email_enabled:
        raw_token = await _issue_token(db, user.id, "verify_email", VERIFY_TOKEN_TTL)

    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        if email_enabled:
            return JSONResponse(
                status_code=status.HTTP_202_ACCEPTED,
                content={"requires_verification": True, "message": _generic_register_message(payload.lang)},
            )
        raise HTTPException(
            status_code=400,
            detail="No se pudo completar el registro con esos datos. Verifica tu correo o inicia sesión.",
        ) from None

    if email_enabled and raw_token:
        link = f"{get_frontend_app_url()}/?verify_token={quote(raw_token, safe='')}"
        subj, html_body, text_body = build_verification_email(link, payload.lang)
        await send_transactional_email(clean_email, subj, html_body, text_body)
        return JSONResponse(
            status_code=status.HTTP_202_ACCEPTED,
            content={"requires_verification": True, "message": _generic_register_message(payload.lang)},
        )

    await db.refresh(user)
    return {"access_token": create_access_token(str(user.id)), "user": serialize_profile(user, include_email=True)}


@router.post("/login", dependencies=[Depends(rate_limit("login", 10, 60))])
async def login(payload: LoginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Profile).where(Profile.email == payload.email.strip().lower()))
    user = result.scalar_one_or_none()
    if not user or getattr(user, "is_demo", False):
        raise HTTPException(status_code=401, detail="Credenciales incorrectas.")

    ok, updated_hash = await run_in_threadpool(verify_and_update_password, payload.password, user.password_hash)
    if not ok:
        raise HTTPException(status_code=401, detail="Credenciales incorrectas.")

    if updated_hash:
        user.password_hash = updated_hash
        await db.commit()

    if is_email_enabled() and not getattr(user, "email_verified", True):
        raise HTTPException(status_code=403, detail="Confirma tu correo electrónico antes de iniciar sesión.")

    return {
        "access_token": create_access_token(str(user.id)),
        "user": await build_profile_with_stats(user, db, user.id, include_email=True),
    }


@router.post("/forgot-password", dependencies=[Depends(rate_limit("forgot_password", 5, 900))])
async def forgot_password(payload: EmailActionRequest, db: AsyncSession = Depends(get_db)):
    if not is_email_enabled():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="La recuperación automática por correo aún no está activada. Escríbenos desde Feedback y Ayuda.",
        )

    clean_email = payload.email.strip().lower()
    user = (await db.execute(select(Profile).where(Profile.email == clean_email))).scalar_one_or_none()
    if user and not getattr(user, "is_demo", False):
        raw_token = await _issue_token(db, user.id, "password_reset", RESET_TOKEN_TTL)
        await db.commit()
        link = f"{get_frontend_app_url()}/?reset_token={quote(raw_token, safe='')}"
        subj, html_body, text_body = build_reset_email(link, payload.lang)
        await send_transactional_email(clean_email, subj, html_body, text_body)

    msg = (
        "If an account exists for that email, we sent a password reset link."
        if payload.lang == "en"
        else "Si existe una cuenta con ese correo, enviamos un enlace para restablecer tu contraseña."
    )
    return {"message": msg}


@router.post("/reset-password", dependencies=[Depends(rate_limit("reset_password", 5, 300))])
async def reset_password(payload: ResetPasswordRequest, db: AsyncSession = Depends(get_db)):
    now = datetime.now(timezone.utc)
    token_row = (
        await db.execute(
            select(AuthToken).where(
                AuthToken.token_hash == hash_auth_token(payload.token),
                AuthToken.purpose == "password_reset",
                AuthToken.used_at.is_(None),
                AuthToken.expires_at > now,
            )
        )
    ).scalar_one_or_none()
    if not token_row:
        raise HTTPException(status_code=400, detail="El enlace es inválido o ha expirado.")

    user = (await db.execute(select(Profile).where(Profile.id == token_row.user_id))).scalar_one_or_none()
    if not user or getattr(user, "is_demo", False):
        raise HTTPException(status_code=400, detail="El enlace es inválido o ha expirado.")

    user.password_hash = await run_in_threadpool(hash_password, payload.new_password)
    user.email_verified = True
    await db.execute(
        update(AuthToken)
        .where(AuthToken.user_id == user.id, AuthToken.purpose == "password_reset", AuthToken.used_at.is_(None))
        .values(used_at=now)
    )
    await db.commit()
    return {"message": "Tu contraseña ha sido actualizada. Ya puedes iniciar sesión."}


@router.post("/verify-email", dependencies=[Depends(rate_limit("verify_email", 10, 300))])
async def verify_email(payload: VerifyEmailRequest, db: AsyncSession = Depends(get_db)):
    now = datetime.now(timezone.utc)
    token_row = (
        await db.execute(
            select(AuthToken).where(
                AuthToken.token_hash == hash_auth_token(payload.token),
                AuthToken.purpose == "verify_email",
                AuthToken.used_at.is_(None),
                AuthToken.expires_at > now,
            )
        )
    ).scalar_one_or_none()
    if not token_row:
        raise HTTPException(status_code=400, detail="El enlace de verificación es inválido o ha expirado.")

    user = (await db.execute(select(Profile).where(Profile.id == token_row.user_id))).scalar_one_or_none()
    if not user or getattr(user, "is_demo", False):
        raise HTTPException(status_code=400, detail="El enlace de verificación es inválido o ha expirado.")

    user.email_verified = True
    await db.execute(
        update(AuthToken)
        .where(AuthToken.user_id == user.id, AuthToken.purpose == "verify_email", AuthToken.used_at.is_(None))
        .values(used_at=now)
    )
    await db.commit()
    return {"message": "Correo verificado correctamente. Ya puedes iniciar sesión."}


@router.post("/resend-verification", dependencies=[Depends(rate_limit("resend_verify", 3, 900))])
async def resend_verification(payload: EmailActionRequest, db: AsyncSession = Depends(get_db)):
    if not is_email_enabled():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="La verificación por correo aún no está activada.",
        )

    clean_email = payload.email.strip().lower()
    user = (await db.execute(select(Profile).where(Profile.email == clean_email))).scalar_one_or_none()
    if user and not getattr(user, "is_demo", False) and not getattr(user, "email_verified", True):
        raw_token = await _issue_token(db, user.id, "verify_email", VERIFY_TOKEN_TTL)
        await db.commit()
        link = f"{get_frontend_app_url()}/?verify_token={quote(raw_token, safe='')}"
        subj, html_body, text_body = build_verification_email(link, payload.lang)
        await send_transactional_email(clean_email, subj, html_body, text_body)

    msg = (
        "If the account exists and is pending verification, we sent a new link."
        if payload.lang == "en"
        else "Si la cuenta existe y está pendiente de verificación, enviamos un nuevo enlace."
    )
    return {"message": msg}


@router.get("/me")
async def get_me(current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await build_profile_with_stats(current_user, db, current_user.id, include_email=True)


@router.patch("/me")
async def update_me(
    payload: ProfileUpdate,
    current_user: Profile = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    if payload.bio is not None:
        current_user.bio = payload.bio.strip()
    if payload.avatar_url is not None:
        current_user.avatar_url = payload.avatar_url
    if payload.cover_url is not None:
        current_user.cover_url = payload.cover_url
    if payload.role_tag is not None:
        current_user.role_tag = payload.role_tag.strip()
    await db.commit()
    await db.refresh(current_user)
    return await build_profile_with_stats(current_user, db, current_user.id, include_email=True)


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
async def delete_account(current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    await db.delete(current_user)
    await db.commit()
