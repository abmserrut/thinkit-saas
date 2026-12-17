import hashlib
import secrets
import uuid
from datetime import datetime, timedelta, timezone
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import jwt
from pwdlib import PasswordHash
from pwdlib.exceptions import UnknownHashError
from pwdlib.hashers.argon2 import Argon2Hasher
from pwdlib.hashers.bcrypt import BcryptHasher
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.config import settings
from app.core.database import get_db
from app.models.models import Profile

# OWASP-recommended Argon2id baseline (19 MiB, t=2, p=1) tuned for 512 MB Render Free,
# keeping BcryptHasher as secondary so existing hashes verify and transparently re-hash.
pwd_hash = PasswordHash(
    (
        Argon2Hasher(time_cost=2, memory_cost=19456, parallelism=1),
        BcryptHasher(),
    )
)
bearer_scheme = HTTPBearer()
optional_bearer = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return pwd_hash.hash(password)


def verify_and_update_password(plain: str, hashed: str) -> tuple[bool, str | None]:
    if not plain or not hashed or len(plain.encode("utf-8")) > 72:
        return False, None
    try:
        return pwd_hash.verify_and_update(plain, hashed)
    except (UnknownHashError, ValueError, TypeError):
        return False, None


def verify_password(plain: str, hashed: str) -> bool:
    return verify_and_update_password(plain, hashed)[0]


def hash_auth_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def generate_auth_token() -> tuple[str, str]:
    raw_token = secrets.token_urlsafe(32)
    return raw_token, hash_auth_token(raw_token)


def create_access_token(user_id: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.JWT_EXPIRE_MINUTES)
    return jwt.encode({"sub": user_id, "exp": expire}, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)


async def get_current_user(
    creds: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> Profile:
    try:
        payload = jwt.decode(
            creds.credentials,
            settings.JWT_SECRET,
            algorithms=[settings.JWT_ALGORITHM],
            options={"require": ["exp", "sub"]},
        )
        user_uuid = uuid.UUID(str(payload.get("sub")))
    except (jwt.PyJWTError, ValueError, TypeError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido o expirado") from None

    result = await db.execute(select(Profile).where(Profile.id == user_uuid))
    user = result.scalar_one_or_none()
    if not user or getattr(user, "is_demo", False):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuario no encontrado")
    return user


async def get_optional_user(
    creds: HTTPAuthorizationCredentials | None = Depends(optional_bearer),
    db: AsyncSession = Depends(get_db),
) -> Profile | None:
    if not creds:
        return None
    try:
        return await get_current_user(creds, db)
    except HTTPException:
        return None
