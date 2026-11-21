import time
from collections import defaultdict, deque
from fastapi import HTTPException, Request, status

_BUCKETS: dict[str, deque[float]] = defaultdict(deque)
_CLEANUP_COUNTER = 0


def _get_client_ip(request: Request) -> str:
    cf_ip = request.headers.get("cf-connecting-ip")
    if cf_ip:
        return cf_ip.strip()
    xff = request.headers.get("x-forwarded-for")
    if xff:
        return xff.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def rate_limit(scope: str, max_requests: int, window_seconds: int):
    async def _dependency(request: Request) -> None:
        global _CLEANUP_COUNTER
        now = time.monotonic()
        ip = _get_client_ip(request)
        key = f"{scope}:{ip}"
        q = _BUCKETS[key]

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
            stale_keys = [k for k, vals in _BUCKETS.items() if not vals or vals[-1] < now - 3600]
            for k in stale_keys:
                _BUCKETS.pop(k, None)

    return _dependency
