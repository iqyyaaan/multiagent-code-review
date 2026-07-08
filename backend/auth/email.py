import smtplib
from email.message import EmailMessage
import config


def _send(to_email: str, subject: str, body: str) -> None:
    if not config.SMTP_HOST:
        print(f"[DEV EMAIL] To: {to_email}\n[DEV EMAIL] Subject: {subject}\n[DEV EMAIL] Body:\n{body}\n")
        return

    msg = EmailMessage()
    msg["From"] = config.SMTP_FROM
    msg["To"] = to_email
    msg["Subject"] = subject
    msg.set_content(body)

    try:
        with smtplib.SMTP(config.SMTP_HOST, config.SMTP_PORT, timeout=10) as server:
            server.starttls()
            if config.SMTP_USER:
                server.login(config.SMTP_USER, config.SMTP_PASS)
            server.send_message(msg)
    except Exception as e:
        print(f"Warning: failed to send email to {to_email}: {e}")
        print(f"[DEV EMAIL FALLBACK] Subject: {subject}\nBody:\n{body}\n")


def send_verification_email(to_email: str, token: str) -> None:
    link = f"{config.FRONTEND_URL}/verify-email?token={token}"
    _send(
        to_email,
        "Verify your email — Multi-Agent Code Reviewer",
        f"Welcome! Please verify your email by visiting the link below:\n\n{link}\n\n"
        f"This link expires in {config.EMAIL_TOKEN_EXPIRE_HOURS} hours.",
    )


def send_reset_email(to_email: str, token: str) -> None:
    link = f"{config.FRONTEND_URL}/reset-password?token={token}"
    _send(
        to_email,
        "Reset your password — Multi-Agent Code Reviewer",
        f"We received a request to reset your password. Visit the link below to choose a new one:\n\n{link}\n\n"
        f"This link expires in {config.RESET_TOKEN_EXPIRE_MIN} minutes. If you didn't request this, ignore this email.",
    )
