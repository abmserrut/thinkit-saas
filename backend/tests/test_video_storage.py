import fnmatch
import io
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path

os.environ.setdefault("DATABASE_URL", "postgresql+asyncpg://test:test@localhost:5432/thinkit_test")
os.environ.setdefault("JWT_SECRET", "pytest-local-only-secret-key-at-least-32-bytes")

import pytest
from httpx import ASGITransport, AsyncClient
from PIL import Image

from app.api import multimodal as multimodal_api
from app.api import thoughts as thoughts_api
from app.core import rate_limit
from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_user, hash_password
from app.main import app
from app.models.models import MediaAsset, Profile, Thought
from app.services.storage_service import (
    RemoteObjectInfo,
    SignedUpload,
    SupabaseStorageAdapter,
    _parse_content_range_total,
    build_poster_object_key,
    build_video_object_key,
    get_video_capabilities,
    resolve_storage_provider,
    validate_video_magic_bytes,
)


class _FakeScalars:
    def __init__(self, rows):
        self._rows = list(rows)

    def all(self):
        return list(self._rows)


class _FakeResult:
    def __init__(self, rows=None, scalar=None, first_row=None):
        self._rows = list(rows or [])
        self._scalar = scalar
        self._first = first_row

    def all(self):
        return list(self._rows)

    def scalars(self):
        return _FakeScalars(self._rows)

    def scalar(self):
        return self._scalar

    def first(self):
        return self._first

    def scalar_one_or_none(self):
        if self._rows:
            return self._rows[0]
        return self._scalar


class _FakeDB:
    def __init__(self, results):
        self._results = list(results)
        self.added = []
        self.deleted = []
        self.commits = 0
        self.rollbacks = 0
        self.flushes = 0
        self.executed = []

    async def execute(self, stmt, params=None):
        self.executed.append(stmt)
        if not self._results:
            raise AssertionError("Unexpected execute() without a queued fake result")
        return self._results.pop(0)

    def add(self, obj):
        self.added.append(obj)

    async def flush(self):
        self.flushes += 1
        for obj in self.added:
            if getattr(obj, "id", None) is None:
                obj.id = uuid.uuid4()

    async def commit(self):
        self.commits += 1

    async def rollback(self):
        self.rollbacks += 1

    async def delete(self, obj):
        self.deleted.append(obj)

    async def refresh(self, obj):
        pass


class _FakeStorageAdapter:
    def __init__(self, signed=None, info=None, create_error=None, upload_error=None):
        self.signed = signed or SignedUpload(
            upload_url="https://test.supabase.co/storage/v1/object/upload/sign/thinkit-videos/key?token=abc",
            public_url="https://test.supabase.co/storage/v1/object/public/thinkit-videos/videos/key.mp4",
            headers={
                "content-type": "video/mp4",
                "cache-control": "max-age=31536000",
                "x-upsert": "false",
            },
        )
        self.info = info
        self.create_error = create_error
        self.upload_error = upload_error
        self.created = []
        self.inspections = []
        self.uploads = []
        self.deleted = []

    async def create_signed_upload(self, bucket, object_key, content_type, max_bytes):
        self.created.append((bucket, object_key, content_type, max_bytes))
        if self.create_error:
            raise self.create_error
        return self.signed

    async def inspect_object(self, bucket, object_key, max_header_bytes=32):
        self.inspections.append((bucket, object_key, max_header_bytes))
        return self.info

    async def upload_bytes(self, bucket, object_key, data, content_type, cache_control="max-age=31536000"):
        if self.upload_error:
            raise self.upload_error
        self.uploads.append((bucket, object_key, data, content_type))
        return f"https://test.supabase.co/storage/v1/object/public/{bucket}/{object_key}"

    async def delete_objects(self, bucket, object_keys):
        self.deleted.append((bucket, list(object_keys)))
        return True


def _make_profile(uid=None):
    return Profile(
        id=uid or uuid.uuid4(),
        email="video-tester@example.com",
        password_hash=hash_password("ValidPass123!"),
        username="videotester",
        full_name="Video Tester",
    )


