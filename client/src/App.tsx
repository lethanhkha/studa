import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { AppShell } from "./components/layout/AppShell";
import { Skeleton } from "./components/ui/Skeleton";
import { LoginScreen } from "./features/auth/LoginScreen";
import { useAuth } from "./features/auth/useAuth";
import { getClientPlatform } from "./lib/api/client";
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

  function handleToggleTheme(event?: MouseEvent) {
    const nextTheme = theme === "light" ? "dark" : "light";
    const prefersReduced =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    if (focusMode || prefersReduced || typeof document.startViewTransition !== "function") {
      setTheme(nextTheme);
      return;
    }

    const x =
      event && typeof event.clientX === "number" && event.clientX > 0
        ? event.clientX
        : window.innerWidth * 0.14;
    const y =
      event && typeof event.clientY === "number" && event.clientY > 0
        ? event.clientY
        : 32;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );

    const transition = document.startViewTransition(() => {
      flushSync(() => {
        document.documentElement.dataset.theme = nextTheme;
        setTheme(nextTheme);
      });
    });

    void transition.ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 580,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          pseudoElement: "::view-transition-new(root)",
        },
      );
    });
  }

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
          await login({ email, password, platform: getClientPlatform() });
        }}
        isSubmitting={isLoggingIn}
        error={loginError}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        focusMode={focusMode}
      />
    );
  }

  return (
    <AppShell
      userEmail={user.email}
      theme={theme}
      onToggleTheme={handleToggleTheme}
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
