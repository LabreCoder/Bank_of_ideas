import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import ConfirmDialog from "../Default/ConfirmDialog";
import { PasswordField } from "../auth/AuthShell";
import { useAuth } from "../../context/AuthContext";
import { authApi } from "../../services/auth";
import { Button, Input, Label } from "../ui";
import { formatMemberSince, roleLabel } from "./accountFormat";

const EMPTY_PASSWORDS = { current: "", next: "", confirm: "" };

function Message({ tone, children }) {
  if (!children) return null;
  const tones = {
    error: "text-status-red-fg",
    success: "text-status-emerald-fg",
  };
  return (
    <p role={tone === "error" ? "alert" : "status"} className={`mt-3 text-sm [overflow-wrap:anywhere] ${tones[tone]}`}>
      {children}
    </p>
  );
}

// Settings → "Profile" (UC-10, UC-09; F6 in docs/accounts-and-login/04-phases-1b-1c-execution-log.md).
// Name (= name of the owner linked to the account), e-mail with the current password, read-only
// role, password change and "Sign out of all devices". Deleting your own account
// is an explained lock: an admin does it (UC-12/UC-20).
export default function ProfilePanel() {
  const { user, setUser, signOut } = useAuth();
  const navigate = useNavigate();

  // Account data
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [emailPassword, setEmailPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState(null);

  // Senha
  const [passwords, setPasswords] = useState(EMPTY_PASSWORDS);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState(null);

  // Sign out of all devices
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    setName(user?.name || "");
    setEmail(user?.email || "");
  }, [user?.name, user?.email]);

  if (!user) return null;

  const trimmedName = name.trim();
  const trimmedEmail = email.trim();
  const nameChanged = trimmedName !== (user.name || "");
  const emailChanged = trimmedEmail.toLowerCase() !== (user.email || "").toLowerCase();
  const canSaveProfile =
    !savingProfile && (nameChanged || emailChanged) && trimmedName && trimmedEmail && (!emailChanged || emailPassword);

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    if (!canSaveProfile) return;
    setSavingProfile(true);
    setProfileMsg(null);
    const payload = {};
    if (nameChanged) payload.name = trimmedName;
    if (emailChanged) {
      payload.email = trimmedEmail;
      payload.current_password = emailPassword;
    }
    try {
      const me = await authApi.updateMe(payload);
      setUser(me);
      setEmailPassword("");
      setProfileMsg({ tone: "success", text: "Profile saved." });
    } catch (err) {
      setProfileMsg({ tone: "error", text: err.message || "It was not possible to save your profile." });
    } finally {
      setSavingProfile(false);
    }
  };

  const canChangePassword =
    !savingPassword && passwords.current && passwords.next && passwords.confirm;

  const handleChangePassword = async (event) => {
    event.preventDefault();
    if (!canChangePassword) return;
    setSavingPassword(true);
    setPasswordMsg(null);
    try {
      await authApi.changePassword({
        current_password: passwords.current,
        new_password: passwords.next,
        confirm_password: passwords.confirm,
      });
      setPasswords(EMPTY_PASSWORDS);
      setPasswordMsg({ tone: "success", text: "Password changed. You were signed out on other devices." });
    } catch (err) {
      setPasswordMsg({ tone: "error", text: err.message || "It was not possible to change your password." });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSignOutEverywhere = async () => {
    setSigningOut(true);
    try {
      await signOut({ everywhere: true });
    } catch (err) {
      // Without the server's confirmation the session continues: warn instead of pretending it signed out.
      setSigningOut(false);
      setProfileMsg({ tone: "error", text: err.message || "It was not possible to sign out. Try again." });
      return;
    }
    navigate("/login", { replace: true, state: { signedOut: true } });
  };

  return (
    <>
      <section className="panel" aria-labelledby="settings-profile-title" data-tour="profile">
        <h3 id="settings-profile-title" className="panel-title">
          Profile
        </h3>
        <div className="p-4">
          <form onSubmit={handleSaveProfile} className="grid max-w-xl gap-4" noValidate>
            <div>
              <Label htmlFor="profile-name">Name</Label>
              <Input
                id="profile-name"
                type="text"
                value={name}
                maxLength={200}
                autoComplete="name"
                onChange={(e) => setName(e.target.value)}
              />
              <p className="mt-1 text-xs text-ui-text-muted">This is also your owner name on every idea.</p>
            </div>
            <div>
              <Label htmlFor="profile-email">Email</Label>
              <Input
                id="profile-email"
                type="email"
                value={email}
                maxLength={320}
                autoComplete="email"
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            {emailChanged && (
              <div>
                <PasswordField
                  id="profile-email-password"
                  label="Current password"
                  value={emailPassword}
                  onChange={setEmailPassword}
                />
                <p className="mt-1 text-xs text-ui-text-muted">To change your email, enter your current password.</p>
              </div>
            )}
            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="text-sm font-medium text-ui-text-secondary">Role</dt>
                <dd className="mt-1 text-sm text-ui-text-primary">{roleLabel(user.role)}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-sm font-medium text-ui-text-secondary">Member since</dt>
                <dd className="mt-1 text-sm text-ui-text-primary">{formatMemberSince(user.created_at)}</dd>
              </div>
            </dl>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" variant="primary" size="md" disabled={!canSaveProfile}>
                {savingProfile ? "Saving..." : "Save"}
              </Button>
              {(nameChanged || emailChanged) && !savingProfile && (
                <Button
                  variant="text"
                  size="inline"
                  onClick={() => {
                    setName(user.name || "");
                    setEmail(user.email || "");
                    setEmailPassword("");
                    setProfileMsg(null);
                  }}
                >
                  Cancel
                </Button>
              )}
            </div>
          </form>
          <Message tone={profileMsg?.tone}>{profileMsg?.text}</Message>
        </div>
      </section>

      <section className="panel mt-6" aria-labelledby="settings-password-title">
        <h3 id="settings-password-title" className="panel-title">
          Change password
        </h3>
        <div className="p-4">
          <form onSubmit={handleChangePassword} className="grid max-w-xl gap-4" noValidate>
            <PasswordField
              id="profile-current-password"
              label="Current password"
              value={passwords.current}
              onChange={(value) => setPasswords((p) => ({ ...p, current: value }))}
            />
            <div>
              <PasswordField
                id="profile-new-password"
                label="New password"
                autoComplete="new-password"
                value={passwords.next}
                onChange={(value) => setPasswords((p) => ({ ...p, next: value }))}
              />
              <p className="mt-1 text-xs text-ui-text-muted">Use at least 12 characters. Don&apos;t use your name or email.</p>
            </div>
            <PasswordField
              id="profile-confirm-password"
              label="Confirm new password"
              autoComplete="new-password"
              value={passwords.confirm}
              onChange={(value) => setPasswords((p) => ({ ...p, confirm: value }))}
            />
            <div>
              <Button type="submit" variant="primary" size="md" disabled={!canChangePassword}>
                {savingPassword ? "Changing..." : "Change password"}
              </Button>
            </div>
          </form>
          <Message tone={passwordMsg?.tone}>{passwordMsg?.text}</Message>
        </div>
      </section>

      <section className="panel mt-6" aria-labelledby="settings-sessions-title">
        <h3 id="settings-sessions-title" className="panel-title">
          Your account
        </h3>
        <div className="p-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="min-w-0 flex-1 basis-60 text-sm text-ui-text-secondary">
              Signed in on another computer or phone? Sign out everywhere, including here.
            </p>
            <Button variant="secondary" size="md" onClick={() => setConfirmSignOut(true)}>
              Sign out of all devices
            </Button>
          </div>
          <p className="mt-4 rounded-md border border-ui-border bg-ui-surface-2 p-3 text-sm text-ui-text-secondary">
            To delete your account, ask an admin.
          </p>
        </div>
      </section>

      <ConfirmDialog
        open={confirmSignOut}
        title="Sign out of all devices?"
        message="You will be signed out on every device, including this one. You'll need your password to sign in again."
        confirmLabel="Sign out of all devices"
        tone="primary"
        busy={signingOut}
        onConfirm={handleSignOutEverywhere}
        onCancel={() => setConfirmSignOut(false)}
      />
    </>
  );
}
