# Trash (UX review Phase 3): what GET /trash lists and what a restore answers.
from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel


class TrashItemResponse(BaseModel):
    id: int
    kind: Literal["planning", "cycle"]
    original_id: int
    title: str
    deleted_at: datetime
    expires_at: datetime
    deleted_by_name: Optional[str] = None


class TrashRestoreResult(BaseModel):
    kind: Literal["planning", "cycle"]
    restored_id: int
    # Cycle names (planning restored) or planning names (cycle restored) that could not be
    # linked again: deleted since, dates that no longer fit, or not visible to the cycle owner.
    skipped: List[str] = []
