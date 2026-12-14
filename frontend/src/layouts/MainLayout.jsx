import { Outlet } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Topbar from "../components/Topbar.jsx";
import AmbientAudio from "../components/AmbientAudio.jsx";
import MobileTabBar from "../components/MobileTabBar.jsx";
import NoticeBanner from "../components/auth/NoticeBanner.jsx";
import SessionExpiredModal from "../components/auth/SessionExpiredModal.jsx";
import { useAuth } from "../context/AuthContext";
import { OnboardingProvider } from "../context/OnboardingContext";
import WelcomeDialog from "../components/onboarding/WelcomeDialog.jsx";
import Coachmark from "../components/onboarding/Coachmark.jsx";
import { ToastProvider } from "../context/ToastContext";
import { useCreateShortcuts } from "../components/NewMenu.jsx";

// This layout wraps every page. <Outlet /> is where React Router
// renders whichever page component matches the current URL
// (Dashboard, Ideas, Planning or Settings).
export default function MainLayout() {
  // Admin switched "Everyone / Only mine": the key remounts the page and the lists are fetched again.
  const { scope, user } = useAuth();
  const { t } = useTranslation();
  // UX review D-5: N / P / C open the idea, planning and cycle forms (never while typing).
  useCreateShortcuts();
  return (
    // Welcome tour (v1): per-account state (key = user.id: another account, another tour).
    <OnboardingProvider key={user?.id ?? "anon"}>
    {/* Toasts (UX review Phase 1): every page can say what just happened. */}
    <ToastProvider>
    <div className="min-h-screen bg-ui-page text-ui-text-primary">
      {/* Accessibility: first Tab stop. Invisible until it gets focus;
          goes straight to the content without going through the top navigation. */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-accent-600 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        {t("layout.skipToContent")}
      </a>
      <Topbar />
      {/* min-w-0: without it, a flex child never shrinks below its
          content (min-width: auto is the Flexbox default). Wide grids,
          like the Dashboard calendar, "push" the whole page wider
          than the screen instead of fitting the available space.
          tabIndex -1: the "Skip to content" link can move focus here. */}
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-[1700px] min-w-0 px-4 pb-24 pt-6 focus:outline-none sm:px-6 md:pb-8 lg:px-8 lg:pt-8"
      >
        <NoticeBanner />
        <Outlet key={scope} />
      </main>
      <MobileTabBar />
      <AmbientAudio />
      <SessionExpiredModal />
      <WelcomeDialog />
      <Coachmark />
    </div>
    </ToastProvider>
    </OnboardingProvider>
  );
}
