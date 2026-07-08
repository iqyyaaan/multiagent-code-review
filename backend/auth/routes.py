import hashlib
import time
import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import RedirectResponse
import database
import config
from auth import security, email as email_service, github_oauth
from auth.schemas import (
    SignupRequest, LoginRequest, ForgotPasswordRequest, ResetPasswordRequest,
    ResendVerificationRequest, RefreshRequest, LogoutRequest, UserOut, TokenResponse,
)
from auth.dependencies import get_current_user

router = APIRouter(prefix="/auth", tags=["auth"])


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _issue_tokens(user: dict) -> TokenResponse:
    access_token = security.create_access_token(user["id"])
    refresh_token = security.create_refresh_token(user["id"])
    expires_at = time.time() + config.JWT_REFRESH_EXPIRE_DAYS * 24 * 3600
    database.store_refresh_token(user["id"], _hash_token(refresh_token), expires_at)
    return TokenResponse(access_token=access_token, refresh_token=refresh_token, user=UserOut(**user))


@router.post("/signup", response_model=TokenResponse)
async def signup(request: SignupRequest):
    if database.get_user_by_email(request.email):
        raise HTTPException(status_code=400, detail="An account with this email already exists")

    user = database.create_user(
        email=request.email,
        password_hash=security.hash_password(request.password),
    )

    verify_token = security.create_email_verify_token(user["id"])
    email_service.send_verification_email(user["email"], verify_token)

    return _issue_tokens(user)


@router.post("/login", response_model=TokenResponse)
async def login(request: LoginRequest):
    user = database.get_user_by_email(request.email)
    if not user or not user.get("password_hash"):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not security.verify_password(request.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    return _issue_tokens(user)


@router.post("/refresh", response_model=TokenResponse)
async def refresh(request: RefreshRequest):
    try:
        payload = security.decode_token(request.refresh_token, expected_purpose="refresh")
    except (jwt.PyJWTError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token")

    token_hash = _hash_token(request.refresh_token)
    if not database.is_refresh_token_valid(token_hash):
        raise HTTPException(status_code=401, detail="Refresh token has been revoked")

    user = database.get_user_by_id(int(payload["sub"]))
    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    database.revoke_refresh_token(token_hash)
    return _issue_tokens(user)


@router.post("/logout")
async def logout(request: LogoutRequest):
    database.revoke_refresh_token(_hash_token(request.refresh_token))
    return {"status": "logged_out"}


@router.get("/verify-email")
async def verify_email(token: str):
    try:
        payload = security.decode_token(token, expected_purpose="email_verify")
    except (jwt.PyJWTError, ValueError):
        raise HTTPException(status_code=400, detail="Invalid or expired verification link")

    user = database.get_user_by_id(int(payload["sub"]))
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    database.verify_user_email(user["id"])
    return {"status": "verified"}


@router.post("/resend-verification")
async def resend_verification(request: ResendVerificationRequest):
    user = database.get_user_by_email(request.email)
    if user and not user["is_verified"]:
        verify_token = security.create_email_verify_token(user["id"])
        email_service.send_verification_email(user["email"], verify_token)
    return {"status": "ok", "message": "If that account exists, a verification email has been sent."}


@router.post("/forgot-password")
async def forgot_password(request: ForgotPasswordRequest):
    user = database.get_user_by_email(request.email)
    if user and user.get("password_hash"):
        reset_token = security.create_password_reset_token(user["id"])
        email_service.send_reset_email(user["email"], reset_token)
    return {"status": "ok", "message": "If that account exists, a password reset email has been sent."}


@router.post("/reset-password")
async def reset_password(request: ResetPasswordRequest):
    try:
        payload = security.decode_token(request.token, expected_purpose="password_reset")
    except (jwt.PyJWTError, ValueError):
        raise HTTPException(status_code=400, detail="Invalid or expired reset link")

    user_id = int(payload["sub"])
    if not database.get_user_by_id(user_id):
        raise HTTPException(status_code=404, detail="User not found")

    database.update_password(user_id, security.hash_password(request.new_password))
    database.revoke_all_refresh_tokens_for_user(user_id)
    return {"status": "password_reset"}


@router.get("/me", response_model=UserOut)
async def me(current_user: dict = Depends(get_current_user)):
    return UserOut(**current_user)


@router.get("/github/login")
async def github_login():
    if not config.GITHUB_CLIENT_ID:
        raise HTTPException(status_code=503, detail="GitHub OAuth is not configured on this server")
    state = jwt.encode(
        {"purpose": "oauth_state", "exp": int(time.time()) + 600},
        config.JWT_SECRET, algorithm=config.JWT_ALGORITHM,
    )
    return RedirectResponse(github_oauth.build_authorize_url(state))


@router.get("/github/callback")
async def github_callback(code: str, state: str):
    try:
        payload = jwt.decode(state, config.JWT_SECRET, algorithms=[config.JWT_ALGORITHM])
        if payload.get("purpose") != "oauth_state":
            raise ValueError("bad state purpose")
    except (jwt.PyJWTError, ValueError):
        raise HTTPException(status_code=400, detail="Invalid OAuth state")

    try:
        access_token = await github_oauth.exchange_code_for_token(code)
        profile = await github_oauth.fetch_github_profile(access_token)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"GitHub OAuth failed: {e}")

    user = database.get_user_by_github_id(profile["github_id"])
    if not user and profile.get("email"):
        existing = database.get_user_by_email(profile["email"])
        if existing:
            database.link_github_account(existing["id"], profile["github_id"], profile["github_username"], profile["avatar_url"])
            user = database.get_user_by_id(existing["id"])

    if not user:
        user = database.create_user(
            email=profile.get("email") or f"{profile['github_username']}@users.noreply.github.com",
            password_hash=None,
            github_id=profile["github_id"],
            github_username=profile["github_username"],
            avatar_url=profile["avatar_url"],
            is_verified=True,
        )

    tokens = _issue_tokens(user)
    redirect_url = (
        f"{config.FRONTEND_URL}/auth/callback"
        f"#access_token={tokens.access_token}&refresh_token={tokens.refresh_token}"
    )
    return RedirectResponse(redirect_url)
