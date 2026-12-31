import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuthContext } from "./AuthProvider";
import { enterDevPreview, exitDevPreview } from "../api";
import { ROUTES } from "../constants";
import { AuthLayout } from "../components/auth/AuthLayout";
import { AuthBrandScene } from "../components/auth/AuthBrandScene";
import { AuthFormPanel } from "../components/auth/AuthFormPanel";
import { AuthField } from "../components/auth/AuthField";
import { AuthPasswordField } from "../components/auth/AuthPasswordField";
import { Button } from "../components/shared/Button";
import { Icon } from "../components/shared/Icon";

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
          title={
            <>
              Memories that stay <em>legible.</em>
            </>
          }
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
        title={
          <>
            Welcome <em>back.</em>
          </>
        }
        subtitle="Sign in to return to your memory archive."
      >
        <>
          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            {error && (
              <div className="auth-alert" role="alert">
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
              className="auth-submit"
            >
              {authenticating ? "Opening the archive…" : "Enter the archive"}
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
            New to ContextOS?{" "}
            <Link to={ROUTES.signup}>Create an account</Link>
          </p>
        </>
      </AuthFormPanel>
    </AuthLayout>
  );
}