def _make_asset(user_id, *, status="pending", mime_type="video/mp4", poster_key=None, duration_sec=12):
    now = datetime.now(timezone.utc)
    return MediaAsset(
        id=uuid.uuid4(),
        user_id=user_id,
        thought_id=None,
        kind="video",
        provider="supabase",
        bucket="thinkit-videos",
        object_key=f"videos/{user_id}/{uuid.uuid4().hex}.mp4",
        poster_key=poster_key,
        mime_type=mime_type,
        size_bytes=1024,
        duration_sec=duration_sec,
        public_url=f"https://test.supabase.co/storage/v1/object/public/thinkit-videos/videos/{uuid.uuid4().hex}.mp4",
        poster_url=None,
        status=status,
        created_at=now,
        updated_at=now,
    )


def _enable_video_storage(monkeypatch):
    monkeypatch.setattr(settings, "STORAGE_PROVIDER", "supabase")
    monkeypatch.setattr(settings, "SUPABASE_URL", "https://test.supabase.co")
    monkeypatch.setattr(settings, "SUPABASE_SERVICE_KEY", "service-role-test-key")
    monkeypatch.setattr(settings, "SUPABASE_VIDEO_BUCKET", "thinkit-videos")
    monkeypatch.setattr(settings, "MAX_VIDEO_SIZE_MB", 15)
    monkeypatch.setattr(settings, "MAX_VIDEO_DURATION_SEC", 60)
    monkeypatch.setattr(settings, "MAX_VIDEOS_PER_USER", 10)
    monkeypatch.setattr(settings, "MAX_VIDEO_USER_QUOTA_MB", 100)
    monkeypatch.setattr(settings, "MAX_VIDEO_GLOBAL_QUOTA_MB", 850)


def test_sql_migration_10_and_ci_glob():
    repo_root = Path(__file__).resolve().parents[2]
    sql = (repo_root / "database/10_video_media_assets.sql").read_text(encoding="utf-8")

    assert sql.startswith("-- 10_video_media_assets.sql")
    assert sql.count("BEGIN;") == 1
    assert sql.count("COMMIT;") == 1

    assert "ADD COLUMN IF NOT EXISTS video_url text" in sql
    assert "ADD COLUMN IF NOT EXISTS video_poster_url text" in sql
    assert "ADD COLUMN IF NOT EXISTS video_duration_sec integer" in sql
    assert "CREATE TABLE IF NOT EXISTS public.media_assets" in sql
    assert "ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;" in sql
    assert "FORCE ROW LEVEL SECURITY" not in sql
    assert "CREATE POLICY" not in sql
    assert "REVOKE ALL ON TABLE public.media_assets" in sql
    assert "FROM pg_roles" in sql
    assert "ON DELETE CASCADE" in sql
    assert "ON DELETE SET NULL" in sql
    non_comment_sql = "\n".join(
        line for line in sql.splitlines() if not line.lstrip().startswith("--")
    ).upper()
    assert "STORAGE.BUCKETS" not in non_comment_sql

    for index_name in (
        "media_assets_user_status_idx",
        "media_assets_thought_id_idx",
        "media_assets_cleanup_idx",
    ):
        assert index_name in sql
    assert sql.count("CREATE INDEX IF NOT EXISTS") == 3

    ci = (repo_root / ".github/workflows/ci.yml").read_text(encoding="utf-8")
    assert "for f in database/[0-9][0-9]_*.sql; do" in ci
    assert fnmatch.fnmatch("database/10_video_media_assets.sql", "database/[0-9][0-9]_*.sql")


