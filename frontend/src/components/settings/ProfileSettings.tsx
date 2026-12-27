import { useEffect, useState } from "react";
import { Icon } from "../shared/Icon";
import { Button } from "../shared/Button";
import { Input } from "../shared/Input";
import { useAuthContext } from "../../auth/AuthProvider";
import { initials } from "../../utils/format";
import { formatFull } from "../../utils/date";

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
    <div className="flex min-w-0 flex-col gap-4 sm:gap-5">
      {/* Profile card */}
      <section className="w-full min-w-0 overflow-hidden rounded-[16px] border border-[#03122B]/15 bg-white shadow-[0_1px_2px_rgba(3,18,43,0.04),0_10px_26px_-18px_rgba(3,18,43,0.2)] dark:border-[#E2D1BD]/15 dark:bg-[#0A1D3A]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#03122B]/10 px-4 py-3.5 sm:px-5 sm:py-4 dark:border-[#E2D1BD]/10">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-9 w-9 flex-none place-items-center rounded-full border border-[#8C652D]/25 bg-[#8C652D]/10 font-display text-[13px] font-semibold text-[#8C652D] dark:border-[#C8A97E]/30 dark:bg-[#C8A97E]/15 dark:text-[#C8A97E]">
              {initials(displayName || "?")}
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-[15px] font-semibold text-[#03122B] dark:text-[#F4EFE6]">
                Profile
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[#525B6C] dark:text-[#9E9487]">
                Who the archive answers to
              </p>
            </div>
          </div>
          {saved && (
            <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#8C652D] dark:text-[#C8A97E]">
              <Icon name="check" size={12} />
              Saved
            </span>
          )}
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_216px] lg:gap-6">
          <div className="min-w-0 space-y-4">
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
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
              <p role="alert" className="text-[12.5px] font-medium text-[#B4233C] dark:text-[#F28496]">
                {profileError}
              </p>
            )}

            <Button
              variant="primary"
              size="sm"
              onClick={() => void handleSave()}
              loading={saving}
            >
              {saving ? "Saving…" : "Save profile"}
            </Button>
          </div>

          <aside className="flex min-w-0 flex-col justify-between gap-2 rounded-[12px] border border-[#03122B]/10 bg-[#F7F2EA] p-4 dark:border-[#E2D1BD]/10 dark:bg-[#051329]">
            <span className="text-[12px] font-medium text-[#525B6C] dark:text-[#9E9487]">
              Member since
            </span>
            <span className="font-display text-[17px] font-semibold text-[#03122B] dark:text-[#F4EFE6]">
              {user ? formatFull(user.createdAt) : "—"}
            </span>
            <span className="text-[12px] leading-relaxed text-[#344156] dark:text-[#C8BFAE]">
              Every memory and graph edge is isolated to this account.
            </span>
          </aside>
        </div>
      </section>

      {/* Security card */}
      <section className="w-full min-w-0 overflow-hidden rounded-[16px] border border-[#03122B]/15 bg-white shadow-[0_1px_2px_rgba(3,18,43,0.04),0_10px_26px_-18px_rgba(3,18,43,0.2)] dark:border-[#E2D1BD]/15 dark:bg-[#0A1D3A]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#03122B]/10 px-4 py-3.5 sm:px-5 sm:py-4 dark:border-[#E2D1BD]/10">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] border border-[#03122B]/15 bg-[#F7F2EA] text-[#344156] dark:border-[#E2D1BD]/15 dark:bg-[#051329] dark:text-[#C8BFAE]">
              <Icon name="refresh" size={16} />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-[15px] font-semibold text-[#03122B] dark:text-[#F4EFE6]">
                Security
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[#525B6C] dark:text-[#9E9487]">
                Rotate the key that seals your token
              </p>
            </div>
          </div>
          {rotated && (
            <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#8C652D] dark:text-[#C8A97E]">
              <Icon name="check" size={12} />
              Rotated
            </span>
          )}
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_216px] lg:gap-6">
          <div className="min-w-0 space-y-4">
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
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

          <aside className="flex min-w-0 flex-col justify-between gap-2 rounded-[12px] border border-[#03122B]/10 bg-[#F7F2EA] p-4 dark:border-[#E2D1BD]/10 dark:bg-[#051329]">
            <span className="text-[12px] font-medium text-[#525B6C] dark:text-[#9E9487]">
              Policy
            </span>
            <span className="font-display text-[17px] font-semibold text-[#8C652D] tabular-nums dark:text-[#C8A97E]">
              bcrypt · 12
            </span>
            <span className="text-[12px] leading-relaxed text-[#344156] dark:text-[#C8BFAE]">
              Hashed server-side, never stored plain. Tokens expire every 24h.
            </span>
          </aside>
        </div>
      </section>
    </div>
  );
}
