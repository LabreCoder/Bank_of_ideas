import { createBrowserRouter, Navigate } from "react-router-dom";
import MainLayout from "./layouts/MainLayout.jsx";
import { routes } from "./router/routes.jsx";
import RequireAuth from "./components/auth/RequireAuth.jsx";
import Login from "./pages/auth/Login.jsx";
import TokenPasswordPage from "./pages/auth/TokenPasswordPage.jsx";
import ForgotPassword from "./pages/auth/ForgotPassword.jsx";

// Data router (createBrowserRouter) em vez de <BrowserRouter>: é o que permite
// usar useBlocker para confirmar a saída de telas com alterações não salvas (D01/D02).
export const router = createBrowserRouter([
  // Login (fase 1C): telas públicas, fora do MainLayout.
  { path: "login", element: <Login /> },
  { path: "accept-invite", element: <TokenPasswordPage purpose="invite" /> },
  { path: "reset-password", element: <TokenPasswordPage purpose="reset" /> },
  { path: "forgot-password", element: <ForgotPassword /> },
  {
    // MainLayout renders the top bar once, and all pages below share it via <Outlet />.
    // RequireAuth: sem sessão vai para /login?next=… (UC-04).
    element: (
      <RequireAuth>
        <MainLayout />
      </RequireAuth>
    ),
    children: [
      // "/" vai direto para o Dashboard.
      { index: true, element: <Navigate to="/dashboard" replace /> },
      ...routes,
    ],
  },
]);