def test_validate_video_magic_bytes_and_object_keys():
    mp4_isom = b"\x00\x00\x00\x18ftypisom" + b"\x00" * 8
    mp4_mp42 = b"\x00\x00\x00\x18ftypmp42" + b"\x00" * 8
    webm = b"\x1a\x45\xdf\xa3" + b"\x00" * 8

    assert validate_video_magic_bytes(mp4_isom, "video/mp4") is True
    assert validate_video_magic_bytes(mp4_mp42, "video/mp4") is True
    assert validate_video_magic_bytes(webm, "video/webm") is True

    assert validate_video_magic_bytes(b"\x00\x00\x00\x18ftypheic", "video/mp4") is False
    assert validate_video_magic_bytes(b"\x89PNG\r\n\x1a\n" + b"\x00" * 8, "video/mp4") is False
    assert validate_video_magic_bytes(b"plain text video", "video/mp4") is False
    assert validate_video_magic_bytes(b"\x00\x00\x00\x18ftyp", "video/mp4") is False
    assert validate_video_magic_bytes(webm, "video/mp4") is False
    assert validate_video_magic_bytes(mp4_isom, "video/webm") is False
    assert validate_video_magic_bytes(webm, "image/webp") is False

    user_id = uuid.uuid4()
    asset_id = uuid.uuid4()
    mp4_key = build_video_object_key(user_id, "video/mp4")
    webm_key = build_video_object_key(user_id, "video/webm")
    assert mp4_key.startswith(f"videos/{user_id}/")
    assert mp4_key.endswith(".mp4")
    assert webm_key.endswith(".webm")
    assert mp4_key != build_video_object_key(user_id, "video/mp4")
    assert build_poster_object_key(user_id, asset_id) == f"posters/{user_id}/{asset_id.hex}.webp"
    with pytest.raises(ValueError):
        build_video_object_key(user_id, "video/quicktime")


def test_storage_provider_resolution_and_content_range(monkeypatch):
    monkeypatch.setattr(settings, "STORAGE_PROVIDER", "none")
    monkeypatch.setattr(settings, "SUPABASE_URL", "https://test.supabase.co")
    monkeypatch.setattr(settings, "SUPABASE_SERVICE_KEY", "service-role-test-key")
    assert resolve_storage_provider() == "none"

    monkeypatch.setattr(settings, "STORAGE_PROVIDER", "auto")
    monkeypatch.setattr(settings, "SUPABASE_SERVICE_KEY", "")
    assert resolve_storage_provider() == "none"

    monkeypatch.setattr(settings, "SUPABASE_SERVICE_KEY", "service-role-test-key")
    assert resolve_storage_provider() == "supabase"

    monkeypatch.setattr(settings, "STORAGE_PROVIDER", "r2")
    assert resolve_storage_provider() == "none"

    assert _parse_content_range_total("bytes 0-31/12345") == 12345
    assert _parse_content_range_total("bytes 0-31/*") is None
    assert _parse_content_range_total("") is None

    monkeypatch.setattr(settings, "STORAGE_PROVIDER", "supabase")
    adapter = SupabaseStorageAdapter()
    assert (
        adapter._resolve_signed_url("/object/upload/sign/b/k?token=1")
        == "https://test.supabase.co/storage/v1/object/upload/sign/b/k?token=1"
    )
    assert (
        adapter._resolve_signed_url("/storage/v1/object/upload/sign/b/k")
        == "https://test.supabase.co/storage/v1/object/upload/sign/b/k"
    )
    assert (
        adapter._resolve_signed_url("https://test.supabase.co/storage/v1/x")
        == "https://test.supabase.co/storage/v1/x"
    )
    with pytest.raises(RuntimeError):
        adapter._resolve_signed_url("https://evil.example/storage/v1/x")


@pytest.mark.asyncio
async def test_capabilities_disabled_enabled_and_no_key_leak(monkeypatch):
    monkeypatch.setattr(settings, "STORAGE_PROVIDER", "auto")
    monkeypatch.setattr(settings, "SUPABASE_URL", "")
    monkeypatch.setattr(settings, "SUPABASE_SERVICE_KEY", "")
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res = await client.get("/api/media/capabilities")
        assert res.status_code == 200
        body = res.json()
        assert body["video_enabled"] is False
        assert body["provider"] == "none"
        assert body["public_only"] is True
        assert body["allowed_mime_types"] == ["video/mp4", "video/webm"]

    _enable_video_storage(monkeypatch)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res = await client.get("/api/media/capabilities")
        assert res.status_code == 200
        body = res.json()
        assert body["video_enabled"] is True
        assert body["provider"] == "supabase"
        assert body["max_video_bytes"] == 15 * 1024 * 1024
        assert body["max_video_duration_sec"] == 60
        assert "service-role-test-key" not in res.text
    assert get_video_capabilities()["public_only"] is True


