import { useCallback, useState } from "react";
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
import { useUnsavedChangesGuard } from "../hooks/useUnsavedChangesGuard";
import ConfirmDialog from "../components/Default/ConfirmDialog";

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

  // UX review (UX-18): each panel reports text typed and not saved. Leaving Settings asks
  // (route guard), and so does switching tabs, which used to drop the panel and what was typed.
  const [dirtyPanels, setDirtyPanels] = useState({});
  const reportDirty = useCallback(
    (id) => (dirty) => setDirtyPanels((prev) => (Boolean(prev[id]) === dirty ? prev : { ...prev, [id]: dirty })),
    []
  );
  const activeDirty = Boolean(dirtyPanels[activeTab]);
  const { leaveDialog } = useUnsavedChangesGuard(activeDirty);
  const [pendingTab, setPendingTab] = useState(null);

  const goToTab = (id, extra = {}) => setSearchParams({ tab: id, ...extra }, { replace: true });
  const openTab = (id, extra = {}) => {
    if (activeDirty && id !== activeTab) {
      setPendingTab({ id, extra });
      return;
    }
    goToTab(id, extra);
  };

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

      {activeTab === "profile" && <ProfilePanel onDirtyChange={reportDirty("profile")} />}
      {activeTab === "categories" && <CategoriesPanel onDirtyChange={reportDirty("categories")} />}
      {activeTab === "owners" && (
        <OwnersPanel
          onDirtyChange={reportDirty("owners")}
          onInvite={(owner) => openTab("users", { invite: String(owner.id) })}
        />
      )}
      {activeTab === "users" && (
        <UsersPanel
          onDirtyChange={reportDirty("users")}
          inviteOwnerId={inviteOwnerId}
          onInviteOpened={() => goToTab("users")}
        />
      )}
      {activeTab === "appearance" && <ThemePanel />}
      {activeTab === "sound" && <SoundPanel />}
      {activeTab === "tours" && <ToursPanel />}

      <ConfirmDialog
        open={Boolean(pendingTab) || leaveDialog.open}
        title={t("common.unsaved.title")}
        message={t("common.unsaved.message")}
        confirmLabel={t("common.actions.leave")}
        cancelLabel={t("common.actions.stay")}
        onConfirm={() => {
          if (pendingTab) {
            setDirtyPanels((prev) => ({ ...prev, [activeTab]: false }));
            goToTab(pendingTab.id, pendingTab.extra);
            setPendingTab(null);
          } else {
            leaveDialog.onConfirm();
          }
        }}
        onCancel={() => {
          if (pendingTab) setPendingTab(null);
          else leaveDialog.onCancel();
        }}
      />
    </div>
  );
}
