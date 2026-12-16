import io
import os
import re
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace

os.environ.setdefault("DATABASE_URL", "postgresql+asyncpg://test:test@localhost:5432/thinkit_test")
os.environ.setdefault("JWT_SECRET", "pytest-local-only-secret-key-at-least-32-bytes")

import jwt
import pytest
from PIL import Image
from httpx import ASGITransport, AsyncClient
from pydantic import ValidationError
from sqlalchemy.dialects import postgresql

from app.api import thoughts as thoughts_api
from app.core import rate_limit
from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_user, hash_password, verify_password
from app.main import app
from app.models.models import Neuron, Profile, Thought
from app.schemas.schemas import ProfileUpdate, RegisterRequest, SynthesizeRequest, ThoughtCreate
from app.services import multimodal_service


class _FakeResult:
    def __init__(self, scalar=None, first_row=None):
        self._scalar = scalar
        self._first = first_row

    def scalar_one_or_none(self):
        return self._scalar

    def scalar(self):
        return self._scalar

    def first(self):
        return self._first


class _FakeDB:
    def __init__(self, results):
        self._results = list(results)

    async def execute(self, stmt, params=None):
        return self._results.pop(0)

    def add(self, obj):
        pass

    async def commit(self):
        pass

    async def rollback(self):
        pass

    async def delete(self, obj):
        pass

    async def refresh(self, obj):
        pass


def _make_profile(uid=None):
    return Profile(
        id=uid or uuid.uuid4(),
        email="tester@example.com",
        password_hash=hash_password("ValidPass123!"),
        username="tester",
        full_name="Tester Thinker",
    )


def test_password_limits_and_unicode_safety():
    hashed = hash_password("ClaveSegura123")
    assert verify_password("ClaveSegura123", hashed) is True
    assert verify_password("x" * 100, hashed) is False
    assert verify_password("🔥" * 30, hashed) is False

    with pytest.raises(ValidationError):
        RegisterRequest(email="a@b.com", password="short", username="user1", full_name="User One")

    with pytest.raises(ValidationError):
        RegisterRequest(email="a@b.com", password="🔥" * 25, username="user1", full_name="User One")


def test_schema_blocks_xss_urls_and_oversized_inputs():
    for bad_url in [
        "javascript:alert(1)",
        "data:text/html,<script>alert(1)</script>",
        "data:image/svg+xml;utf8,<svg onload=alert(1)></svg>",
    ]:
        with pytest.raises(ValidationError):
            ProfileUpdate(avatar_url=bad_url)

    ok_brand_svg = ProfileUpdate(avatar_url="data:image/svg+xml;utf8,<svg viewBox='0 0 10 10'></svg>")
    assert ok_brand_svg.avatar_url.startswith("data:image/svg+xml;utf8,")

    with pytest.raises(ValidationError):
        ThoughtCreate(original_thought="a" * 2501)

    with pytest.raises(ValidationError):
        SynthesizeRequest(thought="a" * 2501)


def test_ssrf_origin_validation(monkeypatch):
    monkeypatch.setattr(settings, "PUBLIC_BASE_URL", "https://api.thinkit.example")
    monkeypatch.setattr(settings, "SUPABASE_URL", "https://xyz.supabase.co")

    assert multimodal_service._is_allowed_remote_image_url("https://api.thinkit.example/uploads/a.webp") is True
    assert multimodal_service._is_allowed_remote_image_url("https://api.thinkit.example.evil.com/a.webp") is False
    assert multimodal_service._is_allowed_remote_image_url("http://127.0.0.1:8000/uploads/a.webp") is False
    assert multimodal_service._is_allowed_remote_image_url("https://user:pass@api.thinkit.example/a.webp") is False


