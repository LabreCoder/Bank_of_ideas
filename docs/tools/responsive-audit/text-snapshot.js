// Text snapshot of the interface (docs/translation/01-analysis-plan-and-execution.md, Part 2 §7).
// Opens every page (and a few open states: menus, dialogs, forms) with the mocked API and records
// everything a person can read or hear: the visible text, plus accessibility names, tooltips,
// placeholders and the options of every <select>.
// Used to prove that moving the texts into the translation files did not change the English:
//   node text-snapshot.js > before.json   (before the change)
//   node text-snapshot.js > after.json    (after the change)
//   node text-snapshot.js --compare before.json after.json
// LANG=pt-BR opens the pages in Portuguese (account language), to read the translation.
// Run like audit.js (see docs/01-handoff.md §4.1).
const { chromium } = require("playwright");
const fs = require("fs");
const fx = require("./fixtures");

const BASE = process.env.BASE || "http://172.19.0.4:5173";
const LANG = process.env.LANG_UI || "en";

if (process.argv[2] === "--compare") {
  const [a, b] = [process.argv[3], process.argv[4]].map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
  let diffs = 0;
  for (const page of new Set([...Object.keys(a), ...Object.keys(b)])) {
    for (const part of ["text", "attrs"]) {
      const left = a[page]?.[part] || [];
      const right = b[page]?.[part] || [];
      const removed = left.filter((x) => !right.includes(x));
      const added = right.filter((x) => !left.includes(x));
      if (removed.length || added.length) {
        diffs += removed.length + added.length;
        console.log(`== ${page} (${part})`);
        removed.forEach((x) => console.log(`  - ${x}`));
        added.forEach((x) => console.log(`  + ${x}`));
      }
    }
  }
  console.log(diffs ? `${diffs} difference(s)` : "identical");
  process.exit(diffs ? 1 : 0);
}

function apiResponse(url, method, body, pg) {
  const p = new URL(url).pathname.replace(/^\/api/, "");
  if (p === "/auth/token/check") return { email: fx.me.email, name: fx.me.name };
  if (p === "/trash/" && method === "GET") return fx.trash;
  if (p === "/auth/me/onboarding") {
    if (pg.onboarding === "new") return fx.onboardingNew;
    if (pg.onboarding === "account") return fx.onboardingAccount;
    if (pg.onboarding === "none") return { ...fx.onboarding, active: false, current_tour: null, current_step: null };
    return fx.onboarding;
  }
  if (method === "GET") {
    if (p === "/auth/me") return { ...fx.me, language: LANG };
    if (p === "/auth/status") return { admin_exists: true };
    if (p === "/users/") return fx.users;
    if (p === "/auth-events/") return fx.authEvents;
    if (p === "/category/") return fx.categories;
    if (p === "/owner/") return fx.owners;
    if (p === "/ideas/") return fx.ideas;
    if (p === "/planning/") return fx.plannings;
    if (p === "/cycle/") return fx.cycles;
    let m;
    if ((m = p.match(/^\/ideas\/(\d+)$/))) return fx.ideas.find((x) => x.id == m[1]);
    if ((m = p.match(/^\/planning\/(\d+)$/))) return fx.plannings.find((x) => x.id == m[1]);
    if ((m = p.match(/^\/cycle\/(\d+)$/))) return fx.cycles.find((x) => x.id == m[1]);
    return [];
  }
  try { return JSON.parse(body || "{}"); } catch { return {}; }
}

const click = (name) => async (pg) => pg.getByRole("button", { name }).first().click();
const tab = (name) => async (pg) => pg.getByRole("tab", { name }).first().click();

