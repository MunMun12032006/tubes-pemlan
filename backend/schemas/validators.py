from urllib.parse import urlparse


def validate_safe_url(value: str | None) -> str | None:
    """Pastikan URL hanya memakai skema http:// atau https:// yang aman."""
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if any(ch.isspace() for ch in cleaned):
        raise ValueError("URL harus menggunakan skema http:// atau https:// yang valid")
    parsed = urlparse(cleaned)
    if parsed.scheme.lower() not in ("http", "https") or not parsed.netloc:
        raise ValueError("URL harus menggunakan skema http:// atau https:// yang valid")
    return cleaned