def test_image_upload_strips_exif_and_rejects_fake_files(tmp_path, monkeypatch):
    monkeypatch.setattr(multimodal_service, "UPLOAD_DIR", str(tmp_path))
    monkeypatch.setattr(multimodal_service, "_upload_to_supabase", lambda filename, data: None)

    with pytest.raises(ValueError):
        multimodal_service.procesar_y_guardar_imagen(b"<svg><script>alert(1)</script></svg>")

    img = Image.new("RGB", (80, 80), color=(79, 70, 229))
    exif = img.getexif()
    exif[0x010E] = "GPS-EXIF-SECRET-DATA"
    buf = io.BytesIO()
    img.save(buf, format="JPEG", exif=exif)

    out = multimodal_service.procesar_y_guardar_imagen(buf.getvalue(), run_ocr=False)
    saved_path = tmp_path / out["filename"]
    assert saved_path.is_file()
    with Image.open(saved_path) as saved_img:
        assert "exif" not in saved_img.info


@pytest.mark.asyncio
async def test_health_security_headers_and_jwt_rejection():
    app.dependency_overrides.clear()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        r = await client.get("/api/health")
        assert r.status_code == 200
        assert r.headers.get("X-Content-Type-Options") == "nosniff"
        assert r.headers.get("X-Frame-Options") == "DENY"

        bad_alg_token = jwt.encode({"sub": str(uuid.uuid4()), "exp": datetime.now(timezone.utc) + timedelta(minutes=5)}, "", algorithm="none")
        r_none = await client.get("/api/auth/me", headers={"Authorization": f"Bearer {bad_alg_token}"})
        assert r_none.status_code == 401

        no_exp_token = jwt.encode({"sub": str(uuid.uuid4())}, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)
        r_noexp = await client.get("/api/auth/me", headers={"Authorization": f"Bearer {no_exp_token}"})
        assert r_noexp.status_code == 401


@pytest.mark.asyncio
async def test_bola_neuron_spark_and_archived_dm_blocked():
    attacker = _make_profile()
    owner_id = uuid.uuid4()
    thought_id = uuid.uuid4()
    neuron_id = uuid.uuid4()

    private_thought = Thought(id=thought_id, user_id=owner_id, original_thought="Secret", is_private=True, is_archived=False)
    archived_thought = Thought(id=thought_id, user_id=owner_id, original_thought="Archived", is_private=False, is_archived=True)
    neuron = Neuron(id=neuron_id, thought_id=thought_id, user_id=owner_id, content="Comentario")

    try:
        app.dependency_overrides[get_current_user] = lambda: attacker

        # 1) Bloqueo spark a neurona en post privado ajeno
        app.dependency_overrides[get_db] = lambda: _FakeDB([_FakeResult(scalar=neuron), _FakeResult(scalar=private_thought)])
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res = await client.post(f"/api/neurons/{neuron_id}/spark")
            assert res.status_code == 403

        # 2) Bloqueo compartir post archivado en DM
        receiver = _make_profile(uid=owner_id)
        app.dependency_overrides[get_db] = lambda: _FakeDB([_FakeResult(scalar=receiver), _FakeResult(scalar=archived_thought)])
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res_dm = await client.post(
                "/api/messages",
                json={"receiver_id": str(owner_id), "content": "mira esto", "shared_thought_id": str(thought_id)},
            )
            assert res_dm.status_code == 403
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_audio_oversize_413_and_safe_500_error(monkeypatch):
    user = _make_profile()
    try:
        app.dependency_overrides[get_current_user] = lambda: user

        # > 15 MB audio => 413
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            oversized = b"0" * (15 * 1024 * 1024 + 10)
            res_413 = await client.post(
                "/api/media/upload-audio",
                files={"file": ("big.webm", oversized, "audio/webm")},
            )
            assert res_413.status_code == 413

        # Error inesperado no filtra traza interna
        def _boom(_bytes):
            raise RuntimeError("SECRET_INTERNAL_PATH_DO_NOT_LEAK")

        monkeypatch.setattr("app.api.multimodal.transcribir_audio", _boom)
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res_500 = await client.post(
                "/api/media/upload-audio",
                files={"file": ("ok.webm", b"1" * 300, "audio/webm")},
            )
            assert res_500.status_code == 500
            assert "SECRET_INTERNAL_PATH" not in res_500.text
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_demo_profile_blocks_login_jwt_and_dm():
    demo = _make_profile()
    demo.is_demo = True
    demo.password_hash = hash_password("DemoPass123!")
    real_user = _make_profile()
    tok = jwt.encode({"sub": str(demo.id), "exp": datetime.now(timezone.utc) + timedelta(minutes=5)}, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)
    try:
        app.dependency_overrides[get_db] = lambda: _FakeDB([_FakeResult(scalar=demo), _FakeResult(scalar=demo), _FakeResult(scalar=demo)])
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            r1 = await client.post("/api/auth/login", json={"email": demo.email, "password": "DemoPass123!"})
            assert r1.status_code == 401
            r2 = await client.get("/api/auth/me", headers={"Authorization": f"Bearer {tok}"})
            assert r2.status_code == 401
            app.dependency_overrides[get_current_user] = lambda: real_user
            r3 = await client.post("/api/messages", json={"receiver_id": str(demo.id), "content": "hola"})
            assert r3.status_code == 403
    finally:
        app.dependency_overrides.clear()


