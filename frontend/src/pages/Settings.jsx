import { useState } from "react";
import CategoriesPanel from "../components/Settings/CategoriesPanel";
import ThemePanel from "../components/Settings/ThemePanel";
import OwnersPanel from "../components/Settings/OwnersPanel";
import SoundPanel from "../components/Settings/SoundPanel";

const TABS = [
  { id: "categories", label: "Categories" },
  { id: "owners", label: "Owners" },
  { id: "theme", label: "Appearance" },
  { id: "sound", label: "Sound" },
];

export default function Settings() {
  const [activeTab, setActiveTab] = useState("categories");

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-ui-text-primary">Settings</h2>
        <p className="mt-1 text-sm text-ui-text-secondary">Categories, owners and how the app looks and sounds.</p>
      </div>

      <div role="tablist" aria-label="Settings sections" className="tablist-scroll flex gap-2 mb-4">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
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

      {activeTab === "categories" && <CategoriesPanel />}
      {activeTab === "owners" && <OwnersPanel />}
      {activeTab === "theme" && <ThemePanel />}
      {activeTab === "sound" && <SoundPanel />}
    </div>
  );
}