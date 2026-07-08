import httpx
import config

AUTHORIZE_URL = "https://github.com/login/oauth/authorize"
TOKEN_URL = "https://github.com/login/oauth/access_token"
USER_API_URL = "https://api.github.com/user"
EMAILS_API_URL = "https://api.github.com/user/emails"


def build_authorize_url(state: str) -> str:
    params = (
        f"client_id={config.GITHUB_CLIENT_ID}"
        f"&redirect_uri={config.GITHUB_OAUTH_REDIRECT_URI}"
        f"&scope=read:user user:email"
        f"&state={state}"
    )
    return f"{AUTHORIZE_URL}?{params}"


async def exchange_code_for_token(code: str) -> str:
    async with httpx.AsyncClient(timeout=15.0) as client:
        response = await client.post(
            TOKEN_URL,
            headers={"Accept": "application/json"},
            data={
                "client_id": config.GITHUB_CLIENT_ID,
                "client_secret": config.GITHUB_CLIENT_SECRET,
                "code": code,
                "redirect_uri": config.GITHUB_OAUTH_REDIRECT_URI,
            },
        )
    data = response.json()
    if "access_token" not in data:
        raise ValueError(f"GitHub OAuth token exchange failed: {data}")
    return data["access_token"]


async def fetch_github_profile(access_token: str) -> dict:
    headers = {"Authorization": f"Bearer {access_token}", "Accept": "application/vnd.github+json"}
    async with httpx.AsyncClient(timeout=15.0) as client:
        user_resp = await client.get(USER_API_URL, headers=headers)
        user_resp.raise_for_status()
        user = user_resp.json()

        email = user.get("email")
        if not email:
            emails_resp = await client.get(EMAILS_API_URL, headers=headers)
            if emails_resp.status_code == 200:
                emails = emails_resp.json()
                primary = next((e for e in emails if e.get("primary")), None)
                email = (primary or (emails[0] if emails else {})).get("email")

    return {
        "github_id": str(user["id"]),
        "github_username": user.get("login"),
        "email": email,
        "avatar_url": user.get("avatar_url"),
    }