class _AllResult:
    def __init__(self, rows):
        self._rows = rows

    def all(self):
        return self._rows


class _CapturingDB(_FakeDB):
    def __init__(self, results, statements):
        super().__init__(results)
        self._statements = statements

    async def execute(self, stmt, params=None):
        self._statements.append(stmt)
        return await super().execute(stmt, params)


@pytest.mark.asyncio
async def test_thoughts_search_does_not_deanonymize_by_name():
    statements = []
    try:
        app.dependency_overrides[get_db] = lambda: _CapturingDB([_AllResult([])], statements)
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res = await client.get("/api/thoughts", params={"q": "alice", "zero_rollo": "true"})
            assert res.status_code == 200
        assert len(statements) == 1
        compiled = statements[0].compile(dialect=postgresql.dialect())
        sql = " ".join(str(compiled).split()).lower()
        assert re.search(
            r"thoughts\.is_anonymous = false and \(profiles\.full_name ilike .*? or profiles\.username ilike .*?\)\)",
            sql,
        ), sql
        assert "thoughts.original_thought ilike" in sql
        assert "thoughts.transformed_output ilike" in sql
        assert "thoughts.cross_source ilike" in sql
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_synthesize_requires_auth(monkeypatch):
    calls = []

    async def fake_synthesize(*args, **kwargs):
        calls.append(args)
        return "synthesized output"

    monkeypatch.setattr(thoughts_api, "synthesize_with_ollama", fake_synthesize)
    payload = {"thought": "hello", "cross_source": "src", "cross_quote": "quote", "format": "poem"}
    try:
        app.dependency_overrides[get_db] = lambda: _FakeDB([])
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res = await client.post("/api/thoughts/synthesize", json=payload)
            assert res.status_code == 401
            assert calls == []
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_synthesize_user_rate_limits(monkeypatch):
    user1 = _make_profile()
    user2 = _make_profile()
    clock = [100000.0]
    calls = []

    async def fake_synthesize(*args, **kwargs):
        calls.append(args)
        return "synthesized output"

    monkeypatch.setattr(thoughts_api, "synthesize_with_ollama", fake_synthesize)
    monkeypatch.setattr(rate_limit, "time", SimpleNamespace(monotonic=lambda: clock[0]))
    payload = {"thought": "hello", "cross_source": "src", "cross_quote": "quote", "format": "poem"}
    try:
        app.dependency_overrides[get_db] = lambda: _FakeDB([])
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            app.dependency_overrides[get_current_user] = lambda: user1
            for _ in range(8):
                res = await client.post("/api/thoughts/synthesize", json=payload)
                assert res.status_code == 200
            res = await client.post("/api/thoughts/synthesize", json=payload)
            assert res.status_code == 429
            assert int(res.headers["Retry-After"]) >= 1

            app.dependency_overrides[get_current_user] = lambda: user2
            res = await client.post("/api/thoughts/synthesize", json=payload)
            assert res.status_code == 200

            app.dependency_overrides[get_current_user] = lambda: user1
            for _ in range(3):
                clock[0] += 61
                for _ in range(8):
                    res = await client.post("/api/thoughts/synthesize", json=payload)
                    assert res.status_code == 200

            clock[0] += 7200 + 61
            rate_limit._CLEANUP_COUNTER = 499
            for _ in range(8):
                res = await client.post("/api/thoughts/synthesize", json=payload)
                assert res.status_code == 200

            clock[0] += 61
            res = await client.post("/api/thoughts/synthesize", json=payload)
            assert res.status_code == 429
            assert int(res.headers["Retry-After"]) > 3600
            assert len(calls) == 41
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_thought_create_rate_limit(monkeypatch):
    user = _make_profile()
    monkeypatch.setattr(thoughts_api, "calcular_embedding", lambda _text: None)
    try:
        app.dependency_overrides[get_current_user] = lambda: user
        app.dependency_overrides[get_db] = lambda: _FakeDB([])
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            for _ in range(10):
                res = await client.post("/api/thoughts", json={"original_thought": "hello"})
                assert res.status_code == 201
            res = await client.post("/api/thoughts", json={"original_thought": "hello"})
            assert res.status_code == 429
            assert "Retry-After" in res.headers
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()


