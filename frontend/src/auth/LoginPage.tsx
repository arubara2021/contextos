import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuthContext } from "./AuthProvider";
import { enterDevPreview, exitDevPreview } from "../api";
import { ROUTES } from "../constants";
import { AuthLayout } from "../components/auth/AuthLayout";
import { AuthBrandScene } from "../components/auth/AuthBrandScene";
import { AuthFormPanel } from "../components/auth/AuthFormPanel";
import { AuthField } from "../components/auth/AuthField";
import { AuthPasswordField } from "../components/auth/AuthPasswordField";
import { Button } from "../components/shared/Button";

export function LoginPage() {
  const { login, isAuthenticated, authenticating, error, clearError } =
    useAuthContext();

  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});

  const from = (location.state as { from?: string } | null)?.from ?? ROUTES.dive;
  const previewParam = import.meta.env.DEV
    ? new URLSearchParams(location.search).get("preview")
    : null;
  const previewRedirectRef = useRef(previewParam === "1");

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    if (previewParam === "1") {
      previewRedirectRef.current = true;
      enterDevPreview();
      navigate(ROUTES.cortex, { replace: true });
    } else if (previewParam === "0") {
      previewRedirectRef.current = false;
      exitDevPreview();
    }
  }, [previewParam, navigate]);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (import.meta.env.DEV && previewRedirectRef.current) {
      navigate(ROUTES.cortex, { replace: true });
      return;
    }
    navigate(from, { replace: true });
  }, [isAuthenticated, navigate, from]);

  const validate = () => {
    const next: { email?: string; password?: string } = {};
    const normalizedEmail = email.trim();

    if (!normalizedEmail) {
      next.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      next.email = "Enter a valid email address";
    }

    if (!password) {
      next.password = "Password is required";
    }

    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    clearError();
    if (!validate()) return;

    try {
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch {
      return;
    }
  };

  const handleDevPreview = () => {
    if (!import.meta.env.DEV) return;
    previewRedirectRef.current = true;
    enterDevPreview();
    navigate(ROUTES.cortex, { replace: true });
  };

  if (isAuthenticated) {
    return null;
  }

  return (
    <AuthLayout
      brand={
        <AuthBrandScene
          title="Memories that stay legible."
          subtitle="Documents and conversations become living knowledge — extracted once, retrieved cleanly, and honest about what is fading."
          facts={[
            { value: "1024-d", label: "Dense vectors" },
            { value: "3-way", label: "Hybrid recall" },
            { value: "20 slots", label: "Bounded budget" },
          ]}
        />
      }
    >
      <AuthFormPanel
        mode="login"
        title="Welcome back."
        subtitle="Sign in to return to your memory archive."
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          {error && (
            <div
              className="rounded-[11px] border border-[#B4233C]/35 bg-[#B4233C]/10 px-3.5 py-2.5 text-[13px] font-medium text-[#8F192E] dark:border-[#F28496]/35 dark:bg-[#F28496]/10 dark:text-[#FFD1D9]"
              role="alert"
            >
              {error}
            </div>
          )}

          <AuthField
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            enterKeyHint="next"
            placeholder="you@archive.dev"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (fieldErrors.email) {
                setFieldErrors((current) => ({ ...current, email: undefined }));
              }
              if (error) clearError();
            }}
            error={fieldErrors.email}
          />

          <AuthPasswordField
            label="Password"
            autoComplete="current-password"
            enterKeyHint="done"
            placeholder="Enter your password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              if (fieldErrors.password) {
                setFieldErrors((current) => ({ ...current, password: undefined }));
              }
              if (error) clearError();
            }}
            error={fieldErrors.password}
          />

          <Button
            type="submit"
            variant="primary"
            block
            loading={authenticating}
            className="mt-1 h-[44px] w-full rounded-[11px] text-[14px]"
          >
            {authenticating ? "Opening the archive…" : "Enter the archive"}
          </Button>

          {import.meta.env.DEV && (
            <button
              type="button"
              onClick={handleDevPreview}
              className="flex h-[40px] w-full items-center justify-center gap-2 rounded-[11px] border border-[#8C652D]/30 bg-[#8C652D]/10 text-[13px] font-medium text-[#6B4B1F] transition-colors hover:bg-[#8C652D]/15 active:scale-[0.985] dark:border-[#C8A97E]/30 dark:bg-[#C8A97E]/15 dark:text-[#F4EFE6] dark:hover:bg-[#C8A97E]/20"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#8C652D] dark:bg-[#C8A97E]" />
              Explore local preview
            </button>
          )}
        </form>
      </AuthFormPanel>
    </AuthLayout>
  );
}
