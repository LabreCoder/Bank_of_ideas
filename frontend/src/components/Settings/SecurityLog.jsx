import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { usersApi } from "../../services/users";
import { Button } from "../ui";
import { formatDateTime, roleLabel } from "./accountFormat";

// "Security log" (US-17, SEC-10): read-only. There is no edit or delete, on
// purpose, and the screen says so. Never shows token, hash or password (the API doesn't
// even return them).

const PAGE = 100;
const MAX = 500; // API limit (/auth-events/?limit ≤ 500)

// Event names come from the API as data: the words are in settings.securityLog.events, keyed by
// the event name. An event the app doesn't know yet is shown from its name ("some_event" → "Some event").
function eventLabel(event, t) {
  const text = String(event || "").replace(/_/g, " ");
  const fallback = text.charAt(0).toUpperCase() + text.slice(1);
  if (!/^\w+$/.test(String(event || ""))) return fallback;
  return t(`settings.securityLog.events.${event}`, { defaultValue: fallback });
}

function actorLabel(actor, t) {
  if (actor === "cli") return t("settings.securityLog.commandLine");
  return actor || "—";
}

// Short summary of the details that help read the event (before → after).
function detailText(entry, t) {
  const d = entry.details;
  if (!d || typeof d !== "object") return null;
  if (entry.event === "user_role_changed" && d.from && d.to) return `${roleLabel(d.from)} → ${roleLabel(d.to)}`;
  if (entry.event === "password_reset_completed" && d.by_someone_else) return t("settings.securityLog.details.resetByAdmin");
  if (entry.event === "login_failure" && d.where === "change_email") return t("settings.securityLog.details.wrongPasswordEmail");
  if (entry.event === "login_failure" && d.where === "change_password")
    return t("settings.securityLog.details.wrongPasswordPassword");
  if (entry.event === "invite_created" && d.renewed) return t("settings.securityLog.details.inviteRenewed");
  if (entry.event === "invite_created" && d.role) return t("settings.securityLog.details.inviteRole", { role: roleLabel(d.role) });
  if (entry.event === "cycles_assigned" && typeof d.assigned === "number")
    return t("settings.securityLog.details.cyclesAssigned", { assigned: d.assigned, total: d.total_unassigned ?? d.assigned });
  if (typeof d.from === "string" && typeof d.to === "string") return `${d.from} → ${d.to}`;
  return null;
}

export default function SecurityLog() {
  const { t } = useTranslation();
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
      setError(err.message || t("settings.securityLog.loadError"));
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
        {t("settings.securityLog.title")} <small className="num">{events.length}</small>
      </h3>
      <div className="p-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="min-w-0 flex-1 basis-60 text-sm text-ui-text-secondary">{t("settings.securityLog.readOnly")}</p>
          <Button variant="secondary" size="xs" onClick={() => load(limit)} disabled={loading}>
            {t("settings.securityLog.refresh")}
          </Button>
        </div>

        {error && (
          <p role="alert" className="mt-3 text-sm text-status-red-fg">
            {error}
          </p>
        )}

        {loading && events.length === 0 ? (
          <p className="mt-3 text-sm text-ui-text-muted">{t("settings.securityLog.loading")}</p>
        ) : events.length === 0 ? (
          <p className="mt-3 text-sm text-ui-text-muted">{t("settings.securityLog.empty")}</p>
        ) : (
          <ul className="mt-3 divide-y divide-ui-border">
            {events.map((entry) => {
              const detail = detailText(entry, t);
              return (
                <li key={entry.id} className="min-w-0 py-2.5">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                    <p className="min-w-0 text-sm font-medium text-ui-text-primary">{eventLabel(entry.event, t)}</p>
                    <time dateTime={entry.at} className="text-xs text-ui-text-muted">
                      {formatDateTime(entry.at, "—")}
                    </time>
                  </div>
                  <dl className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-ui-text-secondary">
                    <div className="flex min-w-0 gap-1">
                      <dt className="text-ui-text-muted">{t("settings.securityLog.by")}</dt>
                      <dd className="min-w-0 [overflow-wrap:anywhere]">{actorLabel(entry.actor, t)}</dd>
                    </div>
                    {entry.target && (
                      <div className="flex min-w-0 gap-1">
                        <dt className="text-ui-text-muted">{t("settings.securityLog.for")}</dt>
                        <dd className="min-w-0 [overflow-wrap:anywhere]">{entry.target}</dd>
                      </div>
                    )}
                    {entry.ip && (
                      <div className="flex min-w-0 gap-1">
                        <dt className="text-ui-text-muted">{t("settings.securityLog.ip")}</dt>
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
              {loading ? t("common.states.loading") : t("settings.securityLog.showOlder")}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
