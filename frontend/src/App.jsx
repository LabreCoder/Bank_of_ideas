import { createBrowserRouter, Navigate } from "react-router-dom";
import MainLayout from "./layouts/MainLayout.jsx";
import { routes } from "./router/routes.jsx";
import RequireAuth from "./components/auth/RequireAuth.jsx";
import Login from "./pages/auth/Login.jsx";
import TokenPasswordPage from "./pages/auth/TokenPasswordPage.jsx";
import ForgotPassword from "./pages/auth/ForgotPassword.jsx";

// Data router (createBrowserRouter) instead of <BrowserRouter>: it is what allows
// using useBlocker to confirm leaving screens with unsaved changes (D01/D02).
export const router = createBrowserRouter([
  // Login (phase 1C): public screens, outside MainLayout.
  { path: "login", element: <Login /> },
  { path: "accept-invite", element: <TokenPasswordPage purpose="invite" /> },
  { path: "reset-password", element: <TokenPasswordPage purpose="reset" /> },
  { path: "forgot-password", element: <ForgotPassword /> },
  {
    // MainLayout renders the top bar once, and all pages below share it via <Outlet />.
    // RequireAuth: without a session it goes to /login?next=… (UC-04).
    element: (
      <RequireAuth>
        <MainLayout />
      </RequireAuth>
    ),
    children: [
      // "/" goes straight to the Dashboard.
      { index: true, element: <Navigate to="/dashboard" replace /> },
      ...routes,
    ],
  },
]);
