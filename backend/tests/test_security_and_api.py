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
from app.core.security import get_current_user, get_optional_user, hash_password, verify_password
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
        "vbscript:msgbox(1)",
        "data:text/html,<script>alert(1)</script>",
        "data:image/svg+xml;utf8,<svg onload=alert(1)></svg>",
        "data:image/svg+xml;utf8,<svg viewBox='0 0 10 10'></svg>",
        "data:image/svg+xml;utf8,%3Csvg%20onload=alert(1)%3E",
        "data:image/svg+xml;utf8,<svg><animate onbegin=alert(1)/></svg>",
        "data:image/svg+xml;base64,PHN2Zz4=",
        "/avatars/evil.svg",
        "/uploads/../etc/passwd",
        "/uploads//evil.png",
        "https://user:pass@example.com/a.png",
        "data:image/png;base64,not valid!",
        "https://example.com/a.png\nX-Test: 1",
    ]:
        with pytest.raises(ValidationError):
            ProfileUpdate(avatar_url=bad_url)

    with pytest.raises(ValidationError):
        ProfileUpdate(cover_url="/avatars/mr-neurona.svg")

    with pytest.raises(ValidationError):
        ThoughtCreate(original_thought="ok", image_url="/avatars/mr-neurona.svg")

    assert ProfileUpdate(avatar_url="/avatars/mr-neurona.svg").avatar_url == "/avatars/mr-neurona.svg"
    assert ProfileUpdate(avatar_url="").avatar_url == ""
    assert ProfileUpdate(avatar_url="/uploads/sample_1.webp").avatar_url == "/uploads/sample_1.webp"
    assert ProfileUpdate(avatar_url="https://example.supabase.co/storage/v1/object/public/x.webp").avatar_url.startswith("https://")
    assert ProfileUpdate(avatar_url="data:image/png;base64,iVBORw0KGgo=").avatar_url == "data:image/png;base64,iVBORw0KGgo="
    assert ThoughtCreate(original_thought="ok", image_url="/uploads/pic.webp").image_url == "/uploads/pic.webp"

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
    async def _no_embedding(_text: str):
        return None

    monkeypatch.setattr(thoughts_api, "calcular_embedding_async", _no_embedding)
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


def test_argon2id_hashing_and_legacy_bcrypt_rehash():
    from pwdlib.hashers.bcrypt import BcryptHasher
    from app.core.security import verify_and_update_password

    new_hash = hash_password("ClaveSegura123!")
    assert new_hash.startswith("$argon2id$")

    legacy_bcrypt = BcryptHasher().hash("ClaveSegura123!")
    assert legacy_bcrypt.startswith("$2")
    ok, upgraded = verify_and_update_password("ClaveSegura123!", legacy_bcrypt)
    assert ok is True
    assert upgraded is not None and upgraded.startswith("$argon2id$")

    assert verify_and_update_password("ClaveSegura123!", "not-a-valid-hash") == (False, None)
    assert verify_and_update_password("ClaveSegura123!", "") == (False, None)


def test_sql_migration_09_rls_and_indexes():
    sql = (Path(__file__).resolve().parents[2] / "database/09_auth_tokens_and_verification.sql").read_text(encoding="utf-8")
    assert "ADD COLUMN IF NOT EXISTS email_verified boolean NOT NULL DEFAULT true" in sql
    assert "CREATE TABLE IF NOT EXISTS public.auth_tokens" in sql
    assert "token_hash text UNIQUE NOT NULL" in sql
    assert "ALTER TABLE public.auth_tokens ENABLE ROW LEVEL SECURITY;" in sql
    assert "FORCE ROW LEVEL SECURITY" not in sql
    assert "CREATE POLICY" not in sql
    assert "REVOKE ALL ON TABLE public.auth_tokens" in sql
    assert sql.count("CREATE INDEX IF NOT EXISTS") == 2


