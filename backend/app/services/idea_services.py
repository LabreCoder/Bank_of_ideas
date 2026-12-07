from typing import List, Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload
from sqlalchemy.exc import IntegrityError

from i18n import tr
from models.idea import Idea
from models.owner import Owner
from models.user import AppUser
from schemas.idea import IdeaCreate, IdeaUpdate, IdeaResponse
from services import visibility as vis

# English msgid, translated by tr() where raised.
MSG_OWNER_DEACTIVATED = "This owner's account is deactivated."


def _serialize_idea(idea: Idea) -> IdeaResponse:
    """
    Turns an Idea ORM object into an IdeaResponse, computing
    `execution_status` on the fly.

    "In Planning" whenever a `planning` row points at this idea,
    "Free" otherwise. This is set as a plain Python attribute here
    (not persisted to the DB) purely so Pydantic can read it via
    from_attributes when building the response.
    """
    idea.execution_status = "In Planning" if idea.planning else "Free"
    return IdeaResponse.model_validate(idea)


def _load_options():
    return (joinedload(Idea.category), joinedload(Idea.owner), joinedload(Idea.planning))


def _get_visible_or_404(db: Session, user: AppUser, idea_id: int) -> Idea:
    """Someone else's idea answers 404, just like one that doesn't exist (UC-15)."""
    idea = db.query(Idea).options(*_load_options()).filter(Idea.id == idea_id).first()
    if idea is None or not vis.idea_visible(user, idea):
        raise vis.not_found(tr("Idea not found"))
    return idea


def _check_owner_usable(db: Session, owner_id: int) -> None:
    """The owner must exist; the owner of a deactivated account gets no ideas (UC-12)."""
    if db.get(Owner, owner_id) is None:
        raise HTTPException(status_code=400, detail=tr("Invalid category_id or owner_id"))
    account = db.query(AppUser).filter(AppUser.owner_id == owner_id).first()
    if account is not None and not account.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=tr(MSG_OWNER_DEACTIVATED))


def list_ideas(db: Session, user: AppUser, active: Optional[bool] = None,
               scope: Optional[str] = None) -> List[IdeaResponse]:
    query = db.query(Idea).options(*_load_options())
    clause = vis.idea_clause(user, scope)
    if clause is not None:
        query = query.filter(clause)
    if active is not None:
        query = query.filter(Idea.is_active.is_(active))
    ideas = query.order_by(Idea.created_at.desc()).all()
    return [_serialize_idea(idea) for idea in ideas]


def get_idea(db: Session, user: AppUser, idea_id: int) -> IdeaResponse:
    return _serialize_idea(_get_visible_or_404(db, user, idea_id))


def create_idea(db: Session, user: AppUser, payload: IdeaCreate) -> IdeaResponse:
    # With no owner given, the idea goes to the creator's owner.
    owner_id = payload.owner_id if payload.owner_id is not None else user.owner_id
    _check_owner_usable(db, owner_id)
    idea = Idea(
        name=payload.name,
        description=payload.description,
        category_id=payload.category_id,
        owner_id=owner_id,
        # Legacy column (removed in 1.1): keeps copying the owner.
        created_by=owner_id,
        # Login (1B): who created it. The idea stays visible to that account
        # even if the owner is someone else (decision 4).
        created_by_user_id=user.id,
    )
    db.add(idea)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail=tr("Invalid category_id or owner_id"))
    db.refresh(idea)
    return _serialize_idea(idea)


def update_idea(db: Session, user: AppUser, idea_id: int, payload: IdeaUpdate) -> IdeaResponse:
    idea = _get_visible_or_404(db, user, idea_id)

    # exclude_unset=True: only fields the client actually sent get overwritten,
    # so a partial edit can't accidentally wipe out untouched fields.
    updates = payload.model_dump(exclude_unset=True)
    if "owner_id" in updates and updates["owner_id"] != idea.owner_id:
        _check_owner_usable(db, updates["owner_id"])
    for field, value in updates.items():
        setattr(idea, field, value)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail=tr("Invalid category_id or owner_id"))
    db.refresh(idea)
    return _serialize_idea(idea)


def toggle_active(db: Session, user: AppUser, idea_id: int) -> IdeaResponse:
    idea = _get_visible_or_404(db, user, idea_id)
    idea.is_active = not idea.is_active
    db.commit()
    db.refresh(idea)
    return _serialize_idea(idea)
