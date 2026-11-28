from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, or_, func
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.security import hash_password, verify_password, create_access_token, get_current_user
from app.core.rate_limit import rate_limit
from app.models.models import Profile, Follow, Spark, Thought
from app.schemas.schemas import RegisterRequest, LoginRequest, ProfileUpdate

router = APIRouter(prefix="/api/auth", tags=["Auth"])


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
    return data


async def build_profile_with_stats(p: Profile, db: AsyncSession, viewer_id=None, include_email: bool = False) -> dict:
    following_count = (
        await db.execute(select(func.count()).select_from(Follow).where(Follow.follower_id == p.id))
    ).scalar() or 0
    followers_count = (
        await db.execute(select(func.count()).select_from(Follow).where(Follow.following_id == p.id))
    ).scalar() or 0
    sparks_received = (
        await db.execute(
            select(func.count())
            .select_from(Spark)
            .join(Thought, Spark.thought_id == Thought.id)
            .where(Thought.user_id == p.id, Thought.is_private == False)
        )
    ).scalar() or 0
    if getattr(p, "is_demo", False):
        following_count += int(getattr(p, "demo_following_count", 0) or 0)
        followers_count += int(getattr(p, "demo_followers_count", 0) or 0)
        sparks_received += int((await db.execute(select(func.coalesce(func.sum(Thought.demo_sparks_count), 0)).where(Thought.user_id == p.id))).scalar() or 0)
    is_following = False
    if viewer_id and viewer_id != p.id:
        is_following = bool(
            (
                await db.execute(
                    select(Follow).where(Follow.follower_id == viewer_id, Follow.following_id == p.id)
                )
            ).scalar_one_or_none()
        )
    return serialize_profile(p, following_count, followers_count, sparks_received, is_following, include_email=include_email)


@router.post("/register", status_code=status.HTTP_201_CREATED, dependencies=[Depends(rate_limit("register", 5, 300))])
async def register(payload: RegisterRequest, db: AsyncSession = Depends(get_db)):
    clean_email = payload.email.strip().lower()
    clean_handle = payload.username.strip().lstrip("@").lower()
    exists = await db.execute(
        select(Profile).where(or_(Profile.email == clean_email, Profile.username == clean_handle))
    )
    if exists.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="El email o nombre de usuario ya está registrado.")
    user = Profile(
        email=clean_email,
        password_hash=hash_password(payload.password),
        username=clean_handle,
        full_name=payload.full_name.strip(),
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return {"access_token": create_access_token(str(user.id)), "user": serialize_profile(user, include_email=True)}


@router.post("/login", dependencies=[Depends(rate_limit("login", 10, 60))])
async def login(payload: LoginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Profile).where(Profile.email == payload.email.strip().lower()))
    user = result.scalar_one_or_none()
    if not user or getattr(user, "is_demo", False) or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Credenciales incorrectas.")
    return {
        "access_token": create_access_token(str(user.id)),
        "user": await build_profile_with_stats(user, db, user.id, include_email=True),
    }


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