def test_sql_migrations_rls_and_idempotency():
    db_dir = Path(__file__).resolve().parents[2] / "database"

    rls_sql = (db_dir / "07_rls_and_indexes.sql").read_text(encoding="utf-8")
    upgrades_sql = (db_dir / "03_upgrades.sql").read_text(encoding="utf-8")

    tables = [
        "profiles",
        "thoughts",
        "daily_reflections",
        "idea_dataset",
        "sparks",
        "bounces",
        "neurons",
        "follows",
        "direct_messages",
        "neuron_sparks",
    ]
    for table in tables:
        assert re.search(
            rf"ALTER\s+TABLE\s+public\.{table}\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY\s*;",
            rls_sql,
            re.IGNORECASE,
        ), f"Missing RLS for {table}"

    non_comment_sql = "\n".join(
        line for line in rls_sql.splitlines()
        if not line.lstrip().startswith("--")
    ).upper()
    assert "FORCE ROW LEVEL SECURITY" not in non_comment_sql
    assert "CREATE POLICY" not in non_comment_sql
    assert "CREATE UNIQUE INDEX" not in non_comment_sql

    create_index_statements = re.findall(
        r"CREATE\s+(?:UNIQUE\s+)?INDEX\b[^;]*;",
        non_comment_sql,
    )
    assert create_index_statements
    for statement in create_index_statements:
        assert "IF NOT EXISTS" in statement

    assert "WHERE NOT EXISTS" in upgrades_sql
    assert "'El mito de la bandeja de entrada en cero'" in upgrades_sql
    assert "'Ask better questions first'" in upgrades_sql
    values_block = upgrades_sql.split("FROM (VALUES", 1)[1].split(") AS v(", 1)[0]
    assert len(re.findall(r"^\s*\(", values_block, re.MULTILINE)) == 18


def test_sql_migration_08_rls_and_indexes():
    sql = (Path(__file__).resolve().parents[2] / "database/08_safety_and_feedback.sql").read_text(encoding="utf-8")
    for table in ("user_relations", "content_reports", "feedback_messages"):
        assert re.search(
            rf"ALTER\s+TABLE\s+public\.{table}\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY\s*;",
            sql,
            re.IGNORECASE,
        ), f"Missing RLS for {table}"
    non_comment = "\n".join(line for line in sql.splitlines() if not line.lstrip().startswith("--")).upper()
    assert "FORCE ROW LEVEL SECURITY" not in non_comment
    assert "CREATE POLICY" not in non_comment
    indexes = re.findall(r"CREATE\s+(?:UNIQUE\s+)?INDEX\b[^;]*;", non_comment)
    assert len(indexes) == 7
    for stmt in indexes:
        assert "IF NOT EXISTS" in stmt


