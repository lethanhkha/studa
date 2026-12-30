import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { AppShell } from "./components/layout/AppShell";
import { Skeleton } from "./components/ui/Skeleton";
import { LoginScreen } from "./features/auth/LoginScreen";
import { useAuth } from "./features/auth/useAuth";
import { useFocusMode } from "./lib/theme/skyward-helpers";

const queryClient = new QueryClient();

function readInitialTheme(): "light" | "dark" {
  const saved = window.localStorage.getItem("studa-theme");
  if (saved === "light" || saved === "dark") return saved;
  return "light";
}

function StudaRoot() {
  const { user, isLoading, isLoggingIn, loginError, login, logout } = useAuth();
  const [theme, setTheme] = useState<"light" | "dark">(readInitialTheme);
  const { focusMode, toggleFocusMode } = useFocusMode();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("studa-theme", theme);
  }, [theme]);

  if (isLoading) {
    return (
      <div
        className="h-full flex items-center justify-center p-6"
        style={{ backgroundColor: "var(--bg-canvas)" }}
      >
        <div className="w-full max-w-xs flex flex-col gap-3">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        onLogin={async (email, password) => {
          await login({ email, password, platform: "web" });
        }}
        isSubmitting={isLoggingIn}
        error={loginError}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === "light" ? "dark" : "light"))}
        focusMode={focusMode}
      />
    );
  }

  return (
    <AppShell
      userEmail={user.email}
      theme={theme}
      onToggleTheme={() => setTheme((prev) => (prev === "light" ? "dark" : "light"))}
      focusMode={focusMode}
      onToggleFocusMode={toggleFocusMode}
      onLogout={async () => {
        await logout();
      }}
    />
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <StudaRoot />
    </QueryClientProvider>
  );
}
