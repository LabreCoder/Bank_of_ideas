import { useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import ProfilePanel from "../components/Settings/ProfilePanel";
import CategoriesPanel from "../components/Settings/CategoriesPanel";
import ThemePanel from "../components/Settings/ThemePanel";
import OwnersPanel from "../components/Settings/OwnersPanel";
import UsersPanel from "../components/Settings/UsersPanel";
import SoundPanel from "../components/Settings/SoundPanel";
import ToursPanel from "../components/Settings/ToursPanel";

// Settings tabs (login phase 1C, F6–F8). "Owners" and "Users" are admin-only
// (UC-21, UC-11). The open tab lives in ?tab=, so the user menu can
// open "Profile" and "Users" directly.
const TABS = [
  { id: "profile", label: "Profile" },
  { id: "categories", label: "Categories" },
  { id: "owners", label: "Owners", adminOnly: true },
  { id: "users", label: "Users", adminOnly: true },
  { id: "appearance", label: "Appearance" },
  { id: "sound", label: "Sound" },
  // Guided tours (docs/tours-and-help/04-plan-and-execution.md §9).
  { id: "tours", label: "Tours" },
];

const DEFAULT_TAB = "categories";

export default function Settings() {
  const { isAdmin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const tabs = TABS.filter((tab) => isAdmin || !tab.adminOnly);
  const requested = searchParams.get("tab");
  const activeTab = tabs.some((tab) => tab.id === requested) ? requested : DEFAULT_TAB;
  // Owners → "Invite as user": opens Users with the owner already chosen in the invite.
  const inviteOwnerId = activeTab === "users" ? Number(searchParams.get("invite")) || null : null;

  const openTab = (id, extra = {}) => setSearchParams({ tab: id, ...extra }, { replace: true });

  return (
    <div className="animate-fade-in">
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-ui-text-primary">Settings</h2>
        <p className="mt-1 text-sm text-ui-text-secondary">
          {isAdmin
            ? "Your profile, users, categories, owners, how the app looks and sounds, and the tours."
            : "Your profile, categories, how the app looks and sounds, and the tours."}
        </p>
      </div>

      <div role="tablist" aria-label="Settings sections" className="tablist-scroll flex gap-2 mb-4" data-tour="settings-tabs">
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
      {activeTab === "tours" && <ToursPanel />}
    </div>
  );
}
