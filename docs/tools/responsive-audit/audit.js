const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const fx = require("./fixtures");

const BASE = process.env.BASE || "http://172.19.0.4:5173";
// LANG_UI=pt-BR: the account language is Portuguese, so the whole app opens in Portuguese
// (docs/translation/01-analysis-plan-and-execution.md, phase 5). Shots then go to shots/pt-BR.
const LANG = process.env.LANG_UI || "en";
const OUT = path.join(__dirname, "shots", ...(LANG === "en" ? [] : [LANG]));
fs.mkdirSync(OUT, { recursive: true });

function apiResponse(url, method, body, pg = {}) {
  const p = new URL(url).pathname.replace(/^\/api/, "");
  // Login (1C): simulated admin session; the link token is always "valid".
  if (p === "/auth/token/check") return { email: fx.me.email, name: fx.me.name };
  // Tours (docs/tours-and-help/04-plan-and-execution.md §9): simulated progress (GET and PUT return the same shape).
  if (p === "/auth/me/onboarding") {
    if (pg.onboarding === "new") return fx.onboardingNew;
    if (pg.onboarding === "account") return fx.onboardingAccount;
    return fx.onboarding;
  }
  if (method === "GET") {
    if (p === "/trash/") return fx.trash;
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

const PAGES = [
  // Stage 2: the full calendar opens expanded; the cycle detail has its own URL.
  { name: "dashboard", url: "/dashboard" },
  { name: "dashboard-week", url: "/dashboard", calView: "week" },
  { name: "dashboard-day", url: "/dashboard", calView: "day" },
  { name: "ideas", url: "/ideas" },
  { name: "ideas-new", url: "/ideas/new" },
  { name: "ideas-1", url: "/ideas/1" },
  { name: "planning", url: "/planning" },
  { name: "planning-new", url: "/planning/new" },
  { name: "planning-1", url: "/planning/1" },
  { name: "cycle", url: "/cycle" },
  { name: "cycle-detail", url: "/cycle/1" },
  { name: "settings-categories", url: "/settings" },

  { name: "settings-theme", url: "/settings", after: async (pg) => pg.getByRole("tab", { name: /Appearance|Theme|Aparência/ }).click() },
  // UX review Phase 2: the Sound tab is gone (sound lives in the top bar's Preferences); People
  // joined Owners and Users.
  { name: "settings-people", url: "/settings", after: async (pg) => pg.getByRole("tab", { name: /^(People|Pessoas)$/ }).click() },
  // Login (phase 1C): new tabs and public screens.
  { name: "settings-profile", url: "/settings?tab=profile" },
  { name: "settings-users", url: "/settings?tab=users" },
  { name: "login", url: "/login", anonymous: true },
  { name: "accept-invite", url: "/accept-invite#token=audit-token", anonymous: true },
  { name: "reset-password", url: "/reset-password#token=audit-token", anonymous: true },
  { name: "forgot-password", url: "/forgot-password", anonymous: true },
  // Tours: welcome, Tours tab and the account menu balloon (the other screens already
  // show the balloon on the Dashboard or the bridge in the corner).
  { name: "tour-welcome", url: "/dashboard", onboarding: "new" },
  { name: "tour-show-me-category", url: "/settings?tab=appearance" },
  { name: "settings-tours", url: "/settings?tab=tours" },
  { name: "settings-trash", url: "/settings?tab=trash" },
  { name: "tour-account-menu", url: "/ideas", onboarding: "account" },
];

const WIDTHS = [320, 375, 414, 768, 1024, 1280, 1440, 1920];
const CONFIGS = [
  ...WIDTHS.map((w) => ({ w, mode: "dark", size: "default" })),
  { w: 375, mode: "light", size: "default" },
  { w: 1280, mode: "light", size: "default" },
  { w: 375, mode: "dark", size: "xlarge" },
  { w: 320, mode: "light", size: "xlarge" },
];

// Runs in page
function measure() {
  const vw = window.innerWidth;
  const de = document.documentElement;
  const desc = (el) => {
    const cls = typeof el.className === "string" ? el.className : (el.getAttribute("class") || "");
    const txt = (el.innerText || el.getAttribute("aria-label") || el.value || "").replace(/\s+/g, " ").trim().slice(0, 60);
    const r = el.getBoundingClientRect();
    return { tag: el.tagName.toLowerCase(), cls: cls.slice(0, 200), txt, w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right) };
  };
  const visible = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  const clipsX = (el) => ["hidden", "auto", "scroll", "clip"].includes(getComputedStyle(el).overflowX);
  const all = [...document.body.querySelectorAll("*")];
  const overflow = de.scrollWidth > vw;
  const offenders = [];
  for (const el of all) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.right <= vw + 1) continue;
    // skip if any ancestor clips X
    let a = el.parentElement, clipped = false;
    while (a && a !== document.body) { if (clipsX(a)) { clipped = true; break; } a = a.parentElement; }
    if (clipped) continue;
    const pr = el.parentElement.getBoundingClientRect();
    if (el.parentElement === document.body || pr.right <= vw + 1) offenders.push(desc(el));
  }
  // internal horizontal scrollers
  const scrollers = [];
  for (const el of all) {
    if (!visible(el)) continue;
    const ox = getComputedStyle(el).overflowX;
    if ((ox === "auto" || ox === "scroll") && el.scrollWidth > el.clientWidth + 1) {
      const d = desc(el); d.scrollW = el.scrollWidth; d.clientW = el.clientWidth; d.txt = d.txt.slice(0, 30); scrollers.push(d);
    }
  }
  // small targets
  const small = [];
  let interactiveCount = 0;
  for (const el of document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=tab], [role=button]')) {
    if (!visible(el)) continue;
    interactiveCount++;
    const r = el.getBoundingClientRect();
    let w = r.width, h = r.height;
    // checkbox/radio inside label: use label size
    if ((el.type === "checkbox" || el.type === "radio") && el.closest("label")) {
      const lr = el.closest("label").getBoundingClientRect(); w = Math.max(w, lr.width); h = Math.max(h, lr.height);
    }
    if (w < 24 || h < 24) small.push(desc(el));
  }
  // clipped text: overflow hidden/ellipsis where content is cut
  const clipped = [];
  for (const el of all) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    if (cs.overflowX !== "hidden" && cs.overflowX !== "clip" && cs.textOverflow !== "ellipsis") continue;
    if (!el.innerText || !el.innerText.trim()) continue;
    if (el.scrollWidth > el.clientWidth + 1 || (cs.webkitLineClamp && cs.webkitLineClamp !== "none" && el.scrollHeight > el.clientHeight + 1)) {
      const d = desc(el); d.full = el.innerText.replace(/\s+/g, " ").trim().slice(0, 100); d.lineClamp = cs.webkitLineClamp; clipped.push(d);
    }
  }
  return { vw, scrollWidth: de.scrollWidth, overflow, offenders: offenders.slice(0, 15), scrollers: scrollers.slice(0, 10), smallCount: small.length, interactiveCount, small, clipped: clipped.slice(0, 25) };
}

