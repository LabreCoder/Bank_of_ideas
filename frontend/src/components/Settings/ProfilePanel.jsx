import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useReportDirty } from "../../hooks/useReportDirty";
import ConfirmDialog from "../Default/ConfirmDialog";
import { PasswordField } from "../auth/AuthShell";
import { useAuth } from "../../context/AuthContext";
import { authApi } from "../../services/auth";
import { Button, Input, Label } from "../ui";
import { formatMemberSince, roleLabel } from "./accountFormat";
import LanguagePanel from "./LanguagePanel";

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
export default function ProfilePanel({ onDirtyChange }) {
  const { t } = useTranslation();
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
  // UX review (UX-18): a changed name or email, or anything typed in the password fields,
  // makes Settings ask before switching tabs or leaving.
  useReportDirty(
    onDirtyChange,
    name.trim() !== (user?.name || "") ||
      email.trim() !== (user?.email || "") ||
      Object.values(passwords).some(Boolean)
  );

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
      setProfileMsg({ tone: "success", text: t("settings.profile.saved") });
    } catch (err) {
      setProfileMsg({ tone: "error", text: err.message || t("settings.profile.saveError") });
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
      setPasswordMsg({ tone: "success", text: t("settings.profile.passwordChanged") });
    } catch (err) {
      setPasswordMsg({ tone: "error", text: err.message || t("settings.profile.passwordError") });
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
      setProfileMsg({ tone: "error", text: err.message || t("settings.profile.signOutError") });
      return;
    }
    navigate("/login", { replace: true, state: { signedOut: true } });
  };

  return (
    <>
      <section className="panel" aria-labelledby="settings-profile-title" data-tour="profile">
        <h3 id="settings-profile-title" className="panel-title">
          {t("settings.tabs.profile")}
        </h3>
        <div className="p-4">
          <form onSubmit={handleSaveProfile} className="grid max-w-xl gap-4" noValidate>
            <div>
              <Label htmlFor="profile-name">{t("settings.fields.name")}</Label>
              <Input
                id="profile-name"
                type="text"
                value={name}
                maxLength={200}
                autoComplete="name"
                onChange={(e) => setName(e.target.value)}
              />
              <p className="mt-1 text-xs text-ui-text-muted">{t("settings.profile.nameHint")}</p>
            </div>
            <div>
              <Label htmlFor="profile-email">{t("settings.fields.email")}</Label>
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
                  label={t("settings.fields.currentPassword")}
                  value={emailPassword}
                  onChange={setEmailPassword}
                />
                <p className="mt-1 text-xs text-ui-text-muted">{t("settings.profile.emailPasswordHint")}</p>
              </div>
            )}
            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="text-sm font-medium text-ui-text-secondary">{t("settings.fields.role")}</dt>
                <dd className="mt-1 text-sm text-ui-text-primary">{roleLabel(user.role)}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-sm font-medium text-ui-text-secondary">{t("settings.profile.memberSince")}</dt>
                <dd className="mt-1 text-sm text-ui-text-primary">{formatMemberSince(user.created_at)}</dd>
              </div>
            </dl>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" variant="primary" size="md" disabled={!canSaveProfile}>
                {savingProfile ? t("common.actions.saving") : t("common.actions.save")}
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
                  {t("common.actions.cancel")}
                </Button>
              )}
            </div>
          </form>
          <Message tone={profileMsg?.tone}>{profileMsg?.text}</Message>
        </div>
      </section>

      <LanguagePanel />

      <section className="panel mt-6" aria-labelledby="settings-password-title">
        <h3 id="settings-password-title" className="panel-title">
          {t("settings.profile.changePassword")}
        </h3>
        <div className="p-4">
          <form onSubmit={handleChangePassword} className="grid max-w-xl gap-4" noValidate>
            <PasswordField
              id="profile-current-password"
              label={t("settings.fields.currentPassword")}
              value={passwords.current}
              onChange={(value) => setPasswords((p) => ({ ...p, current: value }))}
            />
            <div>
              <PasswordField
                id="profile-new-password"
                label={t("settings.profile.newPassword")}
                autoComplete="new-password"
                value={passwords.next}
                onChange={(value) => setPasswords((p) => ({ ...p, next: value }))}
              />
              <p className="mt-1 text-xs text-ui-text-muted">{t("settings.profile.passwordHint")}</p>
            </div>
            <PasswordField
              id="profile-confirm-password"
              label={t("settings.profile.confirmPassword")}
              autoComplete="new-password"
              value={passwords.confirm}
              onChange={(value) => setPasswords((p) => ({ ...p, confirm: value }))}
            />
            <div>
              <Button type="submit" variant="primary" size="md" disabled={!canChangePassword}>
                {savingPassword ? t("settings.profile.changing") : t("settings.profile.changePassword")}
              </Button>
            </div>
          </form>
          <Message tone={passwordMsg?.tone}>{passwordMsg?.text}</Message>
        </div>
      </section>

      <section className="panel mt-6" aria-labelledby="settings-sessions-title">
        <h3 id="settings-sessions-title" className="panel-title">
          {t("settings.profile.accountTitle")}
        </h3>
        <div className="p-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="min-w-0 flex-1 basis-60 text-sm text-ui-text-secondary">{t("settings.profile.signOutHint")}</p>
            <Button variant="secondary" size="md" onClick={() => setConfirmSignOut(true)}>
              {t("settings.profile.signOutEverywhere")}
            </Button>
          </div>
          <p className="mt-4 rounded-md border border-ui-border bg-ui-surface-2 p-3 text-sm text-ui-text-secondary">
            {t("settings.profile.deleteHint")}
          </p>
        </div>
      </section>

      <ConfirmDialog
        open={confirmSignOut}
        title={t("settings.profile.signOutConfirmTitle")}
        message={t("settings.profile.signOutConfirmMessage")}
        confirmLabel={t("settings.profile.signOutEverywhere")}
        tone="primary"
        busy={signingOut}
        onConfirm={handleSignOutEverywhere}
        onCancel={() => setConfirmSignOut(false)}
      />
    </>
  );
}
