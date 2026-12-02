"""Rotas de login e da própria conta (/auth). UC-01, UC-03..UC-10 em docs/auth/CASOS_DE_USO.md."""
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
from models.user import AppUser
from schemas.auth import (
    AcceptInviteRequest,
    AuthStatusResponse,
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
from schemas.onboarding import OnboardingResponse, OnboardingUpdate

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
    )


@router.get("/status", response_model=AuthStatusResponse)
def auth_status(db: Session = Depends(get_db)):
    """Público. Sem admin, o frontend mostra "No admin yet" com o comando create-admin."""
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


@router.post("/me/password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(payload: PasswordChange, request: Request, found=Depends(current_session),
                    db: Session = Depends(get_db)):
    session, user = found
    auth.change_password(db, user, session, payload.current_password, payload.new_password,
                         payload.confirm_password, request_meta(request))


@router.post("/token/check", response_model=TokenCheckResponse)
def check_token(payload: TokenCheckRequest, request: Request, db: Session = Depends(get_db)):
    """Só valida; nunca consome o token."""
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
    return LoginResponse(user=_me(db, user), notices=["Your password was changed."])


# ---------------------------------------------------------------- tour (v1)
# docs/onboarding/PLANO_TOUR.md: progresso do tour de boas-vindas da própria conta.
# Não existe rota para ler o tour de outra pessoa.


@router.get("/me/onboarding", response_model=OnboardingResponse)
def get_onboarding(user: AppUser = Depends(current_user), db: Session = Depends(get_db)):
    return onboarding_service.get_onboarding(db, user)


@router.put("/me/onboarding", response_model=OnboardingResponse)
def update_onboarding(payload: OnboardingUpdate, user: AppUser = Depends(current_user),
                      db: Session = Depends(get_db)):
    return onboarding_service.update_onboarding(
        db,
        user,
        status_value=payload.status,
        welcome_seen=payload.welcome_seen,
        checklist_hidden=payload.checklist_hidden,
        steps=payload.steps,
        restart=payload.restart,
    )
