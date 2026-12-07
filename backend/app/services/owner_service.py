from typing import List
from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from sqlalchemy import func

from i18n import tr
from models.idea import Idea
from models.owner import Owner
from models.user import AppUser
from schemas.owner import OwnerCreate, OwnerUpdate, OwnerResponse, OwnerListItem


def list_owners(db: Session, include_emails: bool = False) -> List[OwnerListItem]:
    owners = db.query(Owner).order_by(Owner.name).all()
    accounts = {a.owner_id: a for a in db.query(AppUser).all()}
    # Count and e-mail only for admins: a member shouldn't know how many ideas the others have.
    counts = dict(db.query(Idea.owner_id, func.count(Idea.id)).group_by(Idea.owner_id).all()) if include_emails else {}
    result = []
    for o in owners:
        account = accounts.get(o.id)
        result.append(OwnerListItem(
            id=o.id,
            name=o.name,
            has_account=account is not None,
            account_active=account.is_active if account is not None else None,
            account_email=account.email if (account is not None and include_emails) else None,
            idea_count=counts.get(o.id, 0),
        ))
    return result


def create_owner(db: Session, payload: OwnerCreate) -> OwnerResponse:
    owner = Owner(name=payload.name)
    db.add(owner)
    try:
        db.commit()
    except IntegrityError as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=tr("Could not create owner"),
        ) from e
    db.refresh(owner)
    return OwnerResponse.model_validate(owner)


def get_owner(db: Session, owner_id: int) -> OwnerResponse:
    owner = db.query(Owner).filter(Owner.id == owner_id).first()
    if owner is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=tr("Owner not found")
        )
    return OwnerResponse.model_validate(owner)

def update_owner(
    db: Session, owner_id: int, payload: OwnerUpdate
) -> OwnerResponse:
    owner = db.query(Owner).filter(Owner.id == owner_id).first()
    if owner is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=tr("Owner not found")
        )

    # exclude_unset=True: only fields the client actually sent get overwritten,
    # same pattern used in idea_services.update_idea.
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(owner, field, value)

    try:
        db.commit()
    except IntegrityError as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=tr("Could not update owner"),
        ) from e
    db.refresh(owner)
    return OwnerResponse.model_validate(owner)


def delete_owner(db: Session, owner_id: int) -> None:
    owner = db.query(Owner).filter(Owner.id == owner_id).first()
    if owner is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=tr("Owner not found")
        )
    # Login (UC-21): an owner linked to an account is not deleted.
    account = db.query(AppUser).filter(AppUser.owner_id == owner_id).first()
    if account is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=tr(
                "This owner is linked to {email}'s account. "
                "Delete that account first, or rename the owner instead.",
                email=account.email,
            ),
        )

    try:
        db.delete(owner)
        db.commit()
    except IntegrityError as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=tr("Cannot delete owner: it is still linked to one or more ideas"),
        ) from e