@pytest.mark.asyncio
async def test_auth_capabilities_and_unconfigured_forgot_password(monkeypatch):
    monkeypatch.setattr(settings, "EMAIL_PROVIDER", "console")
    monkeypatch.setattr(settings, "EMAIL_FROM", "")
    try:
        app.dependency_overrides[get_db] = lambda: _FakeDB([])
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            cap = await client.get("/api/auth/capabilities")
            assert cap.status_code == 200
            assert cap.json() == {"email_enabled": False}

            r_forgot = await client.post("/api/auth/forgot-password", json={"email": "a@example.com", "lang": "es"})
            assert r_forgot.status_code == 503

            r_resend = await client.post("/api/auth/resend-verification", json={"email": "a@example.com", "lang": "es"})
            assert r_resend.status_code == 503
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_register_hides_email_existence_when_email_enabled(monkeypatch):
    from app.api import auth as auth_api

    sent = []

    async def _fake_send(to_email, subject, html_body, text_body):
        sent.append((to_email, subject))
        return True

    monkeypatch.setattr(settings, "EMAIL_PROVIDER", "resend")
    monkeypatch.setattr(settings, "RESEND_API_KEY", "re_test_key")
    monkeypatch.setattr(settings, "EMAIL_FROM", "no-reply@example.com")
    monkeypatch.setattr(auth_api, "send_transactional_email", _fake_send)

    existing = _make_profile()
    base = {"password": "ValidPass123!", "username": "freehandle", "full_name": "Test User", "lang": "en"}
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            app.dependency_overrides[get_db] = lambda: _FakeDB([_FakeResult(scalar=uuid.uuid4())])
            r_handle = await client.post("/api/auth/register", json={**base, "email": "new@example.com"})
            assert r_handle.status_code == 409

            app.dependency_overrides[get_db] = lambda: _FakeDB([_FakeResult(scalar=None), _FakeResult(scalar=existing)])
            r_existing = await client.post("/api/auth/register", json={**base, "email": existing.email})
            assert r_existing.status_code == 202

            app.dependency_overrides[get_db] = lambda: _FakeDB([_FakeResult(scalar=None), _FakeResult(scalar=None), _FakeResult()])
            r_new = await client.post("/api/auth/register", json={**base, "email": "fresh@example.com"})
            assert r_new.status_code == 202

            assert r_existing.json() == r_new.json()
            assert r_new.json()["requires_verification"] is True
            assert "access_token" not in r_new.json()
            assert len(sent) == 2
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_forgot_and_reset_password_flow(monkeypatch):
    from app.api import auth as auth_api
    from app.core.security import hash_auth_token
    from app.models.models import AuthToken

    sent = []

    async def _fake_send(to_email, subject, html_body, text_body):
        sent.append((to_email, subject))
        return True

    monkeypatch.setattr(settings, "EMAIL_PROVIDER", "brevo")
    monkeypatch.setattr(settings, "BREVO_API_KEY", "xkeysib_test")
    monkeypatch.setattr(settings, "EMAIL_FROM", "no-reply@example.com")
    monkeypatch.setattr(auth_api, "send_transactional_email", _fake_send)

    user = _make_profile()
    user.email_verified = False
    old_hash = user.password_hash
    raw_token = "r" * 32
    token_row = AuthToken(
        id=uuid.uuid4(),
        user_id=user.id,
        purpose="password_reset",
        token_hash=hash_auth_token(raw_token),
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=15),
    )
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            app.dependency_overrides[get_db] = lambda: _FakeDB([_FakeResult(scalar=None)])
            assert (await client.post("/api/auth/forgot-password", json={"email": "nobody@example.com"})).status_code == 200
            assert len(sent) == 0

            app.dependency_overrides[get_db] = lambda: _FakeDB([_FakeResult(scalar=user), _FakeResult()])
            assert (await client.post("/api/auth/forgot-password", json={"email": user.email})).status_code == 200
            assert len(sent) == 1

            app.dependency_overrides[get_db] = lambda: _FakeDB([_FakeResult(scalar=None)])
            assert (await client.post("/api/auth/reset-password", json={"token": "x" * 32, "new_password": "NewPass1234!"})).status_code == 400

            app.dependency_overrides[get_db] = lambda: _FakeDB([_FakeResult(scalar=token_row), _FakeResult(scalar=user), _FakeResult()])
            r_ok = await client.post("/api/auth/reset-password", json={"token": raw_token, "new_password": "NewPass1234!"})
            assert r_ok.status_code == 200
            assert user.password_hash != old_hash
            assert user.password_hash.startswith("$argon2id$")
            assert user.email_verified is True
            assert verify_password("NewPass1234!", user.password_hash) is True
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_verify_email_flow_and_unverified_login_block(monkeypatch):
    from app.core.security import hash_auth_token
    from app.models.models import AuthToken

    monkeypatch.setattr(settings, "EMAIL_PROVIDER", "resend")
    monkeypatch.setattr(settings, "RESEND_API_KEY", "re_test_key")
    monkeypatch.setattr(settings, "EMAIL_FROM", "no-reply@example.com")

    user = _make_profile()
    user.email_verified = False
    raw_token = "v" * 32
    token_row = AuthToken(
        id=uuid.uuid4(),
        user_id=user.id,
        purpose="verify_email",
        token_hash=hash_auth_token(raw_token),
        expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
    )
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            app.dependency_overrides[get_db] = lambda: _FakeDB([_FakeResult(scalar=user)])
            r_login = await client.post("/api/auth/login", json={"email": user.email, "password": "ValidPass123!"})
            assert r_login.status_code == 403

            app.dependency_overrides[get_db] = lambda: _FakeDB([_FakeResult(scalar=token_row), _FakeResult(scalar=user), _FakeResult()])
            r_verify = await client.post("/api/auth/verify-email", json={"token": raw_token})
            assert r_verify.status_code == 200
            assert user.email_verified is True
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()