@pytest.mark.asyncio
async def test_safety_relations_auth_and_self_guard():
    user = _make_profile()
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            r_unauth = await client.post(f"/api/safety/users/{uuid.uuid4()}/block")
            assert r_unauth.status_code == 401

            app.dependency_overrides[get_current_user] = lambda: user
            app.dependency_overrides[get_db] = lambda: _FakeDB([])
            r_self_block = await client.post(f"/api/safety/users/{user.id}/block")
            assert r_self_block.status_code == 400
            r_self_mute = await client.post(f"/api/safety/users/{user.id}/mute")
            assert r_self_mute.status_code == 400
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_dm_and_feed_respect_user_blocks():
    from app.core.security import get_optional_user

    sender = _make_profile()
    receiver = _make_profile()
    statements = []
    try:
        app.dependency_overrides[get_current_user] = lambda: sender
        app.dependency_overrides[get_optional_user] = lambda: sender
        app.dependency_overrides[get_db] = lambda: _FakeDB([_FakeResult(scalar=receiver), _FakeResult(scalar=uuid.uuid4())])
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res_dm = await client.post("/api/messages", json={"receiver_id": str(receiver.id), "content": "hola"})
            assert res_dm.status_code == 403

            app.dependency_overrides[get_db] = lambda: _CapturingDB([_AllResult([])], statements)
            res_feed = await client.get("/api/thoughts")
            assert res_feed.status_code == 200
        sql = " ".join(str(statements[0].compile(dialect=postgresql.dialect())).split()).lower()
        assert "user_relations" in sql
        assert "not in" in sql
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_reports_auth_anonymity_and_duplicates():
    reporter = _make_profile()
    thought_id = uuid.uuid4()
    payload = {"target_type": "thought", "target_id": str(thought_id), "reason": "spam", "details": "link spam"}
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            assert (await client.post("/api/reports", json=payload)).status_code == 401

            app.dependency_overrides[get_current_user] = lambda: reporter
            app.dependency_overrides[get_db] = lambda: _FakeDB([])
            r_self = await client.post("/api/reports", json={"target_type": "user", "target_id": str(reporter.id), "reason": "other"})
            assert r_self.status_code == 400

            app.dependency_overrides[get_db] = lambda: _FakeDB([_FakeResult(scalar=thought_id), _FakeResult(scalar=None)])
            r_ok = await client.post("/api/reports", json=payload)
            assert r_ok.status_code == 201
            assert set(r_ok.json().keys()) == {"id", "status"}

            app.dependency_overrides[get_db] = lambda: _FakeDB([_FakeResult(scalar=thought_id), _FakeResult(scalar=uuid.uuid4())])
            r_dup = await client.post("/api/reports", json=payload)
            assert r_dup.status_code == 409
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_feedback_guest_validation_and_rate_limit():
    valid = {"category": "idea", "subject": "Dark mode", "message": "Love the calm feed design.", "contact_email": "", "lang": "en"}
    try:
        app.dependency_overrides[get_db] = lambda: _FakeDB([])
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            r_short = await client.post("/api/feedback", json={**valid, "message": "   "})
            assert r_short.status_code == 422
            r_bad_email = await client.post("/api/feedback", json={**valid, "contact_email": "not-an-email"})
            assert r_bad_email.status_code == 422

            headers = {"cf-connecting-ip": "203.0.113.55"}
            for _ in range(5):
                r = await client.post("/api/feedback", json=valid, headers=headers)
                assert r.status_code == 201
                assert set(r.json().keys()) == {"id", "status"}
            r_lim = await client.post("/api/feedback", json=valid, headers=headers)
            assert r_lim.status_code == 429
            assert "Retry-After" in r_lim.headers
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()
