import redis
import os

REDIS_HOST = os.getenv("REDIS_HOST", "localhost")
REDIS_PORT = int(os.getenv("REDIS_PORT", 6379))
REDIS_DB = int(os.getenv("REDIS_DB", 0))

r = redis.Redis(
    host=REDIS_HOST, 
    port=REDIS_PORT, 
    db=REDIS_DB, 
    decode_responses=True
)


def save_code(code: str, url: str, ttl: int = 60 * 60 * 24 * 2):
    return r.set(code, url, ex=ttl)

def get_url(code: str):
    return r.get(code)