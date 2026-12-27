import { useEffect, useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuthContext } from "./AuthProvider";
import { enterDevPreview, exitDevPreview } from "../api";
import { ROUTES } from "../constants";
import { AuthLayout } from "../components/auth/AuthLayout";
import { AuthBrandScene } from "../components/auth/AuthBrandScene";
import { AuthFormPanel } from "../components/auth/AuthFormPanel";
import { AuthField } from "../components/auth/AuthField";
import { AuthPasswordField } from "../components/auth/AuthPasswordField";
import { AuthStrengthMeter } from "../components/auth/AuthStrengthMeter";
import { AuthLegalConsent } from "../components/auth/AuthLegalConsent";
import { Button } from "../components/shared/Button";

export function SignupPage() {
  const { register, isAuthenticated, authenticating, error, clearError } =
    useAuthContext();

  const navigate = useNavigate();
  const location = useLocation();

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [terms, setTerms] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const params = new URLSearchParams(location.search);
    const q = params.get("preview");
    if (q === "1") {
      enterDevPreview();
      navigate(ROUTES.cortex, { replace: true });
    } else if (q === "0") {
      exitDevPreview();
    }
  }, [location.search, navigate]);

  useEffect(() => {
    if (isAuthenticated) {
      navigate(ROUTES.cortex, { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const clearFieldError = (key: string) => {
    if (fieldErrors[key]) {
      setFieldErrors((current) => ({ ...current, [key]: "" }));
    }
    if (error) clearError();
  };

  const validate = () => {
    const next: Record<string, string> = {};

    if (displayName.trim().length < 2) {
      next.displayName = "Name must be at least 2 characters";
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = "Enter a valid email address";
    }

    if (password.length < 8) {
      next.password = "Password must be at least 8 characters";
    } else if (
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      next.password = "Use uppercase, lowercase, and a number";
    }

    if (confirmPassword !== password) {
      next.confirmPassword = "Passwords do not match";
    }

    if (!terms) {
      next.terms = "You must accept the terms to continue";
    }

    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    clearError();
    if (!validate()) return;

    try {
      await register(email.trim(), password, displayName.trim());
      navigate(ROUTES.cortex, { replace: true });
    } catch {
      return;
    }
  };

  const handleDevPreview = () => {
    if (!import.meta.env.DEV) return;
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
          title="Start remembering everything."
          subtitle="One account distills every document and conversation into a living graph that strengthens with recall and fades honestly."
          facts={[
            { value: "7 types", label: "Concept nodes" },
            { value: "6 edges", label: "Semantic links" },
            { value: "1 graph", label: "Living archive" },
          ]}
        />
      }
    >
      <AuthFormPanel
        mode="signup"
        title="Begin remembering."
        subtitle="Create your workspace in under a minute."
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5" noValidate>
          {error && (
            <div
              className="rounded-[11px] border border-[#B4233C]/35 bg-[#B4233C]/10 px-3.5 py-2.5 text-[13px] font-medium text-[#8F192E] dark:border-[#F28496]/35 dark:bg-[#F28496]/10 dark:text-[#FFD1D9]"
              role="alert"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
            <AuthField
              label="Name"
              type="text"
              autoComplete="name"
              enterKeyHint="next"
              placeholder="Ada Lovelace"
              value={displayName}
              onChange={(event) => {
                setDisplayName(event.target.value);
                clearFieldError("displayName");
              }}
              error={fieldErrors.displayName}
            />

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
                clearFieldError("email");
              }}
              error={fieldErrors.email}
            />
          </div>

          <AuthPasswordField
            label="Password"
            autoComplete="new-password"
            enterKeyHint="next"
            placeholder="Create a strong password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              clearFieldError("password");
            }}
            error={fieldErrors.password}
          />

          {password.length > 0 && <AuthStrengthMeter password={password} />}

          <AuthPasswordField
            label="Confirm password"
            autoComplete="new-password"
            enterKeyHint="done"
            placeholder="Repeat your password"
            value={confirmPassword}
            onChange={(event) => {
              setConfirmPassword(event.target.value);
              clearFieldError("confirmPassword");
            }}
            error={fieldErrors.confirmPassword}
          />

          <AuthLegalConsent
            checked={terms}
            onChange={(nextChecked) => {
              setTerms(nextChecked);
              clearFieldError("terms");
            }}
            error={fieldErrors.terms}
          />

          <Button
            type="submit"
            variant="primary"
            block
            loading={authenticating}
            className="mt-1 h-[44px] w-full rounded-[11px] text-[14px]"
          >
            {authenticating ? "Creating your archive…" : "Create my archive"}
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
