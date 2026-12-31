import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Icon } from "../shared/Icon";
import { Button } from "../shared/Button";
import { Input } from "../shared/Input";
import { EASE_CINEMATIC } from "../shared/MotionPrimitives";
import { useAuthContext } from "../../auth/AuthProvider";
import { initials } from "../../utils/format";
import { formatFull } from "../../utils/date";

function SavedFlash({ show, label }: { show: boolean; label: string }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.span
          className="set-flash"
          role="status"
          initial={{ opacity: 0, y: -5, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.24, ease: EASE_CINEMATIC }}
        >
          <Icon name="check" size={12} />
          {label}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

export function ProfileSettings() {
  const { user, updateProfile, updatePassword } = useAuthContext();
  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [rotating, setRotating] = useState(false);
  const [rotated, setRotated] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(user?.displayName ?? "");
    setEmail(user?.email ?? "");
  }, [user]);

  const flash = (setter: (value: boolean) => void) => {
    setter(true);
    window.setTimeout(() => setter(false), 2200);
  };

  const handleSave = async () => {
    if (saving) return;
    setProfileError(null);
    setSaving(true);
    try {
      await updateProfile({ displayName: displayName.trim(), email: email.trim() });
      flash(setSaved);
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : "Failed to save profile");
    } finally {
      setSaving(false);
    }
  };

  const handleRotate = async () => {
    setPasswordError(null);
    if (!currentPassword) {
      setPasswordError("Enter your current password");
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError("New password needs at least 6 characters");
      return;
    }
    setRotating(true);
    try {
      await updatePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      flash(setRotated);
    } catch (error) {
      setPasswordError(error instanceof Error ? error.message : "Password update failed");
    } finally {
      setRotating(false);
    }
  };

  return (
    <div className="set-stack">
      {/* Profile sheet */}
      <section className="set-sheet">
        <div className="set-sheet-head">
          <div className="set-sheet-id">
            <span className="set-seal is-avatar" aria-hidden="true">
              {initials(displayName || "?")}
            </span>
            <div className="min-w-0">
              <h2 className="set-sheet-title">Profile</h2>
              <p className="set-sheet-sub">Who the archive answers to</p>
            </div>
          </div>
          <div className="set-head-tools">
            <SavedFlash show={saved} label="Saved" />
          </div>
        </div>

        <div className="set-sheet-body">
          <div className="set-main">
            <div className="set-form-grid">
              <Input
                id="profile-name"
                label="Display name"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
              />
              <Input
                id="profile-email"
                label="Email"
                type="email"
                inputMode="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>

            {profileError && (
              <p role="alert" className="set-error">
                {profileError}
              </p>
            )}

            <div className="set-form-actions">
              <Button
                variant="primary"
                size="sm"
                onClick={() => void handleSave()}
                loading={saving}
              >
                {saving ? "Saving…" : "Save profile"}
              </Button>
            </div>
          </div>

          <aside className="set-margin">
            <span className="set-margin-label">Member since</span>
            <span className="set-margin-value">
              {user ? formatFull(user.createdAt) : "—"}
            </span>
            <span className="set-margin-copy">
              Every memory and graph edge is isolated to this account.
            </span>
          </aside>
        </div>
      </section>

      {/* Security sheet */}
      <section className="set-sheet">
        <div className="set-sheet-head">
          <div className="set-sheet-id">
            <span className="set-seal" aria-hidden="true">
              <Icon name="refresh" size={16} />
            </span>
            <div className="min-w-0">
              <h2 className="set-sheet-title">Security</h2>
              <p className="set-sheet-sub">
                Rotate the key that seals your token
              </p>
            </div>
          </div>
          <div className="set-head-tools">
            <SavedFlash show={rotated} label="Rotated" />
          </div>
        </div>

        <div className="set-sheet-body">
          <div className="set-main">
            <div className="set-form-grid">
              <Input
                id="profile-current"
                label="Current password"
                type="password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
              <Input
                id="profile-new"
                label="New password"
                type="password"
                value={newPassword}
                error={passwordError}
                onChange={(event) => setNewPassword(event.target.value)}
              />
            </div>
            <div className="set-form-actions">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void handleRotate()}
                loading={rotating}
                icon={!rotating ? <Icon name="refresh" size={13} /> : undefined}
              >
                {rotating ? "Rotating…" : "Rotate password"}
              </Button>
            </div>
          </div>

          <aside className="set-margin">
            <span className="set-margin-label">Policy</span>
            <span className="set-margin-value is-brass">bcrypt · 12</span>
            <span className="set-margin-copy">
              Hashed server-side, never stored plain. Tokens expire every 24h.
            </span>
          </aside>
        </div>
      </section>
    </div>
  );
}
