import { useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import ProfilePanel from "../components/Settings/ProfilePanel";
import CategoriesPanel from "../components/Settings/CategoriesPanel";
import ThemePanel from "../components/Settings/ThemePanel";
import OwnersPanel from "../components/Settings/OwnersPanel";
import UsersPanel from "../components/Settings/UsersPanel";
import SoundPanel from "../components/Settings/SoundPanel";

// Abas de Settings (login fase 1C, F6–F8). "Owners" e "Users" só para admin
// (UC-21, UC-11). A aba aberta fica em ?tab=, para o menu do usuário poder
// abrir "Profile" e "Users" direto.
const TABS = [
  { id: "profile", label: "Profile" },
  { id: "categories", label: "Categories" },
  { id: "owners", label: "Owners", adminOnly: true },
  { id: "users", label: "Users", adminOnly: true },
  { id: "appearance", label: "Appearance" },
  { id: "sound", label: "Sound" },
];

const DEFAULT_TAB = "categories";

export default function Settings() {
  const { isAdmin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const tabs = TABS.filter((tab) => isAdmin || !tab.adminOnly);
  const requested = searchParams.get("tab");
  const activeTab = tabs.some((tab) => tab.id === requested) ? requested : DEFAULT_TAB;
  // Owners → "Invite as user": abre Users com o owner já escolhido no convite.
  const inviteOwnerId = activeTab === "users" ? Number(searchParams.get("invite")) || null : null;

  const openTab = (id, extra = {}) => setSearchParams({ tab: id, ...extra }, { replace: true });

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-ui-text-primary">Settings</h2>
        <p className="mt-1 text-sm text-ui-text-secondary">
          {isAdmin
            ? "Your profile, users, categories, owners and how the app looks and sounds."
            : "Your profile, categories and how the app looks and sounds."}
        </p>
      </div>

      <div role="tablist" aria-label="Settings sections" className="tablist-scroll flex gap-2 mb-4">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => openTab(tab.id)}
            className={`shrink-0 whitespace-nowrap text-sm font-medium px-4 py-2 border-b-2 transition-colors ${
              activeTab === tab.id
                ? "border-accent-600 text-ui-accent-strong"
                : "border-transparent text-ui-text-muted hover:text-ui-text-primary"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "profile" && <ProfilePanel />}
      {activeTab === "categories" && <CategoriesPanel />}
      {activeTab === "owners" && <OwnersPanel onInvite={(owner) => openTab("users", { invite: String(owner.id) })} />}
      {activeTab === "users" && (
        <UsersPanel inviteOwnerId={inviteOwnerId} onInviteOpened={() => openTab("users")} />
      )}
      {activeTab === "appearance" && <ThemePanel />}
      {activeTab === "sound" && <SoundPanel />}
    </div>
  );
}
