import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import ProfilePanel from "../components/Settings/ProfilePanel";
import CategoriesPanel from "../components/Settings/CategoriesPanel";
import ThemePanel from "../components/Settings/ThemePanel";
import OwnersPanel from "../components/Settings/OwnersPanel";
import UsersPanel from "../components/Settings/UsersPanel";
import SoundPanel from "../components/Settings/SoundPanel";
import ToursPanel from "../components/Settings/ToursPanel";
import { DEFAULT_SETTINGS_TAB, SETTINGS_TABS } from "../router/settingsTabs";
import { usePageTitle } from "../hooks/usePageTitle";

// Settings tabs: router/settingsTabs.js (shared with the guided tours).
const TABS = SETTINGS_TABS;
const DEFAULT_TAB = DEFAULT_SETTINGS_TAB;

export default function Settings() {
  const { t } = useTranslation();
  usePageTitle(t("settings.page.title"));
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
        <h1 className="text-xl font-semibold text-ui-text-primary">{t("settings.page.title")}</h1>
        <p className="mt-1 text-sm text-ui-text-secondary">
          {isAdmin ? t("settings.page.subtitleAdmin") : t("settings.page.subtitleMember")}
        </p>
      </div>

      <div role="tablist" aria-label={t("settings.page.tabsLabel")} className="tablist-scroll flex gap-2 mb-4" data-tour="settings-tabs">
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
            {t(tab.labelKey)}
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
