from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.orm import DeclarativeBase
from app.core.config import settings


def _build_connect_args(ssl_setting: str) -> dict[str, object]:
    # statement_cache_size=0 is mandatory for Supabase PgBouncer transaction pooling.
    args: dict[str, object] = {"statement_cache_size": 0}
    mode = ssl_setting.strip().lower()
    if mode not in ("", "false", "0", "disable", "off", "none"):
        args["ssl"] = ssl_setting.strip()
    return args


engine = create_async_engine(
    settings.DATABASE_URL,
    pool_pre_ping=True,
    connect_args=_build_connect_args(settings.DATABASE_SSL),
)
AsyncSessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_db():
    async with AsyncSessionLocal() as session:
        yield session
