import { lazy, Suspense } from "react";
import { MotionConfig } from "framer-motion";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthProvider";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { ThemeProvider } from "./contexts/ThemeContext";
import { ROUTES } from "./constants";
import { RouteStage, SmoothScroll } from "./components/system/SmoothScroll";

const LandingPage = lazy(() =>
  import("./pages/LandingPage").then((m) => ({ default: m.LandingPage }))
);
const LoginPage = lazy(() =>
  import("./auth/LoginPage").then((m) => ({ default: m.LoginPage }))
);
const SignupPage = lazy(() =>
  import("./auth/SignupPage").then((m) => ({ default: m.SignupPage }))
);
const ShellLayout = lazy(() =>
  import("./components/layout/ShellLayout").then((m) => ({ default: m.ShellLayout }))
);
const CortexPage = lazy(() =>
  import("./pages/CortexPage").then((m) => ({ default: m.CortexPage }))
);
const DivePage = lazy(() =>
  import("./pages/DivePage").then((m) => ({ default: m.DivePage }))
);
const ArchivePage = lazy(() =>
  import("./pages/ArchivePage").then((m) => ({ default: m.ArchivePage }))
);
const SettingsPage = lazy(() =>
  import("./pages/SettingsPage").then((m) => ({ default: m.SettingsPage }))
);
const OnboardingPage = lazy(() =>
  import("./pages/OnboardingPage").then((m) => ({ default: m.OnboardingPage }))
);

function RouteFallback() {
  return (
    <div className="route-fallback" role="status" aria-live="polite" aria-label="Loading">
      <div className="route-fallback-inner">
        <span className="route-fallback-ring" aria-hidden="true" />
        <span className="route-fallback-word">Opening the archive…</span>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <SmoothScroll>
            <AuthProvider>
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  <Route
                    path="/"
                    element={
                      <RouteStage>
                        <LandingPage />
                      </RouteStage>
                    }
                  />
                  <Route
                    path={ROUTES.login}
                    element={
                      <RouteStage>
                        <LoginPage />
                      </RouteStage>
                    }
                  />
                  <Route
                    path={ROUTES.signup}
                    element={
                      <RouteStage>
                        <SignupPage />
                      </RouteStage>
                    }
                  />
                  <Route element={<ProtectedRoute />}>
                    <Route element={<ShellLayout />}>
                      <Route path={ROUTES.cortex} element={<CortexPage />} />
                      <Route path={ROUTES.dive} element={<DivePage />} />
                      <Route
                        path={`${ROUTES.dive}/:sessionId`}
                        element={<DivePage />}
                      />
                      <Route path={ROUTES.archive} element={<ArchivePage />} />
                      <Route path={ROUTES.settings} element={<SettingsPage />} />
                      <Route path={ROUTES.onboarding} element={<OnboardingPage />} />
                    </Route>
                  </Route>
                  <Route path="*" element={<Navigate to="/" />} />
                </Routes>
              </Suspense>
            </AuthProvider>
          </SmoothScroll>
        </BrowserRouter>
      </MotionConfig>
    </ThemeProvider>
  );
}