@pytest.mark.asyncio
async def test_video_upload_url_auth_disabled_and_payload_guards(monkeypatch):
    user = _make_profile()
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res = await client.post("/api/media/video/upload-url", json={"mime_type": "video/mp4", "size_bytes": 1024})
            assert res.status_code == 401

            monkeypatch.setattr(settings, "STORAGE_PROVIDER", "auto")
            monkeypatch.setattr(settings, "SUPABASE_URL", "")
            monkeypatch.setattr(settings, "SUPABASE_SERVICE_KEY", "")
            app.dependency_overrides[get_current_user] = lambda: user
            res = await client.post("/api/media/video/upload-url", json={"mime_type": "video/mp4", "size_bytes": 1024})
            assert res.status_code == 503

            rate_limit.reset_rate_limits()
            _enable_video_storage(monkeypatch)
            res = await client.post(
                "/api/media/video/upload-url",
                json={"mime_type": "video/mp4", "size_bytes": 15 * 1024 * 1024 + 1},
            )
            assert res.status_code == 413

            rate_limit.reset_rate_limits()
            res = await client.post(
                "/api/media/video/upload-url",
                json={"mime_type": "video/mp4", "size_bytes": 1024, "duration_sec": 61},
            )
            assert res.status_code == 400

            rate_limit.reset_rate_limits()
            res = await client.post(
                "/api/media/video/upload-url",
                json={"mime_type": "video/quicktime", "size_bytes": 1024},
            )
            assert res.status_code == 422
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_video_upload_url_quotas_rate_limit_and_happy_path(monkeypatch):
    user = _make_profile()
    fake_adapter = _FakeStorageAdapter()
    monkeypatch.setattr(multimodal_api, "get_storage_adapter", lambda: fake_adapter)
    _enable_video_storage(monkeypatch)
    try:
        app.dependency_overrides[get_current_user] = lambda: user

        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            app.dependency_overrides[get_db] = lambda: _FakeDB(
                [_FakeResult(rows=[]), _FakeResult(first_row=(0, 100 * 1024 * 1024))]
            )
            res = await client.post(
                "/api/media/video/upload-url",
                json={"mime_type": "video/mp4", "size_bytes": 1024},
            )
            assert res.status_code == 413

            app.dependency_overrides[get_db] = lambda: _FakeDB(
                [
                    _FakeResult(rows=[]),
                    _FakeResult(first_row=(0, 0)),
                    _FakeResult(scalar=850 * 1024 * 1024),
                ]
            )
            res = await client.post(
                "/api/media/video/upload-url",
                json={"mime_type": "video/mp4", "size_bytes": 1024},
            )
            assert res.status_code == 507

            db = _FakeDB([_FakeResult(rows=[]), _FakeResult(first_row=(0, 0)), _FakeResult(scalar=0)])
            app.dependency_overrides[get_db] = lambda: db
            res = await client.post(
                "/api/media/video/upload-url",
                json={"mime_type": "video/mp4", "size_bytes": 1024, "duration_sec": 30},
            )
            assert res.status_code == 200
            body = res.json()
            assert body["method"] == "PUT"
            assert body["headers"]["content-type"] == "video/mp4"
            assert body["headers"]["x-upsert"] == "false"
            assert body["max_bytes"] == 15 * 1024 * 1024
            assert body["expires_in_sec"] == 120
            assert body["public_url"].startswith("https://test.supabase.co/storage/v1/object/public/")
            assert db.commits >= 1
            assert db.added and db.added[0].status == "pending"
            assert len(fake_adapter.created) == 1
            bucket, object_key, content_type, max_bytes = fake_adapter.created[0]
            assert bucket == "thinkit-videos"
            assert content_type == "video/mp4"
            assert max_bytes == 15 * 1024 * 1024
            assert object_key.startswith(f"videos/{user.id}/")
            assert object_key.endswith(".mp4")
            assert "clip.mp4" not in object_key
            assert "filename" not in object_key

            res = await client.post(
                "/api/media/video/upload-url",
                json={"mime_type": "video/mp4", "size_bytes": 1024},
            )
            assert res.status_code == 429
            assert "Retry-After" in res.headers
            assert len(fake_adapter.created) == 1
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_video_upload_url_rolls_back_when_signing_fails(monkeypatch):
    user = _make_profile()
    fake_adapter = _FakeStorageAdapter(create_error=RuntimeError("provider down"))
    monkeypatch.setattr(multimodal_api, "get_storage_adapter", lambda: fake_adapter)
    _enable_video_storage(monkeypatch)
    db = _FakeDB([_FakeResult(rows=[]), _FakeResult(first_row=(0, 0)), _FakeResult(scalar=0)])
    try:
        app.dependency_overrides[get_current_user] = lambda: user
        app.dependency_overrides[get_db] = lambda: db
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res = await client.post(
                "/api/media/video/upload-url",
                json={"mime_type": "video/webm", "size_bytes": 2048},
            )
            assert res.status_code == 502
            assert db.rollbacks == 1
            assert "provider down" not in res.text
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_complete_video_bola_invalid_magic_and_success(monkeypatch):
    owner = _make_profile()
    attacker = _make_profile()
    fake_adapter = _FakeStorageAdapter()
    monkeypatch.setattr(multimodal_api, "get_storage_adapter", lambda: fake_adapter)
    _enable_video_storage(monkeypatch)
    try:
        app.dependency_overrides[get_current_user] = lambda: attacker
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            foreign_asset = _make_asset(owner.id)
            app.dependency_overrides[get_db] = lambda: _FakeDB([_FakeResult(scalar=foreign_asset)])
            res = await client.post(f"/api/media/video/{foreign_asset.id}/complete")
            assert res.status_code == 404
            assert fake_adapter.inspections == []

        app.dependency_overrides[get_current_user] = lambda: owner
        fake_adapter.info = RemoteObjectInfo(
            size_bytes=2048,
            header_bytes=b"\x89PNG\r\n\x1a\n" + b"\x00" * 8,
            content_type="video/mp4",
        )
        invalid_asset = _make_asset(owner.id)
        invalid_db = _FakeDB([_FakeResult(scalar=invalid_asset)])
        app.dependency_overrides[get_db] = lambda: invalid_db
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res = await client.post(f"/api/media/video/{invalid_asset.id}/complete")
            assert res.status_code == 400
            assert invalid_asset.status == "deleted"
            assert invalid_db.commits >= 1
            assert fake_adapter.deleted == [("thinkit-videos", [invalid_asset.object_key])]

        fake_adapter.info = RemoteObjectInfo(
            size_bytes=2048,
            header_bytes=b"\x00\x00\x00\x18ftypisom" + b"\x00" * 8,
            content_type="video/mp4",
        )
        valid_asset = _make_asset(owner.id)
        valid_db = _FakeDB([_FakeResult(scalar=valid_asset)])
        app.dependency_overrides[get_db] = lambda: valid_db
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res = await client.post(f"/api/media/video/{valid_asset.id}/complete")
            assert res.status_code == 200
            body = res.json()
            assert body["status"] == "ready"
            assert body["video_url"] == valid_asset.public_url
            assert valid_asset.status == "ready"
            assert valid_asset.size_bytes == 2048
            assert valid_db.commits >= 1
            assert fake_adapter.inspections[-1][2] == 32
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_create_thought_video_guards_and_attachment(monkeypatch):
    user = _make_profile()

    async def _no_embedding(_text):
        return None

    monkeypatch.setattr(thoughts_api, "calcular_embedding_async", _no_embedding)
    asset = _make_asset(user.id, status="ready", poster_key=f"posters/{user.id}/poster.webp")
    asset.poster_url = "https://test.supabase.co/storage/v1/object/public/thinkit-videos/posters/poster.webp"
    try:
        app.dependency_overrides[get_current_user] = lambda: user
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            app.dependency_overrides[get_db] = lambda: _FakeDB([])
            res = await client.post(
                "/api/thoughts",
                json={"original_thought": "video privado", "video_asset_id": str(asset.id), "is_private": True},
            )
            assert res.status_code == 400

            res = await client.post(
                "/api/thoughts",
                json={
                    "original_thought": "imagen y video",
                    "video_asset_id": str(asset.id),
                    "image_url": "https://example.com/pic.webp",
                },
            )
            assert res.status_code == 400

            db = _FakeDB([_FakeResult(scalar=asset)])
            app.dependency_overrides[get_db] = lambda: db
            res = await client.post(
                "/api/thoughts",
                json={"original_thought": "con video", "video_asset_id": str(asset.id)},
            )
            assert res.status_code == 201
            assert db.flushes == 1
            thought = db.added[0]
            assert thought.video_url == asset.public_url
            assert thought.video_poster_url == asset.poster_url
            assert thought.video_duration_sec == asset.duration_sec
            assert asset.thought_id == thought.id
            assert asset.status == "attached"
            assert res.json()["id"] == str(thought.id)
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_update_thought_blocks_private_and_removes_video(monkeypatch):
    user = _make_profile()
    thought = Thought(
        id=uuid.uuid4(),
        user_id=user.id,
        original_thought="con video",
        video_url="https://test.supabase.co/storage/v1/object/public/thinkit-videos/videos/a.mp4",
        video_poster_url="https://test.supabase.co/storage/v1/object/public/thinkit-videos/posters/a.webp",
        video_duration_sec=20,
        is_private=False,
        is_archived=False,
    )
    asset = _make_asset(user.id, status="attached", poster_key=f"posters/{user.id}/a.webp")
    asset.thought_id = thought.id
    fake_adapter = _FakeStorageAdapter()
    monkeypatch.setattr(thoughts_api, "get_storage_adapter", lambda: fake_adapter)

    async def _fake_serialize(*_args, **_kwargs):
        return {"id": str(thought.id)}

    monkeypatch.setattr(thoughts_api, "_serialize_thought", _fake_serialize)
    try:
        app.dependency_overrides[get_current_user] = lambda: user
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            app.dependency_overrides[get_db] = lambda: _FakeDB([_FakeResult(scalar=thought)])
            res = await client.patch(f"/api/thoughts/{thought.id}", json={"is_private": True})
            assert res.status_code == 400
            assert thought.is_private is False

            db = _FakeDB([_FakeResult(scalar=thought), _FakeResult(rows=[asset])])
            app.dependency_overrides[get_db] = lambda: db
            res = await client.patch(f"/api/thoughts/{thought.id}", json={"remove_video": True})
            assert res.status_code == 200
            assert thought.video_url is None
            assert thought.video_poster_url is None
            assert thought.video_duration_sec is None
            assert asset.status == "deleted"
            assert db.commits >= 1
            assert fake_adapter.deleted == [("thinkit-videos", [asset.object_key, asset.poster_key])]
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_delete_thought_removes_linked_video_and_poster(monkeypatch):
    user = _make_profile()
    thought = Thought(
        id=uuid.uuid4(),
        user_id=user.id,
        original_thought="con video",
        video_url="https://test.supabase.co/storage/v1/object/public/thinkit-videos/videos/a.mp4",
        is_private=False,
        is_archived=False,
    )
    asset = _make_asset(user.id, status="attached", poster_key=f"posters/{user.id}/a.webp")
    asset.thought_id = thought.id
    fake_adapter = _FakeStorageAdapter()
    monkeypatch.setattr(thoughts_api, "get_storage_adapter", lambda: fake_adapter)
    db = _FakeDB([_FakeResult(scalar=thought), _FakeResult(rows=[asset])])
    try:
        app.dependency_overrides[get_current_user] = lambda: user
        app.dependency_overrides[get_db] = lambda: db
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res = await client.delete(f"/api/thoughts/{thought.id}")
            assert res.status_code == 204
            assert db.deleted == [thought]
            assert asset.status == "deleted"
            assert db.commits >= 1
            assert fake_adapter.deleted == [("thinkit-videos", [asset.object_key, asset.poster_key])]
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_video_poster_resize_and_delete_asset(monkeypatch):
    user = _make_profile()
    fake_adapter = _FakeStorageAdapter()
    monkeypatch.setattr(multimodal_api, "get_storage_adapter", lambda: fake_adapter)
    _enable_video_storage(monkeypatch)
    asset = _make_asset(user.id, status="pending")
    img = Image.new("RGB", (1600, 900), color=(79, 70, 229))
    png_buf = io.BytesIO()
    img.save(png_buf, format="PNG")

    try:
        app.dependency_overrides[get_current_user] = lambda: user
        app.dependency_overrides[get_db] = lambda: _FakeDB([_FakeResult(scalar=asset)])
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res = await client.post(
                f"/api/media/video/{asset.id}/poster",
                files={"file": ("poster.png", png_buf.getvalue(), "image/png")},
            )
            assert res.status_code == 200
            assert asset.poster_key == build_poster_object_key(user.id, asset.id)
            assert asset.poster_url == res.json()["poster_url"]
            assert len(fake_adapter.uploads) == 1
            bucket, object_key, webp_bytes, content_type = fake_adapter.uploads[0]
            assert bucket == "thinkit-videos"
            assert object_key == asset.poster_key
            assert content_type == "image/webp"
            with Image.open(io.BytesIO(webp_bytes)) as uploaded:
                assert uploaded.format == "WEBP"
                assert uploaded.width == 1280

            delete_asset = _make_asset(user.id, status="ready", poster_key=f"posters/{user.id}/dead.webp")
            app.dependency_overrides[get_db] = lambda: _FakeDB([_FakeResult(scalar=delete_asset)])
            res = await client.delete(f"/api/media/video/{delete_asset.id}")
            assert res.status_code == 204
            assert delete_asset.status == "deleted"
            assert ("thinkit-videos", [delete_asset.object_key, delete_asset.poster_key]) in fake_adapter.deleted
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_video_upload_url_uses_dynamic_limit_messages(monkeypatch):
    user = _make_profile()
    _enable_video_storage(monkeypatch)
    monkeypatch.setattr(multimodal_api.settings, "MAX_VIDEO_SIZE_MB", 8)
    monkeypatch.setattr(multimodal_api.settings, "MAX_VIDEO_DURATION_SEC", 30)
    try:
        app.dependency_overrides[get_current_user] = lambda: user
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res = await client.post(
                "/api/media/video/upload-url",
                json={"mime_type": "video/mp4", "size_bytes": 9 * 1024 * 1024},
            )
            assert res.status_code == 413
            assert "8 MB" in res.json()["detail"]

            rate_limit.reset_rate_limits()
            res = await client.post(
                "/api/media/video/upload-url",
                json={"mime_type": "video/mp4", "size_bytes": 1024 * 1024, "duration_sec": 31},
            )
            assert res.status_code == 400
            assert "30 segundos" in res.json()["detail"]
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()


