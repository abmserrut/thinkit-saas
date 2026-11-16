from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, or_
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.security import hash_password, verify_password, create_access_token, get_current_user
from app.models.models import Profile
from app.schemas.schemas import RegisterRequest, LoginRequest, ProfileUpdate

router = APIRouter(prefix="/api/auth", tags=["Auth"])


def serialize_profile(p: Profile) -> dict:
    return {
        "id": str(p.id),
        "email": p.email,
        "name": p.full_name,
        "handle": f"@{p.username.lstrip('@')}",
        "avatar": p.avatar_url,
        "bio": p.bio,
        "roleTag": p.role_tag,
        "joinedAt": p.created_at.strftime("%B %Y"),
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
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
    return {"access_token": create_access_token(str(user.id)), "user": serialize_profile(user)}


@router.post("/login")
async def login(payload: LoginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Profile).where(Profile.email == payload.email.strip().lower()))
    user = result.scalar_one_or_none()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Credenciales incorrectas.")
    return {"access_token": create_access_token(str(user.id)), "user": serialize_profile(user)}


@router.get("/me")
async def get_me(current_user: Profile = Depends(get_current_user)):
    return serialize_profile(current_user)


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
    if payload.role_tag is not None:
        current_user.role_tag = payload.role_tag.strip()
    await db.commit()
    await db.refresh(current_user)
    return serialize_profile(current_user)


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
async def delete_account(current_user: Profile = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    await db.delete(current_user)
    await db.commit()