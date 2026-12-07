"""Server messages in the language of each request (docs/translation/01-analysis-plan-and-execution.md, Part 2 §4).

- The English text of a message is its key (msgid), with {named} placeholders:
  tr("This cycle belongs to {owner}. ...", owner=name).
- LanguageMiddleware reads Accept-Language once per request and keeps the language in a
  ContextVar for that request; tr() looks the msgid up in that language's catalog and fills
  in the values. Outside a request (CLI, scripts, tests calling services directly) the
  language is English.
- English, or a message missing from the catalog, gives the English template: never an
  error, never a blank.
- Not translated: values sent as data (status, role, event names), /docs, the CLI and the logs.
"""
from contextlib import contextmanager
from contextvars import ContextVar
from datetime import date
from typing import Dict, Iterator, Optional

from i18n import pt_BR

DEFAULT_LANGUAGE = "en"
# Languages an account can choose (app_user.language, migration 0010_user_language).
LANGUAGES = ("en", "pt-BR")

_CATALOGS: Dict[str, Dict[str, str]] = {"pt-BR": pt_BR.MESSAGES}

_language: ContextVar[str] = ContextVar("language", default=DEFAULT_LANGUAGE)


def language_from_header(value: Optional[str]) -> str:
    """Language of a request from its Accept-Language header.

    Only the first tag counts (q-values are ignored): any tag starting with "pt"
    (pt-BR, pt, pt-PT...) is Brazilian Portuguese; anything else, or no header, is English."""
    if not value:
        return DEFAULT_LANGUAGE
    first = value.split(",", 1)[0].split(";", 1)[0].strip().lower()
    return "pt-BR" if first.startswith("pt") else DEFAULT_LANGUAGE


def current_language() -> str:
    return _language.get()


@contextmanager
def use_language(language: str) -> Iterator[None]:
    """Runs a block in `language` (the middleware does this for each request; also handy in tests)."""
    token = _language.set(language if language in LANGUAGES else DEFAULT_LANGUAGE)
    try:
        yield
    finally:
        _language.reset(token)


def _fill(template: str, params: dict) -> str:
    return template.format(**params) if params else template


def tr(msgid: str, **params) -> str:
    """`msgid` (the English template) in the current language, with `params` filled in."""
    translated = _CATALOGS.get(current_language(), {}).get(msgid)
    if translated:
        try:
            return _fill(translated, params)
        except (KeyError, IndexError, ValueError, AttributeError):
            pass  # a broken translation falls back to English
    try:
        return _fill(msgid, params)
    except (KeyError, IndexError, ValueError, AttributeError):
        return msgid


# Fixed month names: the result never depends on the server's OS locale.
_MONTHS_EN = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")
_MONTHS_PT_BR = ("jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez.")


def format_date(day: date) -> str:
    """Short date for messages: "Dec 7, 2026" (English) or "7 de dez. de 2026" (Portuguese)."""
    if current_language() == "pt-BR":
        return f"{day.day} de {_MONTHS_PT_BR[day.month - 1]} de {day.year}"
    return f"{_MONTHS_EN[day.month - 1]} {day.day}, {day.year}"


class LanguageMiddleware:
    """Pure ASGI middleware: sets the request's language before anything else runs, so the
    routes, the dependencies (also those run in the thread pool, which copy the context), the
    body validation and the exception handlers all see it."""

    def __init__(self, app) -> None:
        self.app = app

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        header = next(
            (value.decode("latin-1") for name, value in scope.get("headers", ()) if name == b"accept-language"),
            None,
        )
        with use_language(language_from_header(header)):
            await self.app(scope, receive, send)
