import { useCallback, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import ProfilePanel from "../components/Settings/ProfilePanel";
import CategoriesPanel from "../components/Settings/CategoriesPanel";
import ThemePanel from "../components/Settings/ThemePanel";
import OwnersPanel from "../components/Settings/OwnersPanel";
import UsersPanel from "../components/Settings/UsersPanel";

import ToursPanel from "../components/Settings/ToursPanel";
import TrashPanel from "../components/Settings/TrashPanel";
import SettingsNavIcon from "../components/Settings/SettingsNavIcon";
import { DEFAULT_SETTINGS_TAB, SETTINGS_TABS, SETTINGS_TAB_ALIASES } from "../router/settingsTabs";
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
  const requestedRaw = searchParams.get("tab");
  const requested = SETTINGS_TAB_ALIASES[requestedRaw] ?? requestedRaw;
  const activeTab = tabs.some((tab) => tab.id === requested) ? requested : DEFAULT_TAB;
  // Owners → "Invite as user": the invite form (above, in People) opens with the owner chosen.
  const inviteOwnerId = activeTab === "people" ? Number(searchParams.get("invite")) || null : null;

  // UX review (UX-18): each panel reports text typed and not saved. Leaving Settings asks
  // (route guard), and so does switching tabs, which used to drop the panel and what was typed.
  const [dirtyPanels, setDirtyPanels] = useState({});
  const reportDirty = useCallback(
    (id) => (dirty) => setDirtyPanels((prev) => (Boolean(prev[id]) === dirty ? prev : { ...prev, [id]: dirty })),
    []
  );
  const activeDirty =
    activeTab === "people" ? Boolean(dirtyPanels.users || dirtyPanels.owners) : Boolean(dirtyPanels[activeTab]);
  const { leaveDialog } = useUnsavedChangesGuard(activeDirty);
  const [pendingTab, setPendingTab] = useState(null);

  const goToTab = (id, extra = {}) => setSearchParams({ tab: id, ...extra }, { replace: true });
  // Arrow keys move between the items (up / down in the side menu, left / right when it sits on
  // top on phones); Home / End go to the first / last.
  const onTabKeyDown = (e) => {
    const keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, Home: "first", End: "last" };
    if (!(e.key in keys)) return;
    e.preventDefault();
    const order = tabs;
    const index = order.findIndex((tab) => tab.id === activeTab);
    const step = keys[e.key];
    const next =
      step === "first" ? order[0] : step === "last" ? order[order.length - 1] : order[(index + step + order.length) % order.length];
    openTab(next.id);
    document.getElementById(`settings-tab-${next.id}`)?.focus();
  };
  const openTab = (id, extra = {}) => {
    if (activeDirty && id !== activeTab) {
      setPendingTab({ id, extra });
      return;
    }
    goToTab(id, extra);
  };

  const activeGroup = tabs.find((tab) => tab.id === activeTab)?.group;

  return (
    <div className="animate-fade-in">
      <h1 className="mb-6 text-xl font-semibold text-ui-text-primary">{t("settings.page.title")}</h1>

      {/* UX review, chosen by the user on 2026-12-14: a side menu with colored icons replaced the
          tab bar with "Personal" / "Workspace" group titles (they looked like tabs and the page
          subtitle repeated them). On phones the menu sits on top and wraps. Still the WAI-ARIA tabs
          pattern (UX-27): aria-controls, tabpanel, arrow keys. */}
      <div className="flex flex-col gap-5 md:flex-row md:items-start md:gap-8">
        <div
          role="tablist"
          aria-label={t("settings.page.tabsLabel")}
          aria-orientation="vertical"
          onKeyDown={onTabKeyDown}
          data-tour="settings-tabs"
          className="flex shrink-0 flex-wrap gap-1 md:sticky md:top-4 md:w-52 md:flex-col md:flex-nowrap"
        >
          {tabs.map((tab) => {
            const on = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`settings-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls="settings-tabpanel"
                tabIndex={on ? 0 : -1}
                onClick={() => openTab(tab.id)}
                className={`flex items-center gap-2.5 whitespace-nowrap rounded-md px-3 py-2 text-left text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-600 ${
                  on
                    ? "bg-ui-surface-2 text-ui-text-primary shadow-[inset_2px_0_0_rgb(var(--color-accent-600))]"
                    : "text-ui-text-muted hover:bg-ui-surface-2 hover:text-ui-text-primary"
                }`}
              >
                <SettingsNavIcon id={tab.id} />
                {t(tab.labelKey)}
              </button>
            );
          })}
        </div>

      <div id="settings-tabpanel" role="tabpanel" aria-labelledby={`settings-tab-${activeTab}`} className="min-w-0 flex-1">
        {/* Categories and People are shared by everyone: said here, where it matters. */}
        {activeGroup === "workspace" && <p className="mb-3 text-sm text-ui-text-muted">{t("settings.page.sharedNote")}</p>}
        {activeTab === "profile" && <ProfilePanel onDirtyChange={reportDirty("profile")} />}
        {activeTab === "categories" && <CategoriesPanel onDirtyChange={reportDirty("categories")} />}
        {/* D-9: one "People" tab: the accounts first, then the owners (people who own ideas). */}
        {activeTab === "people" && (
          <div className="grid gap-6">
            <UsersPanel
              onDirtyChange={reportDirty("users")}
              inviteOwnerId={inviteOwnerId}
              onInviteOpened={() => goToTab("people")}
            />
            <OwnersPanel
              onDirtyChange={reportDirty("owners")}
              onInvite={(owner) => openTab("people", { invite: String(owner.id) })}
            />
          </div>
        )}
        {activeTab === "appearance" && <ThemePanel />}
        {activeTab === "tours" && <ToursPanel />}
        {activeTab === "trash" && <TrashPanel />}
      </div>
      </div>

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
