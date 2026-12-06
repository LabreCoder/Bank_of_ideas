import { useEffect, useState } from "react";
import { usersApi } from "../../services/users";
import { Button } from "../ui";
import { formatDateTime, roleLabel } from "./accountFormat";

// "Security log" (US-17, SEC-10): read-only. There is no edit or delete, on
// purpose, and the screen says so. Never shows token, hash or password (the API doesn't
// even return them).

const PAGE = 100;
const MAX = 500; // API limit (/auth-events/?limit ≤ 500)

const EVENT_LABELS = {
  admin_created: "Admin account created",
  login_success: "Signed in",
  login_failure: "Failed sign-in",
  lockout: "Sign-in locked after failed attempts",
  account_unlocked: "Account unlocked",
  logout: "Signed out",
  logout_all: "Signed out of all devices",
  invite_created: "Invitation link created",
  invite_accepted: "Invitation accepted",
  reset_link_created: "Reset link created",
  password_reset_completed: "Password reset with a link",
  password_changed: "Password changed",
  email_changed: "Email changed",
  user_updated: "Account details updated",
  user_role_changed: "Role changed",
  owner_linked: "Linked owner changed",
  user_deactivated: "Account deactivated",
  user_reactivated: "Account reactivated",
  user_deleted: "Account deleted",
  user_anonymized: "Person anonymized",
  cycles_assigned: "Old cycles assigned",
};

function eventLabel(event) {
  if (EVENT_LABELS[event]) return EVENT_LABELS[event];
  const text = String(event || "").replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function actorLabel(actor) {
  if (actor === "cli") return "Command line";
  return actor || "—";
}

// Short summary of the details that help read the event (before → after).
function detailText(entry) {
  const d = entry.details;
  if (!d || typeof d !== "object") return null;
  if (entry.event === "user_role_changed" && d.from && d.to) return `${roleLabel(d.from)} → ${roleLabel(d.to)}`;
  if (entry.event === "password_reset_completed" && d.by_someone_else) return "With a link created by an admin";
  if (entry.event === "login_failure" && d.where === "change_email") return "Wrong current password when changing email";
  if (entry.event === "login_failure" && d.where === "change_password") return "Wrong current password when changing password";
  if (entry.event === "invite_created" && d.renewed) return "New link; the previous one stopped working";
  if (entry.event === "invite_created" && d.role) return `Role: ${roleLabel(d.role)}`;
  if (entry.event === "cycles_assigned" && typeof d.assigned === "number")
    return `${d.assigned} of ${d.total_unassigned ?? d.assigned} unassigned cycles assigned`;
  if (typeof d.from === "string" && typeof d.to === "string") return `${d.from} → ${d.to}`;
  return null;
}

export default function SecurityLog() {
  const [events, setEvents] = useState([]);
  const [limit, setLimit] = useState(PAGE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async (nextLimit = limit) => {
    setLoading(true);
    setError(null);
    try {
      setEvents(await usersApi.events(nextLimit));
      setLimit(nextLimit);
    } catch (err) {
      setError(err.message || "It was not possible to load the security log.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(PAGE);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mayHaveMore = events.length >= limit && limit < MAX;

  return (
    <section className="panel mt-6" aria-labelledby="settings-security-log-title">
      <h3 id="settings-security-log-title" className="panel-title">
        Security log <small className="num">{events.length}</small>
      </h3>
      <div className="p-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="min-w-0 flex-1 basis-60 text-sm text-ui-text-secondary">
            Security log entries can&apos;t be edited or deleted.
          </p>
          <Button variant="secondary" size="xs" onClick={() => load(limit)} disabled={loading}>
            Refresh
          </Button>
        </div>

        {error && (
          <p role="alert" className="mt-3 text-sm text-status-red-fg">
            {error}
          </p>
        )}

        {loading && events.length === 0 ? (
          <p className="mt-3 text-sm text-ui-text-muted">Loading security log...</p>
        ) : events.length === 0 ? (
          <p className="mt-3 text-sm text-ui-text-muted">No entries yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-ui-border">
            {events.map((entry) => {
              const detail = detailText(entry);
              return (
                <li key={entry.id} className="min-w-0 py-2.5">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                    <p className="min-w-0 text-sm font-medium text-ui-text-primary">{eventLabel(entry.event)}</p>
                    <time dateTime={entry.at} className="text-xs text-ui-text-muted">
                      {formatDateTime(entry.at, "—")}
                    </time>
                  </div>
                  <dl className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-ui-text-secondary">
                    <div className="flex min-w-0 gap-1">
                      <dt className="text-ui-text-muted">By</dt>
                      <dd className="min-w-0 [overflow-wrap:anywhere]">{actorLabel(entry.actor)}</dd>
                    </div>
                    {entry.target && (
                      <div className="flex min-w-0 gap-1">
                        <dt className="text-ui-text-muted">For</dt>
                        <dd className="min-w-0 [overflow-wrap:anywhere]">{entry.target}</dd>
                      </div>
                    )}
                    {entry.ip && (
                      <div className="flex min-w-0 gap-1">
                        <dt className="text-ui-text-muted">IP</dt>
                        <dd className="min-w-0 font-mono [overflow-wrap:anywhere]">{entry.ip}</dd>
                      </div>
                    )}
                  </dl>
                  {detail && <p className="mt-0.5 text-xs text-ui-text-muted [overflow-wrap:anywhere]">{detail}</p>}
                </li>
              );
            })}
          </ul>
        )}

        {mayHaveMore && (
          <div className="mt-3">
            <Button variant="secondary" size="xs" onClick={() => load(Math.min(limit + PAGE, MAX))} disabled={loading}>
              {loading ? "Loading..." : "Show older entries"}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
