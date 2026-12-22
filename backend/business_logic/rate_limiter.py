from abc import ABC, abstractmethod
from collections import deque
import threading
import time

from business_logic.exceptions import RateLimitError


class IRateLimiter(ABC):
    """Abstraksi rate limiter agar implementasi memori dapat ditukar Redis."""

    @abstractmethod
    def check_and_record(self, key: str, limit: int, window_seconds: int) -> None:
        """Catat permintaan untuk `key` atau lempar RateLimitError jika melewati batas."""


class SlidingWindowRateLimiter(IRateLimiter):
    """In-memory sliding window rate limiter (thread-safe)."""

    def __init__(self, time_fn=time.monotonic):
        self._time_fn = time_fn
        self._buckets: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def check_and_record(self, key: str, limit: int, window_seconds: int) -> None:
        now = self._time_fn()
        cutoff = now - window_seconds
        with self._lock:
            bucket = self._buckets.setdefault(key, deque())
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= limit:
                raise RateLimitError(
                    "Terlalu banyak percobaan. Silakan coba lagi beberapa saat lagi"
                )
            bucket.append(now)


class NullRateLimiter(IRateLimiter):
    """No-op rate limiter untuk lingkungan test massal yang tidak menguji rate limit."""

    def check_and_record(self, key: str, limit: int, window_seconds: int) -> None:
        return None
