// Extra interactive states: mobile bottom bar, sound panel, day modal, new cycle modal,
// cycle filter popover and cycle detail page.
// Stage 2: the hamburger menu is gone (on phones navigation is the bottom bar) and the cycle
// detail became its own page (/cycle/:id).
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const fx = require("./fixtures");
const BASE = process.env.BASE || "http://172.19.0.4:5173";
const OUT = path.join(__dirname, "shots");
fs.mkdirSync(OUT, { recursive: true });

function api(url, method, body) {
  const p = new URL(url).pathname.replace(/^\/api/, "");
  if (method !== "GET") { try { return JSON.parse(body || "{}"); } catch { return {}; } }
  const map = {
    "/category/": fx.categories, "/owner/": fx.owners, "/ideas/": fx.ideas, "/planning/": fx.plannings,
    "/cycle/": fx.cycles,
    // Login (1C): simulated admin session.
    "/auth/me": fx.me, "/auth/status": { admin_exists: true }, "/users/": fx.users, "/auth-events/": fx.authEvents,
    // Tour (v1): list and balloon/bridge present on every screen.
    "/auth/me/onboarding": fx.onboarding,
  };
  if (map[p]) return map[p];
  let m;
  if ((m = p.match(/^\/ideas\/(\d+)$/))) return fx.ideas.find((x) => x.id == m[1]);
  if ((m = p.match(/^\/planning\/(\d+)$/))) return fx.plannings.find((x) => x.id == m[1]);
  if ((m = p.match(/^\/cycle\/(\d+)$/))) return fx.cycles.find((x) => x.id == m[1]);
  return [];
}

async function open(browser, w, url) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.clock.setFixedTime(new Date("2026-11-22T10:00:00"));
  await page.route("**/api/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(api(r.request().url(), r.request().method(), r.request().postData()) ?? {}) }));
  await page.route("**/audio/**", (r) => r.abort());
  await page.goto(BASE + url, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  return { ctx, page, errors };
}

const metrics = () => {
  const vw = innerWidth;
  const small = [];
  for (const el of document.querySelectorAll("button, a[href], input:not([type=hidden]), select, textarea, [role=tab]")) {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if (r.width < 24 || r.height < 24) small.push(`${el.tagName} ${Math.round(r.width)}x${Math.round(r.height)} ${(el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 30)}`);
  }
  const nav = [...document.querySelectorAll('nav[aria-label="Main"]')].find((n) => getComputedStyle(n).position === "fixed" && n.getBoundingClientRect().height > 0);
  let navInfo = null;
  if (nav) {
    const r = nav.getBoundingClientRect();
    const links = [...nav.querySelectorAll("a")].map((a) => {
      const lr = a.getBoundingClientRect();
      const t = a.querySelector("span");
      return { label: (a.innerText || "").trim(), w: Math.round(lr.width), h: Math.round(lr.height), cut: !!t && t.scrollWidth > t.clientWidth + 1, out: lr.left < -1 || lr.right > vw + 1 };
    });
    navInfo = { l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height), links };
  }
  const dlg = [...document.querySelectorAll('[role="dialog"]')].find((d) => d.getBoundingClientRect().height > 0);
  const dr = dlg && dlg.getBoundingClientRect();
  return {
    sw: document.documentElement.scrollWidth,
    vw,
    nav: navInfo,
    dialog: dr ? { l: Math.round(dr.left), r: Math.round(dr.right), t: Math.round(dr.top), b: Math.round(dr.bottom), h: Math.round(dr.height), sh: dlg.scrollHeight, ch: dlg.clientHeight, out: dr.left < -1 || dr.right > vw + 1 } : null,
    small,
  };
};

async function step(out, key, fn) {
  try { out[key] = await fn(); }
  catch (e) { out[key] = { fail: e.message.split("\n")[0] }; console.log("EXTRA FAIL", key, out[key].fail); }
}