// "none" = no tour open, so the balloon does not cover the page (the tours have their own pages below).
const PAGES = [
  { name: "dashboard", url: "/dashboard" },
  { name: "dashboard-week", url: "/dashboard", calView: "week" },
  { name: "dashboard-day", url: "/dashboard", calView: "day" },
  { name: "ideas", url: "/ideas" },
  { name: "ideas-new", url: "/ideas/new" },
  { name: "ideas-1", url: "/ideas/1" },
  { name: "ideas-1-edit", url: "/ideas/1", after: click(/^(Edit|Editar)$/) },
  { name: "planning", url: "/planning" },
  { name: "planning-new", url: "/planning/new" },
  { name: "planning-1", url: "/planning/1" },
  { name: "cycle", url: "/cycle" },
  { name: "cycle-new", url: "/cycle", after: click(/New cycle|Novo ciclo/i) },
  { name: "cycle-detail", url: "/cycle/1" },
  { name: "settings-categories", url: "/settings?tab=categories" },
  { name: "settings-owners", url: "/settings?tab=owners" },
  { name: "settings-appearance", url: "/settings?tab=appearance" },
  { name: "settings-people", url: "/settings?tab=people" },
  { name: "settings-profile", url: "/settings?tab=profile" },
  { name: "settings-users", url: "/settings?tab=users" },
  { name: "settings-users-invite", url: "/settings?tab=users", after: click(/Invite|Convidar/) },
  { name: "settings-tours", url: "/settings?tab=tours" },
  { name: "settings-trash", url: "/settings?tab=trash" },
  { name: "account-menu", url: "/ideas", after: click(/Account menu|Menu da conta/) },
  { name: "account-menu-tours", url: "/ideas", after: async (pg) => { await click(/Account menu|Menu da conta/)(pg); await click(/All tours|Todos os tours/)(pg); } },
  { name: "login", url: "/login", anonymous: true },
  { name: "accept-invite", url: "/accept-invite#token=audit-token", anonymous: true },
  { name: "reset-password", url: "/reset-password#token=audit-token", anonymous: true },
  { name: "forgot-password", url: "/forgot-password", anonymous: true },
  { name: "tour-welcome", url: "/dashboard", onboarding: "new" },
  { name: "tour-balloon", url: "/ideas", onboarding: "tour" },
  { name: "tour-bridge", url: "/dashboard", onboarding: "tour" },
  { name: "tour-account-step", url: "/ideas", onboarding: "account" },
];

// Runs in the page: everything readable, one entry per line or attribute.
function capture() {
  const visible = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return false;
    return el.getClientRects().length > 0 || el.closest("[class*='sr-only']") !== null;
  };
  const text = document.body.innerText
    .split("\n")
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const attrs = new Set();
  for (const el of document.querySelectorAll("[aria-label],[title],[placeholder],[alt],[aria-description]")) {
    if (!visible(el)) continue;
    for (const a of ["aria-label", "title", "placeholder", "alt", "aria-description"]) {
      const v = el.getAttribute(a);
      if (v && v.trim()) attrs.add(`${a}: ${v.replace(/\s+/g, " ").trim()}`);
    }
  }
  for (const opt of document.querySelectorAll("select option")) {
    if (opt.closest("select") && visible(opt.closest("select"))) attrs.add(`option: ${opt.textContent.replace(/\s+/g, " ").trim()}`);
  }
  for (const el of document.querySelectorAll(".sr-only")) {
    const v = el.textContent.replace(/\s+/g, " ").trim();
    if (v) attrs.add(`sr-only: ${v}`);
  }
  return { text: [...new Set(text)].sort(), attrs: [...attrs].sort() };
}

(async () => {
  const browser = await chromium.launch();
  const out = {};
  for (const pg of PAGES) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: LANG === "pt-BR" ? "pt-BR" : "en-US" });
    await ctx.addInitScript(({ calView }) => {
      try {
        localStorage.setItem("content-planner-mode", "dark");
        localStorage.setItem("content-planner-text-size", "default");
        localStorage.setItem("content-planner-dashboard-calendar-view", calView || "month");
      } catch {}
    }, { calView: pg.calView });
    const page = await ctx.newPage();
    await page.clock.setFixedTime(new Date("2026-11-22T10:00:00"));
    const onboarding = pg.onboarding || "none";
    await page.route("**/audio/**", (r) => r.abort());
    await page.route("**/api/**", async (route) => {
      const req = route.request();
      if (pg.anonymous && new URL(req.url()).pathname.endsWith("/auth/me")) {
        await route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ detail: "Not signed in." }) });
        return;
      }
      const body = apiResponse(req.url(), req.method(), req.postData(), { ...pg, onboarding: onboarding === "tour" ? undefined : onboarding });
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body ?? {}) });
    });
    try {
      await page.goto(BASE + pg.url, { waitUntil: "networkidle" });
      await page.waitForTimeout(500);
      if (pg.after) { await pg.after(page); await page.waitForTimeout(500); }
      out[pg.name] = await page.evaluate(capture);
    } catch (e) {
      out[pg.name] = { error: e.message.split("\n")[0] };
    }
    await ctx.close();
  }
  await browser.close();
  process.stdout.write(JSON.stringify(out, null, 1));
})();
