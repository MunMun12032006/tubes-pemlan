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


def validate_evidence_url(value: str | None) -> str | None:
    """Izinkan URL http(s) aman atau path lokal hasil upload /uploads/evidence/."""
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if any(ch.isspace() for ch in cleaned):
        raise ValueError("Path atau URL bukti tidak valid")
    if cleaned.startswith("/uploads/evidence/") and ".." not in cleaned:
        return cleaned
    return validate_safe_url(cleaned)


def validate_post_image_url(value: str | None) -> str | None:
    """Izinkan URL http(s) aman atau path lokal hasil upload /uploads/posts/."""
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if any(ch.isspace() for ch in cleaned):
        raise ValueError("Path atau URL gambar tidak valid")
    if cleaned.startswith("/uploads/posts/") and ".." not in cleaned:
        return cleaned
    return validate_safe_url(cleaned)
