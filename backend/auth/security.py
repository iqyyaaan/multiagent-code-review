import time
import uuid
import bcrypt
import jwt
import config

# bcrypt has a hard 72-byte input limit; truncate rather than error on long passwords.
_MAX_PASSWORD_BYTES = 72


def hash_password(password: str) -> str:
    encoded = password.encode("utf-8")[:_MAX_PASSWORD_BYTES]
    return bcrypt.hashpw(encoded, bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        encoded = password.encode("utf-8")[:_MAX_PASSWORD_BYTES]
        return bcrypt.checkpw(encoded, password_hash.encode("utf-8"))
    except Exception:
        return False


def _create_token(sub: int, purpose: str, expires_in_seconds: int, extra: dict | None = None) -> str:
    now = int(time.time())
    payload = {
        "sub": str(sub),
        "purpose": purpose,
        "iat": now,
        "exp": now + expires_in_seconds,
        "jti": uuid.uuid4().hex,
    }
    if extra:
        payload.update(extra)
    return jwt.encode(payload, config.JWT_SECRET, algorithm=config.JWT_ALGORITHM)


def create_access_token(user_id: int) -> str:
    return _create_token(user_id, "access", config.JWT_ACCESS_EXPIRE_MIN * 60)


def create_refresh_token(user_id: int) -> str:
    return _create_token(user_id, "refresh", config.JWT_REFRESH_EXPIRE_DAYS * 24 * 3600)


def create_email_verify_token(user_id: int) -> str:
    return _create_token(user_id, "email_verify", config.EMAIL_TOKEN_EXPIRE_HOURS * 3600)


def create_password_reset_token(user_id: int) -> str:
    return _create_token(user_id, "password_reset", config.RESET_TOKEN_EXPIRE_MIN * 60)


def decode_token(token: str, expected_purpose: str) -> dict:
    """Raises jwt.PyJWTError (or ValueError on purpose mismatch) if invalid."""
    payload = jwt.decode(token, config.JWT_SECRET, algorithms=[config.JWT_ALGORITHM])
    if payload.get("purpose") != expected_purpose:
        raise ValueError("Token purpose mismatch")
    return payload
