import html
import logging
import httpx
from app.core.config import settings

logger = logging.getLogger(__name__)
EMAIL_TIMEOUT_SECONDS = 10.0


def is_email_enabled() -> bool:
    provider = settings.EMAIL_PROVIDER.strip().lower()
    sender = settings.EMAIL_FROM.strip()
    if not sender:
        return False
    if provider == "resend":
        return bool(settings.RESEND_API_KEY.strip())
    if provider == "brevo":
        return bool(settings.BREVO_API_KEY.strip())
    return False


def get_frontend_app_url() -> str:
    explicit = settings.FRONTEND_APP_URL.strip().rstrip("/")
    if explicit:
        return explicit
    first_origin = settings.FRONTEND_ORIGIN.split(",")[0].strip().rstrip("/")
    return first_origin or "http://localhost:5173"


async def send_transactional_email(to_email: str, subject: str, html_body: str, text_body: str) -> bool:
    provider = settings.EMAIL_PROVIDER.strip().lower()
    sender_email = settings.EMAIL_FROM.strip()
    sender_name = settings.EMAIL_FROM_NAME.strip() or "Think it"

    if not is_email_enabled():
        logger.info("Email delivery not configured; skipped transactional email.")
        return False

    try:
        async with httpx.AsyncClient(timeout=EMAIL_TIMEOUT_SECONDS) as client:
            if provider == "resend":
                res = await client.post(
                    "https://api.resend.com/emails",
                    headers={"Authorization": f"Bearer {settings.RESEND_API_KEY.strip()}"},
                    json={
                        "from": f"{sender_name} <{sender_email}>",
                        "to": [to_email],
                        "subject": subject,
                        "html": html_body,
                        "text": text_body,
                    },
                )
            elif provider == "brevo":
                res = await client.post(
                    "https://api.brevo.com/v3/smtp/email",
                    headers={"api-key": settings.BREVO_API_KEY.strip(), "Accept": "application/json"},
                    json={
                        "sender": {"name": sender_name, "email": sender_email},
                        "to": [{"email": to_email}],
                        "subject": subject,
                        "htmlContent": html_body,
                        "textContent": text_body,
                    },
                )
            else:
                return False

        if 200 <= res.status_code < 300:
            return True
        logger.warning("Email provider %s returned status %s.", provider, res.status_code)
        return False
    except httpx.HTTPError as exc:
        logger.warning("Email provider %s request failed: %s", provider, exc.__class__.__name__)
        return False


def build_verification_email(link: str, lang: str = "es") -> tuple[str, str, str]:
    safe_link = html.escape(link, quote=True)
    if lang == "en":
        subject = "Confirm your Think it email"
        text = f"Welcome to Think it.\n\nConfirm your email within 24 hours:\n{link}\n\nIf you did not request this, you can ignore this message."
        body = (
            "<p>Welcome to <strong>Think it</strong>.</p>"
            f'<p><a href="{safe_link}">Confirm my email</a> (link valid for 24 hours).</p>'
            "<p>If you did not create an account, you can safely ignore this email.</p>"
        )
        return subject, body, text
    subject = "Confirma tu correo en Think it"
    text = f"Bienvenido a Think it.\n\nConfirma tu correo en las próximas 24 horas:\n{link}\n\nSi no creaste esta cuenta, ignora este mensaje."
    body = (
        "<p>Bienvenido a <strong>Think it</strong>.</p>"
        f'<p><a href="{safe_link}">Confirmar mi correo</a> (enlace válido por 24 horas).</p>'
        "<p>Si no creaste esta cuenta, puedes ignorar este mensaje.</p>"
    )
    return subject, body, text


def build_reset_email(link: str, lang: str = "es") -> tuple[str, str, str]:
    safe_link = html.escape(link, quote=True)
    if lang == "en":
        subject = "Reset your Think it password"
        text = f"We received a password reset request.\n\nUse this link within 30 minutes:\n{link}\n\nIf you did not request this, ignore this email."
        body = (
            "<p>We received a request to reset your <strong>Think it</strong> password.</p>"
            f'<p><a href="{safe_link}">Reset password</a> (link valid for 30 minutes).</p>'
            "<p>If you did not request this, you can safely ignore this email.</p>"
        )
        return subject, body, text
    subject = "Restablece tu contraseña en Think it"
    text = f"Recibimos una solicitud para restablecer tu contraseña.\n\nUsa este enlace en los próximos 30 minutos:\n{link}\n\nSi no lo solicitaste, ignora este mensaje."
    body = (
        "<p>Recibimos una solicitud para restablecer tu contraseña en <strong>Think it</strong>.</p>"
        f'<p><a href="{safe_link}">Restablecer contraseña</a> (enlace válido por 30 minutos).</p>'
        "<p>Si no lo solicitaste, puedes ignorar este mensaje.</p>"
    )
    return subject, body, text


def build_existing_account_notice(login_url: str, lang: str = "es") -> tuple[str, str, str]:
    safe_url = html.escape(login_url, quote=True)
    if lang == "en":
        subject = "Sign-up attempt on Think it"
        text = f"Someone tried to register with this email on Think it. Your account is safe. Sign in or reset your password at:\n{login_url}"
        body = (
            "<p>Someone tried to register with this email on <strong>Think it</strong>. Your existing account was not modified.</p>"
            f'<p>If it was you, <a href="{safe_url}">sign in or reset your password</a>.</p>'
        )
        return subject, body, text
    subject = "Intento de registro en Think it"
    text = f"Alguien intentó registrarse con este correo en Think it. Tu cuenta sigue segura. Inicia sesión o recupera tu clave en:\n{login_url}"
    body = (
        "<p>Alguien intentó registrarse con este correo en <strong>Think it</strong>. Tu cuenta existente no se modificó.</p>"
        f'<p>Si fuiste tú, <a href="{safe_url}">inicia sesión o restablece tu contraseña</a>.</p>'
    )
    return subject, body, text