(async () => {
  const b = await chromium.launch();
  const out = {};
  for (const w of [320, 375, 768]) {
    await step(out, `dashboard-${w}`, async () => {
      const { ctx, page, errors } = await open(b, w, "/dashboard");
      const res = {};
      if (w < 768) {
        await page.screenshot({ path: path.join(OUT, `extra__mobile-bar__${w}.png`) });
        res.bottombar = await page.evaluate(metrics);
      }
      // UX review D-6: the sound controls live in "Preferences" (with the language).
      await page.getByRole("button", { name: /^(Preferences|Preferências):/ }).click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(OUT, `extra__sound-panel__${w}.png`) });
      res.soundpanel = await page.evaluate(metrics);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(200);
      // Login (1C): user menu at the top.
      await page.getByRole("button", { name: /Account menu/ }).click();
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(OUT, `extra__user-menu__${w}.png`) });
      res.usermenu = await page.evaluate(() => {
        const vw = innerWidth;
        // 2026-12-06: the menu became a "disclosure" (no role="menu"); the panel is the button's aria-controls.
        const b = document.querySelector('button[aria-label^="Account menu"]');
        const m = b && document.getElementById(b.getAttribute("aria-controls"));
        const r = m && m.getBoundingClientRect();
        return { sw: document.documentElement.scrollWidth, vw, dialog: r ? { l: Math.round(r.left), r: Math.round(r.right), out: r.left < -1 || r.right > vw + 1 } : null };
      });
      await page.keyboard.press("Escape");
      await page.waitForTimeout(200);
      await page.locator('button[aria-label*="planning(s) due"]:not([disabled])').first().click();
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT, `extra__day-modal__${w}.png`) });
      res.daymodal = await page.evaluate(metrics);
      res.errors = errors;
      await ctx.close();
      return res;
    });

    await step(out, `newcycle-${w}`, async () => {
      const { ctx, page, errors } = await open(b, w, "/cycle");
      await page.getByRole("button", { name: /New Cycle/i }).click();
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT, `extra__new-cycle-modal__${w}.png`) });
      const res = { ...(await page.evaluate(metrics)), errors };
      await ctx.close();
      return res;
    });

    await step(out, `cyclefilter-${w}`, async () => {
      const { ctx, page, errors } = await open(b, w, "/cycle");
      const fbtn = page.locator("button").filter({ hasText: /Filter/i }).first();
      if (!(await fbtn.count())) { await ctx.close(); return { skipped: "no filter button" }; }
      await fbtn.click();
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT, `extra__cycle-filter-popover__${w}.png`), fullPage: true });
      const res = { ...(await page.evaluate(metrics)), errors };
      await ctx.close();
      return res;
    });

    await step(out, `cycledetail-${w}`, async () => {
      const { ctx, page, errors } = await open(b, w, "/cycle/1");
      await page.screenshot({ path: path.join(OUT, `extra__cycle-detail-viewport__${w}.png`) });
      const res = { ...(await page.evaluate(metrics)), errors };
      await ctx.close();
      return res;
    });
  }
  fs.writeFileSync(path.join(__dirname, "extras.json"), JSON.stringify(out, null, 1));

  // Short summary: sideways scrolling, dialog going off screen, clipped bar tabs, JS errors.
  const issues = [];
  const check = (key, m) => {
    if (!m || m.skipped) return;
    if (m.fail) return issues.push(`${key}: FAIL ${m.fail}`);
    if (m.sw > m.vw) issues.push(`${key}: page ${m.sw}px > ${m.vw}px`);
    if (m.dialog && m.dialog.out) issues.push(`${key}: dialog off-screen L${m.dialog.l} R${m.dialog.r}`);
    if (m.nav) for (const l of m.nav.links) if (l.cut || l.out) issues.push(`${key}: bottom bar "${l.label}" ${l.cut ? "cut" : "off-screen"}`);
    if (m.errors && m.errors.length) issues.push(`${key}: JS ${m.errors[0]}`);
  };
  for (const [k, v] of Object.entries(out)) {
    if (v && (v.bottombar || v.soundpanel || v.daymodal)) {
      for (const sub of ["bottombar", "soundpanel", "usermenu", "daymodal"]) check(`${k}/${sub}`, v[sub] && { ...v[sub], errors: v.errors });
    } else check(k, v);
  }
  console.log(`extras: ${Object.keys(out).length} groups, ${issues.length} issue(s)`);
  for (const i of issues) console.log("  " + i);
  await b.close();
})();
