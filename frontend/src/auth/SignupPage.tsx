import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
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
import { Icon } from "../components/shared/Icon";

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
          title={
            <>
              Start <em>remembering</em> everything.
            </>
          }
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
        title={
          <>
            Begin <em>remembering.</em>
          </>
        }
        subtitle="Create your workspace in under a minute."
      >
        <>
          <form onSubmit={handleSubmit} className="auth-form auth-form--tight" noValidate>
            {error && (
              <div className="auth-alert" role="alert">
                {error}
              </div>
            )}

            <div className="auth-form-row">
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
              className="auth-submit"
            >
              {authenticating ? "Creating your archive…" : "Create my archive"}
            </Button>

            {import.meta.env.DEV && (
              <button
                type="button"
                onClick={handleDevPreview}
                className="auth-dev"
              >
                <Icon name="graph" size={15} />
                Explore local preview
              </button>
            )}
          </form>

          <p className="auth-footnote">
            Already keeping an archive?{" "}
            <Link to={ROUTES.login}>Sign in</Link>
          </p>
        </>
      </AuthFormPanel>
    </AuthLayout>
  );
}
