// Screens before sign-in (login, invite, password reset, forgot password, no admin yet),
// the session-expired dialog and the session check.
export default {
  signIn: "Sign in",
  signingIn: "Signing in…",
  signInError: "Couldn't sign in.",
  fields: {
    email: "Email",
    password: "Password",
    name: "Name",
    confirmPassword: "Confirm password",
  },
  password: {
    show: "Show password",
    hide: "Hide password",
  },
  login: {
    subtitle: "Welcome back to Bank of Ideas.",
    footer: "Accounts are created by an admin. Ask yours for an invitation.",
    signedOut: "You have signed out.",
    remember: "Keep me signed in on this device",
  },
  // Session check before the app opens (components/auth/RequireAuth.jsx).
  guard: {
    unreachable: "Couldn't reach Bank of Ideas. Check your connection and try again.",
    retry: "Try again",
    loading: "Loading…",
  },
  sessionExpired: {
    title: "Your session has expired",
    text: "Sign in again to continue. What you typed is still here.",
    // UX-06: leaving the dialog signs out and loses what was typed, so the button says so.
    signOut: "Sign out",
  },
  forgot: {
    title: "Forgot password?",
    text: "Password resets are handled by your admin. Ask them for a reset link.",
    back: "Back to sign in",
  },
  noAdmin: {
    title: "No admin yet",
    subtitle: "This Bank of Ideas has no accounts yet.",
    text: "Ask the person who runs the server to create one with:",
    then: "Then reload this page and sign in.",
  },
  // Accepting an invite and resetting a password (pages/auth/TokenPasswordPage.jsx).
  token: {
    invite: {
      title: "Welcome to Bank of Ideas",
      subtitle: "Choose a password to finish creating your account.",
      invalid: "This invitation link is no longer valid. Ask an admin for a new one.",
      submit: "Create account",
      busy: "Creating account…",
    },
    reset: {
      title: "Choose a new password",
      subtitle: "You'll be signed in after saving it.",
      invalid: "This reset link is no longer valid. Ask an admin for a new one.",
      submit: "Save new password",
      busy: "Saving…",
      newLabel: "New password",
    },
    checking: "Checking your link…",
    goToSignIn: "Go to sign in",
    rules: "Use at least 12 characters. Don't use your name or email.",
    mismatch: "Passwords don't match.",
    saveError: "Couldn't save the password.",
  },
};