class _FakeInspectResponse:
    def __init__(self, status_code, headers):
        self.status_code = status_code
        self.headers = headers

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb):
        return False

    def stream(self, method, url, headers=None):
        return self

    async def aiter_bytes(self):
        if False:
            yield b""


@pytest.mark.asyncio
async def test_inspect_object_treats_zero_byte_416_as_empty(monkeypatch):
    monkeypatch.setattr(settings, "SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setattr(settings, "SUPABASE_SERVICE_KEY", "test-key")
    adapter = SupabaseStorageAdapter()
    stub = _FakeInspectResponse(416, {"content-range": "bytes */0"})
    monkeypatch.setattr(adapter, "_client", lambda: stub)

    info = await adapter.inspect_object("thinkit-videos", "videos/test/empty.mp4")

    assert isinstance(info, RemoteObjectInfo)
    assert info.size_bytes == 0
    assert info.header_bytes == b""


@pytest.mark.asyncio
async def test_inspect_object_416_with_nonzero_total_raises(monkeypatch):
    monkeypatch.setattr(settings, "SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setattr(settings, "SUPABASE_SERVICE_KEY", "test-key")
    adapter = SupabaseStorageAdapter()
    stub = _FakeInspectResponse(416, {"content-range": "bytes */128"})
    monkeypatch.setattr(adapter, "_client", lambda: stub)

    with pytest.raises(RuntimeError):
        await adapter.inspect_object("thinkit-videos", "videos/test/nonzero.mp4")
