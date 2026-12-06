import { Link } from "react-router-dom";
import { AuthShell } from "../../components/auth/AuthShell";

// UC-07, phase 1 (no e-mail server): guidance only. In phase 1.1, with SMTP,
// it becomes the self-service form.
export default function ForgotPassword() {
  return (
    <AuthShell title="Forgot password?">
      <p className="text-sm text-ui-text-secondary">
        Password resets are handled by your admin. Ask them for a reset link.
      </p>
      <Link to="/login" className="mt-4 inline-block text-sm font-medium text-ui-accent hover:text-ui-accent-strong">
        Back to sign in
      </Link>
    </AuthShell>
  );
}
