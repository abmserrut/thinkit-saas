"""In-memory sliding-window rate limiting.

Single-worker only; counters reset whenever Render restarts the service.
"""
import time
from collections import defaultdict, deque

from fastapi import Depends, HTTPException, Request, status

from app.core.security import get_current_user
from app.models.models import Profile

_BUCKETS: dict[str, deque[float]] = defaultdict(deque)
_BUCKET_WINDOWS: dict[str, int] = {}
_CLEANUP_COUNTER = 0


def _get_client_ip(request: Request) -> str:
    cf_ip = request.headers.get("cf-connecting-ip")
    if cf_ip:
        return cf_ip.strip()
    xff = request.headers.get("x-forwarded-for")
    if xff:
        return xff.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _enforce_limit(key: str, max_requests: int, window_seconds: int) -> None:
    global _CLEANUP_COUNTER
    now = time.monotonic()
    q = _BUCKETS[key]
    _BUCKET_WINDOWS[key] = window_seconds

    cutoff = now - window_seconds
    while q and q[0] <= cutoff:
        q.popleft()

    if len(q) >= max_requests:
        retry_after = max(1, int(window_seconds - (now - q[0])))
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Demasiadas solicitudes seguidas. Intenta de nuevo en {retry_after}s.",
            headers={"Retry-After": str(retry_after)},
        )

    q.append(now)

    _CLEANUP_COUNTER += 1
    if _CLEANUP_COUNTER >= 500:
        _CLEANUP_COUNTER = 0
        stale_keys = [
            k
            for k, vals in _BUCKETS.items()
            if not vals or vals[-1] < now - max(3600, _BUCKET_WINDOWS.get(k, 3600))
        ]
        for k in stale_keys:
            _BUCKETS.pop(k, None)
            _BUCKET_WINDOWS.pop(k, None)


def rate_limit(scope: str, max_requests: int, window_seconds: int):
    async def _dependency(request: Request) -> None:
        ip = _get_client_ip(request)
        _enforce_limit(f"{scope}:{ip}", max_requests, window_seconds)

    return _dependency


def user_rate_limit(scope: str, max_requests: int, window_seconds: int):
    async def _dependency(current_user: Profile = Depends(get_current_user)) -> None:
        _enforce_limit(f"{scope}:user:{current_user.id}", max_requests, window_seconds)

    return _dependency


def reset_rate_limits() -> None:
    global _CLEANUP_COUNTER
    _BUCKETS.clear()
    _BUCKET_WINDOWS.clear()
    _CLEANUP_COUNTER = 0
