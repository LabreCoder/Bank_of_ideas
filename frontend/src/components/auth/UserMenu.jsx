import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useOnboarding } from "../../context/OnboardingContext";

function initials(name, email) {
  const source = (name || email || "?").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : source.slice(0, 2);
  return letters.toUpperCase();
}

// Menu do usuário no topo (UC-05, UC-10): nome, e-mail, "Profile" e "Sign out".
// Fica no topo em todos os tamanhos de tela; no celular a barra de baixo
// continua só com os 5 módulos.
export default function UserMenu() {
  const { user, isAdmin, signOut } = useAuth();
  const onboarding = useOnboarding();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [signOutError, setSignOutError] = useState(null);
  const menuId = useId();
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!wrapperRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) return null;

  const handleSignOut = async () => {
    setSignOutError(null);
    try {
      await signOut();
    } catch {
      // A sessão continua valendo no servidor: não finge que saiu.
      setSignOutError("Couldn't sign out. Check your connection and try again.");
      return;
    }
    setOpen(false);
    navigate("/login", { replace: true, state: { signedOut: true } });
  };

  return (
    <div ref={wrapperRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Account menu for ${user.name || user.email}`}
        className="flex h-7 w-7 items-center justify-center rounded-full border sm:h-8 sm:w-8 border-ui-border bg-ui-surface-2 text-xs font-semibold text-ui-text-primary transition-colors hover:border-accent-600"
      >
        {initials(user.name, user.email)}
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 z-40 mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-lg border border-ui-border bg-ui-surface p-1 shadow-lg"
        >
          <div className="border-b border-ui-border px-3 py-2">
            <p className="truncate text-sm font-medium text-ui-text-primary">{user.name}</p>
            <p className="truncate text-xs text-ui-text-muted">{user.email}</p>
            <p className="mt-0.5 text-xs text-ui-text-muted">{isAdmin ? "Admin" : "Member"}</p>
          </div>
          <Link
            role="menuitem"
            to="/settings?tab=profile"
            onClick={() => setOpen(false)}
            className="block rounded-md px-3 py-2 text-sm text-ui-text-secondary hover:bg-ui-surface-2 hover:text-ui-text-primary"
          >
            Profile
          </Link>
          {isAdmin && (
            <Link
              role="menuitem"
              to="/settings?tab=users"
              onClick={() => setOpen(false)}
              className="block rounded-md px-3 py-2 text-sm text-ui-text-secondary hover:bg-ui-surface-2 hover:text-ui-text-primary"
            >
              Users
            </Link>
          )}
          {/* Tour de boas-vindas (v1, D-03): reabrir a lista ou recomeçar o tour. */}
          {onboarding?.data && (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onboarding.showList();
                }}
                className="block w-full rounded-md px-3 py-2 text-left text-sm text-ui-text-secondary hover:bg-ui-surface-2 hover:text-ui-text-primary"
              >
                Getting started
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onboarding.restart();
                }}
                className="block w-full rounded-md px-3 py-2 text-left text-sm text-ui-text-secondary hover:bg-ui-surface-2 hover:text-ui-text-primary"
              >
                Restart tour
              </button>
            </>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={handleSignOut}
            className="block w-full rounded-md px-3 py-2 text-left text-sm text-ui-text-secondary hover:bg-ui-surface-2 hover:text-ui-text-primary"
          >
            Sign out
          </button>
          {signOutError && (
            <p role="alert" className="px-3 pb-2 pt-1 text-xs text-status-red-fg">
              {signOutError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
