"""Routes for login and for one's own account (/auth). UC-01, UC-03..UC-10 in docs/accounts-and-login/01-use-case-specification.md."""
from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from auth_deps import (
    clear_session_cookie,
    csrf_protect,
    current_session,
    current_user,
    request_meta,
    session_cookie,
    set_session_cookie,
)
from database.connection import get_db
from i18n import tr
from models.user import AppUser
from schemas.auth import (
    AcceptInviteRequest,
    AuthStatusResponse,
    LanguageUpdate,
    LoginRequest,
    LoginResponse,
    MeResponse,
    PasswordChange,
    ProfileUpdate,
    ResetPasswordRequest,
    TokenCheckRequest,
    TokenCheckResponse,
)
from services import auth_service as auth
from services import user_service
from services import onboarding_service
from schemas.onboarding import OnboardingResponse, OnboardingUpdate, TourCompletion

router = APIRouter(prefix="/auth", tags=["Auth"], dependencies=[Depends(csrf_protect)])


def _legacy_ideas_pending(db: Session, user: AppUser) -> bool:
    if user.role == "admin":
        return False
    from models.idea import Idea

    has_account = db.query(AppUser.id).filter(AppUser.owner_id == Idea.owner_id).exists()
    return db.query(Idea.id).filter(Idea.created_by_user_id.is_(None), ~has_account).first() is not None


def _me(db: Session, user: AppUser) -> MeResponse:
    return MeResponse(
        legacy_ideas_pending=_legacy_ideas_pending(db, user),
        id=user.id,
        email=user.email,
        name=auth.owner_name(db, user),
        role=user.role,
        owner_id=user.owner_id,
        created_at=user.created_at,
        last_login_at=user.last_login_at,
        language=user.language,
    )


@router.get("/status", response_model=AuthStatusResponse)
def auth_status(db: Session = Depends(get_db)):
    """Public. With no admin, the frontend shows "No admin yet" with the create-admin command."""
    return AuthStatusResponse(admin_exists=auth.admin_exists(db))


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    user, raw, notices = auth.login(db, payload.email, payload.password, payload.remember, request_meta(request))
    set_session_cookie(response, raw, payload.remember)
    return LoginResponse(user=_me(db, user), notices=notices)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    auth.logout(db, session_cookie(request), request_meta(request))
    clear_session_cookie(response)


@router.post("/logout-all", status_code=status.HTTP_204_NO_CONTENT)
def logout_all(request: Request, response: Response, user: AppUser = Depends(current_user),
               db: Session = Depends(get_db)):
    auth.logout_all(db, user, request_meta(request))
    clear_session_cookie(response)


@router.get("/me", response_model=MeResponse)
def get_me(user: AppUser = Depends(current_user), db: Session = Depends(get_db)):
    return _me(db, user)


@router.put("/me", response_model=MeResponse)
def update_me(payload: ProfileUpdate, request: Request, user: AppUser = Depends(current_user),
              db: Session = Depends(get_db)):
    user = user_service.update_profile(
        db, user, payload.name, payload.email, payload.current_password, request_meta(request)
    )
    return _me(db, user)


@router.put("/me/language", response_model=MeResponse)
def update_language(payload: LanguageUpdate, user: AppUser = Depends(current_user),
                    db: Session = Depends(get_db)):
    """The account's interface language ("en" or "pt-BR"). A preference: no security-log event."""
    return _me(db, user_service.set_language(db, user, payload.language))


@router.post("/me/password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(payload: PasswordChange, request: Request, found=Depends(current_session),
                    db: Session = Depends(get_db)):
    session, user = found
    auth.change_password(db, user, session, payload.current_password, payload.new_password,
                         payload.confirm_password, request_meta(request))


@router.post("/token/check", response_model=TokenCheckResponse)
def check_token(payload: TokenCheckRequest, request: Request, db: Session = Depends(get_db)):
    """Only validates; never consumes the token."""
    user = auth.check_token(db, payload.token, payload.purpose, request_meta(request))
    return TokenCheckResponse(email=user.email, name=auth.owner_name(db, user))


@router.post("/accept-invite", response_model=LoginResponse)
def accept_invite(payload: AcceptInviteRequest, request: Request, response: Response,
                  db: Session = Depends(get_db)):
    user, raw = auth.accept_invite(db, payload.token, payload.password, payload.confirm_password,
                                   payload.name, request_meta(request), session_cookie(request))
    set_session_cookie(response, raw, persistent=False)
    return LoginResponse(user=_me(db, user), notices=[])


@router.post("/reset-password", response_model=LoginResponse)
def reset_password(payload: ResetPasswordRequest, request: Request, response: Response,
                   db: Session = Depends(get_db)):
    user, raw = auth.reset_password(db, payload.token, payload.password, payload.confirm_password,
                                    request_meta(request), session_cookie(request))
    set_session_cookie(response, raw, persistent=False)
    return LoginResponse(user=_me(db, user), notices=[tr("Your password was changed.")])


# ---------------------------------------------------------------- tour (v2)
# docs/tours-and-help/04-plan-and-execution.md §8-§9 and 05-upgrade-analysis-plan-and-execution.md Part 2:
# guided step-by-step for one's own account.
# There is no route to read another person's tour.


@router.get("/me/onboarding", response_model=OnboardingResponse)
def get_onboarding(user: AppUser = Depends(current_user), db: Session = Depends(get_db)):
    return onboarding_service.get_onboarding(db, user)


@router.put("/me/onboarding", response_model=OnboardingResponse)
def update_onboarding(payload: OnboardingUpdate, user: AppUser = Depends(current_user),
                      db: Session = Depends(get_db)):
    # Only the fields sent (current_step: null means "back to the start", unlike not sending it).
    return onboarding_service.update_onboarding(db, user, payload.model_dump(exclude_unset=True))


@router.post("/me/onboarding/complete", response_model=OnboardingResponse)
def complete_tour(payload: TourCompletion, user: AppUser = Depends(current_user),
                  db: Session = Depends(get_db)):
    # Last step of a tour: records the version completed (shows "Done" / "Updated") and closes it.
    return onboarding_service.complete_tour(db, user, payload.tour, payload.version)
