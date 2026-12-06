"""Login security primitives: password hashing, password policy, tokens and HMAC.

SEC-01 (Argon2id), SEC-02 (policy), SEC-07 (tokens), SEC-06/R-29 (e-mail HMAC)
in docs/accounts-and-login/01-use-case-specification.md.
"""
import hashlib
import hmac
import secrets
import threading
import unicodedata
from typing import List, Optional

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

import auth_config as cfg

_hasher = PasswordHasher(
    time_cost=cfg.HASH_TIME_COST,
    memory_cost=cfg.HASH_MEMORY_KIB,
    parallelism=cfg.HASH_PARALLELISM,
)
# SEC-01: limits simultaneous hashes so a burst of logins doesn't exhaust memory.
_hash_slots = threading.BoundedSemaphore(cfg.HASH_CONCURRENCY)

PASSWORD_MIN = 12
PASSWORD_MAX = 128

MSG_TOO_SHORT = "Use at least 12 characters."
MSG_TOO_LONG = "Use at most 128 characters."
MSG_TOO_COMMON = "This password is too common. Choose another one."
MSG_PERSONAL = "Don't use your name or email in the password."

# Common passwords with 12+ characters (shorter ones already fail the 12 minimum).
# A reduced, embedded list (no external call); it can be extended with a
# file of ~10 thousand entries in phase 1D without changing the code that uses it.
# Some entries are Portuguese on purpose (common passwords among Brazilian users).
_COMMON_PASSWORDS = {
    "123456789012", "1234567890123", "12345678901234", "123456789123",
    "111111111111", "000000000000", "123123123123", "121212121212",
    "qwertyuiop12", "qwertyuiopas", "qwertyuiopasdf", "qwertyuiop123",
    "1q2w3e4r5t6y", "1qaz2wsx3edc", "zaq12wsxcde3", "qazwsxedcrfv",
    "asdfghjkl123", "asdfghjklzxc", "zxcvbnm12345", "abcdefghijkl",
    "abcd1234abcd", "abc123abc123", "password1234", "password12345",
    "password123!", "passw0rd1234", "p@ssw0rd1234", "p@ssword1234",
    "mypassword123", "mypassword1234", "letmein12345", "welcome12345",
    "welcome123456", "iloveyou1234", "iloveyou12345", "sunshine1234",
    "football1234", "baseball1234", "princess1234", "superman1234",
    "trustno11234", "changeme1234", "changeme12345", "administrator",
    "administrator1", "admin1234567", "admin12345678", "adminadmin12",
    "senha1234567", "senha12345678", "senhasenha12", "minhasenha123",
    "brasil123456", "flamengo1234", "corinthians1", "palmeiras123",
    "bankofideas1", "bankofideas123", "ideas1234567",
}


def _normalize(password: str) -> str:
    return unicodedata.normalize("NFKC", password)


def _is_trivial(password: str) -> bool:
    """A single repeated character, or a simple sequence of digits/letters."""
    lowered = password.lower()
    if len(set(lowered)) <= 2:
        return True
    sequences = ("0123456789" * 3, "abcdefghijklmnopqrstuvwxyz" * 2, "qwertyuiopasdfghjklzxcvbnm")
    return any(lowered in seq or lowered in seq[::-1] for seq in sequences)


def password_problems(password: str, email: Optional[str] = None, name: Optional[str] = None) -> List[str]:
    """List of messages (in English) that block the password; empty = password accepted."""
    pw = _normalize(password or "")
    if len(pw) < PASSWORD_MIN:
        return [MSG_TOO_SHORT]
    if len(pw) > PASSWORD_MAX:
        return [MSG_TOO_LONG]

    problems = []
    lowered = pw.lower()
    if lowered in _COMMON_PASSWORDS or _is_trivial(pw) or "bankofideas" in lowered.replace(" ", ""):
        problems.append(MSG_TOO_COMMON)

    personal = []
    if email:
        email_l = email.strip().lower()
        personal.append(email_l)
        local = email_l.split("@", 1)[0]
        if len(local) >= 3:
            personal.append(local)
    if name:
        for part in [name.strip().lower(), *name.strip().lower().split()]:
            if len(part) >= 3:
                personal.append(part)
    if any(p and p in lowered for p in personal):
        problems.append(MSG_PERSONAL)
    return problems


def hash_password(password: str) -> str:
    with _hash_slots:
        return _hasher.hash(_normalize(password))


def verify_password(password_hash: Optional[str], password: str) -> bool:
    """Checks the password. Without a hash (account only invited), compares against the dummy hash
    to spend the same time (SEC-09) and returns False."""
    target = password_hash or _DUMMY_HASH
    with _hash_slots:
        try:
            ok = _hasher.verify(target, _normalize(password or ""))
        except (VerifyMismatchError, VerificationError, InvalidHashError):
            ok = False
    return ok and password_hash is not None


def burn_dummy_hash(password: str) -> None:
    """For a nonexistent e-mail: same cost as a real check (SEC-09)."""
    verify_password(None, password)


def needs_rehash(password_hash: str) -> bool:
    try:
        return _hasher.check_needs_rehash(password_hash)
    except InvalidHashError:
        return True


_DUMMY_HASH = _hasher.hash(secrets.token_urlsafe(32))


def new_token() -> str:
    """256 random bits, URL-safe (SEC-04, SEC-07)."""
    return secrets.token_urlsafe(32)


def sha256_hex(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def normalize_email(email: str) -> str:
    return (email or "").strip().lower()


def email_key(email: str) -> str:
    """HMAC-SHA-256 of the normalized e-mail: the attempt control doesn't store readable e-mails."""
    return hmac.new(
        cfg.AUTH_SECRET_KEY.encode("utf-8"),
        normalize_email(email).encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def mask_email(email: Optional[str]) -> Optional[str]:
    """"ana@example.com" -> "a***@example.com" (e-mail change log, UC-10)."""
    if not email or "@" not in email:
        return email
    local, domain = email.split("@", 1)
    return f"{local[:1]}***@{domain}"
