import secrets
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, HttpUrl

from .redis_client import (
    save_code,
    get_url
)

app = FastAPI()

class ShortenRequest(BaseModel):
    url: HttpUrl


@app.post("/shorten")
async def shorten_url(request: ShortenRequest, fastapi_req: Request):
    code = secrets.token_urlsafe(4)
    save_code(code, str(request.url))
    base_url = str(fastapi_req.base_url)
    return {
        "code": code,
        "short_url": f"{base_url}{code}",
        "original_url": str(request.url)
    }

@app.get("/{code}")
async def redirect_to_url(code: str):
    url = get_url(code)
    if not url:
        raise HTTPException(
            status_code=404, 
            detail="The provided code does not exist or has expired."
        )
    return RedirectResponse(url=url, status_code=307)

@app.get(("/healthz"))
async def health_check():
    return {"status": "ok"}