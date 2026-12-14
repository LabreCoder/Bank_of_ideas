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
import { DEFAULT_SETTINGS_TAB, SETTINGS_GROUPS, SETTINGS_TABS, SETTINGS_TAB_ALIASES } from "../router/settingsTabs";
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
  // Arrow keys move between the tabs (both groups, in order); Home / End go to the first / last.
  const onTabKeyDown = (e) => {
    const keys = { ArrowRight: 1, ArrowLeft: -1, Home: "first", End: "last" };
    if (!(e.key in keys)) return;
    e.preventDefault();
    const order = SETTINGS_GROUPS.flatMap((g) => tabs.filter((tab) => tab.group === g.id));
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

  return (
    <div className="animate-fade-in">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-ui-text-primary">{t("settings.page.title")}</h1>
        <p className="mt-1 text-sm text-ui-text-secondary">
          {isAdmin ? t("settings.page.subtitleAdmin") : t("settings.page.subtitleMember")}
        </p>
      </div>

      {/* UX review: tabs in two groups, "Personal" and "Workspace" (Phase 2). UX-27: the WAI-ARIA
          tabs pattern (aria-controls, tabpanel, arrow keys move between tabs). */}
      <div className="tablist-scroll mb-4 flex items-end gap-6" data-tour="settings-tabs">
        {SETTINGS_GROUPS.map((group) => {
          const groupTabs = tabs.filter((tab) => tab.group === group.id);
          if (groupTabs.length === 0) return null;
          return (
            // On phones the tab bar wraps (index.css, .tablist-scroll): the groups wrap too.
            <div key={group.id} className="flex min-w-0 flex-wrap items-end gap-1">
              <span aria-hidden="true" className="shrink-0 pb-2.5 pr-1 text-[11px] font-semibold uppercase tracking-wide text-ui-text-muted">
                {t(group.labelKey)}
              </span>
              <div role="tablist" aria-label={t(group.labelKey)} className="flex flex-wrap items-end gap-1" onKeyDown={onTabKeyDown}>
                {groupTabs.map((tab) => (
                  <button
                    key={tab.id}
                    id={`settings-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    aria-controls="settings-tabpanel"
                    tabIndex={activeTab === tab.id ? 0 : -1}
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
            </div>
          );
        })}
      </div>

      <div id="settings-tabpanel" role="tabpanel" aria-labelledby={`settings-tab-${activeTab}`}>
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
