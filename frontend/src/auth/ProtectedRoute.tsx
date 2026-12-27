import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuthContext } from "./AuthProvider";
import { ROUTES } from "../constants";
import {
  enterDevPreview,
  exitDevPreview,
  getToken,
  isDevPreviewActive,
  isTokenExpired,
} from "../api";

export function ProtectedRoute() {
  const { isAuthenticated, initializing } = useAuthContext();
  const location = useLocation();

  // Synchronous query check in dev so direct links like /cortex?preview=1
  // set sessionStorage before gating access, preventing redirect loops.
  const devPreviewRequested = (() => {
    if (!import.meta.env.DEV) return false;
    const q = new URLSearchParams(location.search).get("preview");
    if (q === "1") return true;
    if (q === "0") return false;
    return isDevPreviewActive();
  })();

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const q = new URLSearchParams(location.search).get("preview");
    if (q === "1") {
      enterDevPreview();
    } else if (q === "0") {
      exitDevPreview();
    }
  }, [location.search]);

  if (import.meta.env.DEV && devPreviewRequested) {
    return <Outlet />;
  }

  const token = getToken();
  const hasUsableToken = Boolean(token) && !isTokenExpired();

  const restoring = (
    <div className="flex h-[100dvh] items-center justify-center bg-void">
      <div className="flex flex-col items-center gap-4">
        <div className="grid h-7 w-7 place-items-center rounded-full border border-ember/30">
          <span className="h-2 w-2 rounded-full bg-ember" />
        </div>
        <p className="font-mono text-[12px]  tracking-[0.01em] text-stone">
          Restoring session…
        </p>
      </div>
    </div>
  );

  if (initializing) {
    return restoring;
  }

  if (!isAuthenticated && hasUsableToken) {
    return restoring;
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to={ROUTES.login}
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  return <Outlet />;
}
