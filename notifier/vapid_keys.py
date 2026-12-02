"""EC P-256 VAPID keypair management for RFC-8292 Web Push."""

from __future__ import annotations

import base64
import json
import os
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec

DEFAULT_VAPID_SUBJECT = "mailto:curium@users.noreply.github.com"
NOTIFIER_ROOT = Path(__file__).resolve().parent


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(encoded: str) -> bytes:
    cleaned = encoded.strip()
    padding = "=" * ((4 - len(cleaned) % 4) % 4)
    return base64.urlsafe_b64decode(cleaned + padding)


def _default_keys_path() -> Path:
    explicit = os.environ.get("VAPID_KEYS_PATH")
    if explicit:
        return Path(explicit)
    data_dir = os.environ.get("NOTIFIER_DATA_DIR")
    base_dir = Path(data_dir) if data_dir else (NOTIFIER_ROOT / "data")
    return base_dir / "vapid_keys.json"


def _load_private_key_from_string(raw_key: str) -> ec.EllipticCurvePrivateKey:
    """Loads an EC P-256 private key from PEM text or a raw 32-byte base64url scalar."""
    normalized = raw_key.strip().replace("\\n", "\n")
    if "BEGIN" in normalized:
        loaded = serialization.load_pem_private_key(
            normalized.encode("utf-8"),
            password=None,
        )
        if not isinstance(loaded, ec.EllipticCurvePrivateKey):
            raise ValueError("VAPID private key must be an EC key")
        if not isinstance(loaded.curve, ec.SECP256R1):
            raise ValueError("VAPID private key must use P-256 (SECP256R1)")
        return loaded

    raw_bytes = _b64url_decode(normalized)
    if len(raw_bytes) == 32:
        private_value = int.from_bytes(raw_bytes, "big")
        return ec.derive_private_key(private_value, ec.SECP256R1())

    # Fallback: DER-encoded private key in base64url
    loaded = serialization.load_der_private_key(raw_bytes, password=None)
    if not isinstance(loaded, ec.EllipticCurvePrivateKey):
        raise ValueError("VAPID DER key must be an EC P-256 key")
    return loaded


def _export_keypair(
    private_key: ec.EllipticCurvePrivateKey,
    subject: str,
) -> "VapidKeyPair":
    pub_bytes = private_key.public_key().public_bytes(
        encoding=serialization.Encoding.X962,
        format=serialization.PublicFormat.UncompressedPoint,
    )
    if len(pub_bytes) != 65 or pub_bytes[0] != 0x04:
        raise ValueError("Unexpected EC P-256 public key format")

    priv_bytes = private_key.private_numbers().private_value.to_bytes(32, "big")
    priv_pem = private_key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    ).decode("ascii")

    return VapidKeyPair(
        public_key=_b64url_encode(pub_bytes),
        private_key=_b64url_encode(priv_bytes),
        private_key_pem=priv_pem,
        subject=subject,
    )


def validate_public_key(public_key_b64url: str) -> bool:
    """Validates an uncompressed EC P-256 public key in URL-safe base64 (65 bytes -> 87 chars)."""
    try:
        if len(public_key_b64url) != 87 or "=" in public_key_b64url:
            return False
        raw = _b64url_decode(public_key_b64url)
        return len(raw) == 65 and raw[0] == 0x04
    except Exception:
        return False


@dataclass(frozen=True)
class VapidKeyPair:
    """Holds an EC P-256 VAPID keypair ready for browser subscription & pywebpush."""

    public_key: str  # 87-char URL-safe base64 uncompressed 65-byte point
    private_key: str  # 43-char URL-safe base64 raw 32-byte scalar
    private_key_pem: str  # PKCS8 PEM private key string
    subject: str = DEFAULT_VAPID_SUBJECT

    def to_dict(self) -> dict[str, str]:
        return {
            "publicKey": self.public_key,
            "privateKey": self.private_key,
            "privateKeyPem": self.private_key_pem,
            "subject": self.subject,
        }


def generate_vapid_keys(subject: Optional[str] = None) -> VapidKeyPair:
    """Generates a fresh EC P-256 VAPID keypair."""
    effective_subject = (
        subject
        or os.environ.get("VAPID_SUBJECT")
        or DEFAULT_VAPID_SUBJECT
    ).strip()
    private_key = ec.generate_private_key(ec.SECP256R1())
    return _export_keypair(private_key, effective_subject)


def load_or_create_vapid_keys(keys_path: Optional[Path] = None) -> VapidKeyPair:
    """Loads VAPID keys from environment variables or persistent JSON, creating them if absent."""
    env_subject = (
        os.environ.get("VAPID_SUBJECT") or DEFAULT_VAPID_SUBJECT
    ).strip()
    env_private = (os.environ.get("VAPID_PRIVATE_KEY") or "").strip()
    env_public = (os.environ.get("VAPID_PUBLIC_KEY") or "").strip()

    if env_private:
        priv_obj = _load_private_key_from_string(env_private)
        pair = _export_keypair(priv_obj, env_subject)
        if env_public:
            cleaned_pub = env_public.rstrip("=")
            if cleaned_pub != pair.public_key:
                raise ValueError(
                    "VAPID_PUBLIC_KEY does not match VAPID_PRIVATE_KEY"
                )
        return pair

    path = Path(keys_path) if keys_path is not None else _default_keys_path()
    if path.exists():
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            raw_priv = data.get("privateKeyPem") or data.get("privateKey")
            if raw_priv:
                priv_obj = _load_private_key_from_string(str(raw_priv))
                stored_subject = (
                    os.environ.get("VAPID_SUBJECT")
                    or data.get("subject")
                    or DEFAULT_VAPID_SUBJECT
                ).strip()
                pair = _export_keypair(priv_obj, stored_subject)
                if validate_public_key(pair.public_key):
                    return pair
        except Exception:
            # Fall through to regenerate corrupted key file
            pass

    pair = generate_vapid_keys(env_subject)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(pair.to_dict(), indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    return pair