class _BatchResult:
    def __init__(self, rows=None):
        self._rows = list(rows or [])

    def all(self):
        return self._rows

    def scalars(self):
        return self

    def scalar(self):
        return self._rows[0] if self._rows else None

    def scalar_one_or_none(self):
        return self._rows[0] if self._rows else None


@pytest.mark.asyncio
async def test_serialize_thoughts_batch_avoids_n_plus_1():
    now = datetime.now(timezone.utc)
    authors = [_make_profile() for _ in range(10)]
    for a in authors:
        a.created_at = now
    items = []
    for i in range(20):
        author = authors[i % len(authors)]
        th = Thought(
            id=uuid.uuid4(),
            user_id=author.id,
            original_thought=f"Thought {i}",
            is_anonymous=False,
            is_private=False,
            is_archived=False,
            is_zero_rollo=False,
            created_at=now - timedelta(minutes=i),
        )
        items.append((th, author))

    statements = []
    db = _CapturingDB([_BatchResult([]) for _ in range(12)], statements)
    out = await thoughts_api._serialize_thoughts_batch(db, items, current_user=None)
    assert len(out) == 20
    assert len(statements) == 7


@pytest.mark.asyncio
async def test_get_conversation_returns_newest_in_chronological_order():
    from app.models.models import DirectMessage

    me = _make_profile()
    other = _make_profile()
    now = datetime.now(timezone.utc)
    m1 = DirectMessage(id=uuid.uuid4(), sender_id=me.id, receiver_id=other.id, content="first", is_read=True, created_at=now - timedelta(minutes=3))
    m2 = DirectMessage(id=uuid.uuid4(), sender_id=other.id, receiver_id=me.id, content="second", is_read=True, created_at=now - timedelta(minutes=2))
    m3 = DirectMessage(id=uuid.uuid4(), sender_id=me.id, receiver_id=other.id, content="third", is_read=False, created_at=now - timedelta(minutes=1))

    statements = []
    try:
        app.dependency_overrides[get_current_user] = lambda: me
        app.dependency_overrides[get_db] = lambda: _CapturingDB([_BatchResult([]), _BatchResult([m3, m2, m1])], statements)
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res = await client.get(f"/api/messages/{other.id}", params={"limit": 50})
            assert res.status_code == 200
            assert [m["content"] for m in res.json()] == ["first", "second", "third"]

        select_sql = " ".join(str(statements[1].compile(dialect=postgresql.dialect())).split()).lower()
        assert "order by direct_messages.created_at desc" in select_sql

        statements.clear()
        app.dependency_overrides[get_db] = lambda: _CapturingDB([_BatchResult([m1])], statements)
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res_old = await client.get(f"/api/messages/{other.id}", params={"before": m2.created_at.isoformat()})
            assert res_old.status_code == 200
            assert len(statements) == 1
            old_sql = " ".join(str(statements[0].compile(dialect=postgresql.dialect())).split()).lower()
            assert "direct_messages.created_at <" in old_sql
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_llm_service_groq_reasoning_params_and_ollama_errors(monkeypatch):
    import httpx as _httpx
    from fastapi import HTTPException
    from app.services import llm_service

    b_qwen: dict[str, object] = {}
    assert llm_service._apply_groq_reasoning_params(b_qwen, "qwen/qwen3.8-27b") == ["reasoning_format", "reasoning_effort"]
    assert b_qwen == {"reasoning_format": "hidden", "reasoning_effort": "none"}

    b_llama: dict[str, object] = {}
    assert llm_service._apply_groq_reasoning_params(b_llama, "llama-3.3-70b-versatile") == []
    assert b_llama == {}

    b_oss: dict[str, object] = {}
    assert llm_service._apply_groq_reasoning_params(b_oss, "openai/gpt-oss-120b") == ["include_reasoning"]
    assert b_oss == {"include_reasoning": False}

    class _FailClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, *args, **kwargs):
            raise _httpx.ConnectError("offline")

    monkeypatch.setattr(settings, "AI_PROVIDER", "ollama")
    monkeypatch.setattr(llm_service.httpx, "AsyncClient", _FailClient)
    with pytest.raises(HTTPException) as exc_info:
        await llm_service.synthesize_with_ollama("hola", None, None, "insight")
    assert exc_info.value.status_code == 504