(async () => {
  const browser = await chromium.launch();
  const results = [];
  const only = process.env.ONLY ? process.env.ONLY.split(",") : null;
  for (const cfg of CONFIGS) {
    const tag = `${cfg.w}-${cfg.mode}${cfg.size !== "default" ? "-" + cfg.size : ""}`;
    for (const pg of PAGES) {
      if (only && !only.includes(pg.name)) continue;
      const ctx = await browser.newContext({ viewport: { width: cfg.w, height: 900 } });
      await ctx.addInitScript(({ mode, size, calView }) => {
        try {
          localStorage.setItem("content-planner-mode", mode);
          localStorage.setItem("content-planner-text-size", size);
          localStorage.setItem("content-planner-dashboard-calendar-view", calView || "month");
        } catch {}
      }, { mode: cfg.mode, size: cfg.size, calView: pg.calView });
      const page = await ctx.newPage();
      await page.clock.setFixedTime(new Date("2026-11-22T10:00:00"));
      await page.route("**/api/**", async (route) => {
        const req = route.request();
        // Public screens: visitor without a session (/auth/me answers 401).
        if (pg.anonymous && new URL(req.url()).pathname.endsWith("/auth/me")) {
          await route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ detail: "Not signed in." }) });
          return;
        }
        const body = apiResponse(req.url(), req.method(), req.postData(), pg);
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body ?? {}) });
      });
      // block audio
      await page.route("**/audio/**", (r) => r.abort());
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      try {
        await page.goto(BASE + pg.url, { waitUntil: "networkidle" });
        await page.waitForTimeout(400);
        if (pg.after) { await pg.after(page); await page.waitForTimeout(400); }
        const m = await page.evaluate(measure);
        const file = path.join(OUT, `${pg.name}__${tag}.png`);
        await page.screenshot({ path: file, fullPage: true });
        results.push({ page: pg.name, cfg: tag, ...m, errors, shot: file });
        console.log(tag, pg.name, "overflow:", m.overflow, m.scrollWidth, "small:", m.smallCount, "clipped:", m.clipped.length, errors.length ? "ERR " + errors[0] : "");
      } catch (e) {
        console.log("FAIL", tag, pg.name, e.message.split("\n")[0]);
        results.push({ page: pg.name, cfg: tag, fail: e.message });
      }
      // extras at 375 dark default
      if (cfg.w === 375 && cfg.mode === "dark" && cfg.size === "default") {
        try {
          if (pg.name === "dashboard") {
            // Stage 2: the hamburger menu is gone; on phones navigation is the bottom bar (extras.js measures it).
            // Day modal: a day with plannings in the "next 7 days" card.
            await page.evaluate(() => window.scrollTo(0, 0));
            const cell = page.locator('button[aria-label*="planning(s) due"]:not([disabled])').first();
            await cell.scrollIntoViewIfNeeded();
            await cell.click();
            await page.waitForTimeout(400);
            const mm = await page.evaluate(measure);
            await page.screenshot({ path: path.join(OUT, `extra__day-modal__375.png`) });
            results.push({ page: "dashboard-day-modal", cfg: tag, ...mm, shot: path.join(OUT, `extra__day-modal__375.png`) });
          }
          if (pg.name === "cycle") {
            await page.getByRole("button", { name: /New cycle|Novo ciclo/i }).click();
            await page.waitForTimeout(400);
            const mm = await page.evaluate(measure);
            await page.screenshot({ path: path.join(OUT, `extra__new-cycle-modal__375.png`) });
            results.push({ page: "cycle-new-modal", cfg: tag, ...mm, shot: path.join(OUT, `extra__new-cycle-modal__375.png`) });
          }
        } catch (e) { console.log("EXTRA FAIL", pg.name, e.message.split("\n")[0]); }
      }
      await ctx.close();
    }
  }
  fs.writeFileSync(path.join(__dirname, LANG === "en" ? "results.json" : `results.${LANG}.json`), JSON.stringify(results, null, 1));
  await browser.close();
})();
