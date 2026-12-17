import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "react-router-dom";
// Translations first: the language must be set before anything renders.
import "./i18n";
import { router } from "./App.jsx";
import "@fontsource-variable/inter";
// App name font (SIL Open Font License), latin subset only: the name has no accents.
import "@fontsource/bowlby-one/latin-400.css";
import "./index.css";
import { ThemeProvider } from "./context/ThemeContext";
import { SoundProvider } from "./context/SoundContext";
import { AuthProvider } from "./context/AuthContext";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./queryClient";

// This is the actual entry point of the app — Vite injects this file
// through the <script> tag in index.html. The router itself is defined in App.jsx.
// QueryClientProvider: list cache across pages (queryClient.js).
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <SoundProvider>
          <AuthProvider>
            <RouterProvider router={router} />
          </AuthProvider>
        </SoundProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </React.StrictMode>
);