@pytest.mark.asyncio
async def test_vector_service_lite_async_and_db_ssl(monkeypatch):
    from app.services.vector_service import calcular_embedding_async
    from app.core.database import _build_connect_args

    monkeypatch.setattr(settings, "EMBEDDING_PROVIDER", "lite")
    assert await calcular_embedding_async("hola mundo") is None

    assert _build_connect_args("require") == {"statement_cache_size": 0, "ssl": "require"}
    assert _build_connect_args("disable") == {"statement_cache_size": 0}
    assert _build_connect_args("false") == {"statement_cache_size": 0}


def test_hardening_settings_dockerfile_avatars_and_vercel_headers():
    import json
    from app.core.config import Settings
    from app.schemas.schemas import ALLOWED_BRAND_AVATAR_PATHS

    assert isinstance(settings.DISABLE_DOCS, bool)
    parsed = Settings(
        _env_file=None,
        DATABASE_URL="postgresql+asyncpg://u:p@localhost:5432/db",
        JWT_SECRET="x" * 32,
        DISABLE_DOCS="true",
    )
    assert parsed.DISABLE_DOCS is True

    repo_root = Path(__file__).resolve().parents[2]
    for rel_path in ALLOWED_BRAND_AVATAR_PATHS:
        svg_file = repo_root / "frontend/public" / rel_path.lstrip("/")
        assert svg_file.is_file(), f"Missing static avatar: {rel_path}"
        body = svg_file.read_text(encoding="utf-8").lower()
        assert "<script" not in body and "onload" not in body and "foreignobject" not in body

    dockerfile = (repo_root / "backend/Dockerfile").read_text(encoding="utf-8")
    assert "USER appuser" in dockerfile
    assert "uv sync --frozen --no-dev --no-install-project" in dockerfile

    vercel = json.loads((repo_root / "frontend/vercel.json").read_text(encoding="utf-8"))
    global_headers = {h["key"]: h["value"] for h in vercel["headers"][0]["headers"]}
    assert "default-src 'self'" in global_headers["Content-Security-Policy"]
    assert "script-src 'self'" in global_headers["Content-Security-Policy"]
    assert global_headers["X-Content-Type-Options"] == "nosniff"
    assert global_headers["X-Frame-Options"] == "DENY"
    assert global_headers["Referrer-Policy"] == "strict-origin-when-cross-origin"
    assert "microphone=(self)" in global_headers["Permissions-Policy"]


