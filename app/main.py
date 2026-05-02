import secrets
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, RedirectResponse
from pydantic import BaseModel, HttpUrl
from fastapi.staticfiles import StaticFiles

from .redis_client import (
    save_code,
    get_url
)

app = FastAPI()

app.mount("/static", StaticFiles(directory="app/static"), name="static")

class ShortenRequest(BaseModel):
    url: HttpUrl

@app.get("/")
def root():
    return FileResponse("app/static/index.html")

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