@pytest.mark.asyncio
async def test_demo_content_isolation_in_thoughts_thinkers_and_trends():
    statements: list = []

    def _override_db():
        return _CapturingDB([_BatchResult([])], statements)

    cases = [
        ("/api/thoughts", {}, "profiles.is_demo = false", False),
        ("/api/thoughts", {"demo_only": "true", "zero_rollo": "true"}, "profiles.is_demo = true", False),
        ("/api/thinkers", {}, "profiles.is_demo = false", False),
        ("/api/thinkers", {"demo_only": "true"}, "profiles.is_demo = true", False),
        ("/api/trends", {}, "profiles.is_demo = false", True),
    ]
    try:
        app.dependency_overrides[get_db] = _override_db
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            for path, params, expected_clause, require_join in cases:
                statements.clear()
                res = await client.get(path, params=params)
                assert res.status_code == 200, (path, params, res.text)
                assert len(statements) == 1, (path, params, len(statements))
                sql = " ".join(str(statements[0].compile(dialect=postgresql.dialect())).split()).lower()
                assert expected_clause in sql, (path, params, sql)
                if require_join:
                    assert "join profiles" in sql, (path, params, sql)
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_trends_filters_stopwords_and_returns_structured_counts():
    filled_rows = [
        ("Quiero llegar con algunos amigos a ver la realidad", "calma"),
        ("La realidad importa aunque algunos quieran llegar", "calma"),
        ("Would about something thinking maybe people", "calma"),
    ]
    try:
        app.dependency_overrides[get_db] = lambda: _FakeDB([_BatchResult(filled_rows)])
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res = await client.get("/api/trends")
            assert res.status_code == 200
            data = res.json()
            assert data[0]["tag"] == "#Realidad"
            assert data[0]["count"] == 2
            queries = {item["query"] for item in data}
            assert queries.isdisjoint({"llegar", "algunos", "about", "would", "people", "maybe"})

            app.dependency_overrides[get_db] = lambda: _FakeDB([_BatchResult([])])
            empty_res = await client.get("/api/trends")
            assert empty_res.status_code == 200
            assert empty_res.json()[0]["isFallback"] is True
            assert empty_res.json()[0]["count"] == 0
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_synthesize_passes_explicit_lang_strips_title_and_iso_joined(monkeypatch):
    from app.api.auth import serialize_profile
    from app.services import llm_service

    user = _make_profile()
    user.created_at = datetime(2026, 11, 1, 2, 0, tzinfo=timezone.utc)
    captured_langs: list[str | None] = []

    async def fake_synthesize(*_args, **kwargs):
        captured_langs.append(kwargs.get("lang"))
        return "ok"

    monkeypatch.setattr(thoughts_api, "synthesize_with_ollama", fake_synthesize)
    try:
        app.dependency_overrides[get_db] = lambda: _FakeDB([])
        app.dependency_overrides[get_current_user] = lambda: user
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            for lang_val in ("en", "es", None):
                body = {"thought": "Hola mundo", "cross_source": "src", "cross_quote": "quote", "format": "insight"}
                if lang_val is not None:
                    body["lang"] = lang_val
                res = await client.post("/api/thoughts/synthesize", json=body)
                assert res.status_code == 200
            bad = await client.post(
                "/api/thoughts/synthesize",
                json={"thought": "Hola", "cross_source": "src", "cross_quote": "quote", "lang": "fr"},
            )
            assert bad.status_code == 422
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()

    assert captured_langs == ["en", "es", None]
    assert llm_service._resolve_is_english("Quiero paz hoy", "en") is True
    assert llm_service._resolve_is_english("I feel calm today", "es") is False
    assert llm_service.strip_leading_lens_title("⚡ Perspective Spark:\nStay steady.") == "Stay steady."
    assert llm_service.strip_leading_lens_title("**⚖️ Contraste Crítico:** Otro ángulo.") == "Otro ángulo."
    assert llm_service.strip_leading_lens_title("⚡ Chispa de Perspectiva:") == "⚡ Chispa de Perspectiva:"
    assert serialize_profile(user)["joinedAt"] == "2026-11-01T02:00:00+00:00"


@pytest.mark.asyncio
async def test_deep_link_thought_and_handle_endpoints_enforce_visibility():
    statements: list = []
    viewer = _make_profile()
    tid = uuid.uuid4()

    def _override_db():
        return _CapturingDB([_BatchResult([])], statements)

    try:
        app.dependency_overrides[get_db] = _override_db
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            statements.clear()
            app.dependency_overrides[get_optional_user] = lambda: None
            empty_handle = await client.get("/api/users/by-handle/@@@")
            assert empty_handle.status_code == 404
            assert len(statements) == 0

            statements.clear()
            missing_handle = await client.get("/api/users/by-handle/@Alice_Dev")
            assert missing_handle.status_code == 404
            assert len(statements) == 1
            compiled_h = statements[0].compile(dialect=postgresql.dialect())
            sql_h = " ".join(str(compiled_h).split()).lower()
            flat_params = {
                str(v)
                for val in compiled_h.params.values()
                for v in (val if isinstance(val, (list, tuple, set)) else [val])
            }
            assert "lower(profiles.username)" in sql_h
            assert "alice_dev" in flat_params

            statements.clear()
            anon_thought = await client.get(f"/api/thoughts/{tid}")
            assert anon_thought.status_code == 404
            assert len(statements) == 1
            sql_anon = " ".join(str(statements[0].compile(dialect=postgresql.dialect())).split()).lower()
            assert "thoughts.is_archived = false" in sql_anon
            assert "thoughts.is_private = false" in sql_anon
            assert "user_relations" not in sql_anon

            statements.clear()
            app.dependency_overrides[get_optional_user] = lambda: viewer
            auth_thought = await client.get(f"/api/thoughts/{tid}")
            assert auth_thought.status_code == 404
            assert len(statements) == 1
            sql_auth = " ".join(str(statements[0].compile(dialect=postgresql.dialect())).split()).lower()
            assert "thoughts.is_archived = false" in sql_auth
            assert "thoughts.is_private = false or thoughts.user_id =" in sql_auth
            assert "user_relations" in sql_auth
            assert "not in" in sql_auth
    finally:
        rate_limit.reset_rate_limits()
        app.dependency_overrides.clear()
