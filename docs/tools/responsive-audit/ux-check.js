// UX re-check (docs/ux-review/01-analysis-plan-and-execution.md, Part 1 §7).
// Same mocked API and fixtures as audit.js, but with no tour open. It takes plain
// screenshots of every screen at 1280 px (light) and reproduces the findings that can be
// seen on screen (UX-03 to UX-16). Run it like audit.js, with `node ux-check.js`
// (docs/01-handoff.md §4.1). Output: shots/ux/<lang>/*.png and shots/ux/<lang>/log.json.
// The checks use the English labels, so run them with LANG_UI=en; another language only
// gives the screenshots.
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const fx = require("./fixtures");

const BASE = process.env.BASE || "http://172.19.0.4:5173";
const LANG = process.env.LANG_UI || "en";
const OUT = path.join(__dirname, "shots", "ux", LANG);
fs.mkdirSync(OUT, { recursive: true });
const onboardingOff = { ...fx.onboarding, welcome_seen: true, active: false, current_tour: null, current_step: null };

function api(url, method, body, opt) {
  const p = new URL(url).pathname.replace(/^\/api/, "");
  if (opt.fail && opt.fail.test(p) && method === "GET") return { status: 500, body: { detail: "Server error (simulated)." } };
  if (opt.expire && opt.expire() && !p.startsWith("/auth")) return { status: 401, body: { detail: "Not signed in." } };
  if (p === "/auth/me/onboarding") return { body: onboardingOff };
  if (method === "GET") {
    if (p === "/auth/me") return { body: { ...fx.me, language: LANG } };
    if (p === "/auth/status") return { body: { admin_exists: true } };
    const map = { "/users/": fx.users, "/auth-events/": fx.authEvents, "/category/": fx.categories, "/owner/": fx.owners, "/ideas/": fx.ideas, "/planning/": fx.plannings, "/cycle/": fx.cycles };
    if (map[p]) return { body: map[p] };
    let m;
    if ((m = p.match(/^\/ideas\/(\d+)$/))) return { body: fx.ideas.find((x) => x.id == m[1]) };
    if ((m = p.match(/^\/planning\/(\d+)$/))) return { body: fx.plannings.find((x) => x.id == m[1]) };
    if ((m = p.match(/^\/cycle\/(\d+)$/))) return { body: fx.cycles.find((x) => x.id == m[1]) };
    return { body: [] };
  }
  let b = {};
  try { b = JSON.parse(body || "{}"); } catch {}
  if (method === "POST" && p === "/cycle/") b = { id: 99, status: "Waiting Start", plannings: [], ...b };
  return { body: b };
}

const log = [];
const note = (k, v) => { log.push({ check: k, result: v }); console.log(k, "=>", JSON.stringify(v)); };

async function open(browser, url, opt = {}) {
  const ctx = await browser.newContext({ viewport: { width: opt.w || 1280, height: 900 } });
  await ctx.addInitScript(({ calView }) => {
    localStorage.setItem("content-planner-mode", "light");
    localStorage.setItem("content-planner-text-size", "default");
    localStorage.setItem("content-planner-dashboard-calendar-view", calView || "month");
  }, { calView: opt.calView });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date("2026-11-22T10:00:00"));
  await page.route("**/api/**", async (route) => {
    const r = route.request();
    const res = api(r.url(), r.method(), r.postData(), opt);
    await route.fulfill({ status: res.status || 200, contentType: "application/json", body: JSON.stringify(res.body ?? {}) });
  });
  await page.route("**/audio/**", (r) => r.abort());
  await page.goto(BASE + url, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  return { ctx, page };
}
const shot = (page, name, full = true) => page.screenshot({ path: path.join(OUT, name + ".png"), fullPage: full });
const safe = async (name, fn) => { try { await fn(); } catch (e) { note(name, "ERROR " + e.message.split("\n")[0]); } };

(async () => {
  const browser = await chromium.launch();

  // 1. Plain screens, no tour balloon.
  const screens = [
    ["dashboard", "/dashboard"], ["ideas", "/ideas"], ["ideas-detail", "/ideas/1"], ["ideas-new", "/ideas/new"],
    ["planning", "/planning"], ["planning-detail", "/planning/1"], ["planning-new", "/planning/new"],
    ["cycles", "/cycle"], ["cycle-detail", "/cycle/1"], ["settings-default", "/settings"],
    ["settings-profile", "/settings?tab=profile"], ["settings-categories", "/settings?tab=categories"],
    ["settings-owners", "/settings?tab=owners"], ["settings-users", "/settings?tab=users"],
    ["settings-appearance", "/settings?tab=appearance"], ["settings-sound", "/settings?tab=sound"], ["settings-tours", "/settings?tab=tours"],
  ];
  for (const [name, url] of screens) {
    await safe(name, async () => {
      const { ctx, page } = await open(browser, url);
      await shot(page, name);
      const info = await page.evaluate(() => ({
        title: document.title,
        h1: [...document.querySelectorAll("h1")].map((h) => h.innerText.trim()),
        h2first: document.querySelector("main h2")?.innerText.trim() || null,
        selectedTab: document.querySelector('[role=tab][aria-selected=true]')?.innerText.trim() || null,
      }));
      note("page:" + name, info);
      await ctx.close();
    });
  }

  // 2. Top bar menus.
  await safe("menus", async () => {
    const { ctx, page } = await open(browser, "/dashboard");
    const header = page.locator("body > div header").first();
    note("topbar:buttons", await header.locator("button, a").evaluateAll((els) => els.map((e) => (e.getAttribute("aria-label") || e.innerText || "").trim()).filter(Boolean)));
    await page.getByRole("button", { name: /Account menu/ }).click(); await page.waitForTimeout(300);
    await shot(page, "menu-user", false);
    note("menu:user", (await header.innerText()).split("\n").map((s) => s.trim()).filter(Boolean));
    await page.keyboard.press("Escape");
    await ctx.close();
  });

  // UX-07: Ideas, stage tab only → is the bar's "Clear filters" visible?
  await safe("UX-07", async () => {
    const { ctx, page } = await open(browser, "/ideas");
    await page.getByRole("button", { name: /^Draft/ }).first().click().catch(async () => page.getByRole("tab", { name: /^Draft/ }).click());
    await page.waitForTimeout(300);
    const clearAfterTab = await page.getByRole("button", { name: "Clear filters" }).count();
    await page.getByPlaceholder(/Search/).fill("zzz"); await page.waitForTimeout(400);
    const clearAfterSearch = await page.getByRole("button", { name: "Clear filters" }).count();
    await shot(page, "UX-07-ideas-filtered");
    await page.getByRole("button", { name: "Clear filters" }).first().click(); await page.waitForTimeout(300);
    const tabAfterBarClear = await page.locator('[aria-pressed=true], [role=tab][aria-selected=true]').allInnerTexts();
    note("UX-07", { clearButtonsWithOnlyTab: clearAfterTab, clearButtonsWithTabAndSearch: clearAfterSearch, selectedAfterFirstClear: tabAfterBarClear });
    await ctx.close();
  });

  // UX-05: Dashboard with the full calendar left in Day view → click a day in "Next deliveries".
  for (const view of ["month", "day"]) {
    await safe("UX-05-" + view, async () => {
      const { ctx, page } = await open(browser, "/dashboard", { calView: view });
      const cell = page.locator('button[aria-label*="due"]:not([disabled])').first();
      const label = await cell.getAttribute("aria-label");
      await cell.click(); await page.waitForTimeout(400);
      const dialog = await page.locator('[role=dialog]').count();
      if (view === "day") await shot(page, "UX-05-day-view-click", false);
      note("UX-05:" + view, { clicked: label, dialogOpened: dialog > 0 });
      await ctx.close();
    });
  }

  // UX-11: "Week of" suggestions.
  await safe("UX-11", async () => {
    const { ctx, page } = await open(browser, "/dashboard");
    const links = page.locator('#empty-week-title ~ div a, section[aria-labelledby="empty-week-title"] a');
    const n = await links.count();
    const hrefs = await links.evaluateAll((els) => els.map((e) => e.innerText.trim() + " -> " + e.getAttribute("href")));
    if (n) { await links.first().click(); await page.waitForTimeout(400); }
    const nameValue = n ? await page.locator("form input").first().inputValue() : null;
    note("UX-11", { suggestions: hrefs, nameFieldAfterClick: nameValue, url: page.url() });
    await ctx.close();
  });

  // UX-09: exits on New idea.
  await safe("UX-09", async () => {
    const { ctx, page } = await open(browser, "/ideas/new");
    const exits = await page.locator("main button").evaluateAll((els) => els.map((e) => e.innerText.trim()).filter((t) => /Cancel|Ideas|Back/.test(t)));
    note("UX-09", { exitButtons: exits });
    await ctx.close();
  });

  // UX-04: planning detail, typing a new checklist item → Plan panel says unsaved?
  await safe("UX-04", async () => {
    const { ctx, page } = await open(browser, "/planning/1");
    const before = await page.getByText(/Unsaved changes/).count();
    await page.getByPlaceholder(/New item/).fill("Draft a caption"); await page.waitForTimeout(300);
    const after = await page.getByText(/Unsaved changes/).count();
    const saveEnabled = await page.getByRole("button", { name: /^Save$/ }).isEnabled();
    await shot(page, "UX-04-planning-new-item-typed");
    note("UX-04", { unsavedBefore: before, unsavedAfterTypingChecklistItem: after, planSaveEnabled: saveEnabled });
    await ctx.close();
  });

  // UX-08: Unbind in the cycle page → confirmation?
  await safe("UX-08", async () => {
    const { ctx, page } = await open(browser, "/cycle/1");
    const before = await page.getByRole("button", { name: /^Unbind/ }).count();
    await page.getByRole("button", { name: /^Unbind/ }).first().click(); await page.waitForTimeout(500);
    const dialogs = await page.locator('[role=dialog], [role=alertdialog]').count();
    const after = await page.getByRole("button", { name: /^Unbind/ }).count();
    const status = await page.locator('[role=status], [aria-live]').allInnerTexts();
    note("UX-08", { unbindButtonsBefore: before, confirmDialog: dialogs > 0, unbindButtonsAfter: after, liveMessages: status.filter(Boolean) });
    // Delete cycle confirmation look and button order.
    await page.getByRole("button", { name: /Delete cycle/ }).first().click(); await page.waitForTimeout(300);
    await shot(page, "UX-08-delete-cycle-confirm");
    const order = await page.locator('[role=alertdialog] button, [role=dialog] button').allInnerTexts();
    note("UX-08:delete-cycle-buttons", order);
    await ctx.close();
  });
  await safe("UX-08-planning", async () => {
    const { ctx, page } = await open(browser, "/planning/1");
    await page.getByRole("button", { name: /Delete planning/ }).first().click(); await page.waitForTimeout(300);
    await shot(page, "UX-08-delete-planning-confirm");
    note("UX-08:delete-planning-buttons", await page.locator('[role=alertdialog] button, [role=dialog] button').allInnerTexts());
    await ctx.close();
  });

  // UX-10: create a cycle in the modal → where do we land?
  await safe("UX-10", async () => {
    const { ctx, page } = await open(browser, "/cycle");
    await page.getByRole("button", { name: /New cycle/i }).click(); await page.waitForTimeout(300);
    await shot(page, "UX-10-new-cycle-modal", false);
    const dlg = page.locator('[role=dialog]');
    await dlg.locator("input").first().fill("January");
    await dlg.locator('input[type=date]').first().fill("2027-01-01");
    await dlg.getByRole("button", { name: /Create cycle/ }).click(); await page.waitForTimeout(600);
    const live = await page.locator('[role=status], [aria-live]').allInnerTexts();
    note("UX-10", { urlAfterCreate: page.url().replace(BASE, ""), dialogStillOpen: await dlg.count(), liveMessages: live.filter(Boolean) });
    await ctx.close();
  });

  // UX-03: create an idea → feedback?
  await safe("UX-03", async () => {
    const { ctx, page } = await open(browser, "/ideas/new");
    await page.locator("form input").first().fill("UX check idea");
    await page.getByRole("button", { name: /^Save$/ }).click(); await page.waitForTimeout(700);
    await shot(page, "UX-03-after-create-idea", false);
    const live = await page.locator('[role=status], [role=alert], [aria-live]').allInnerTexts();
    note("UX-03", { urlAfterCreate: page.url().replace(BASE, ""), liveMessages: live.filter(Boolean) });
    await ctx.close();
  });

  // UX-01: Ideas drawer button vs list vocabulary.
  await safe("UX-01", async () => {
    const { ctx, page } = await open(browser, "/planning");
    note("UX-01:planning-controls", {
      tabs: await page.locator("main button").evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, " ").trim()).filter((t) => /^(All|Draft|Shaping|In progress|Shipped|Archived)/.test(t))),
      showInactive: await page.getByText(/Show inactive/).count(),
    });
    await ctx.close();
    const r = await open(browser, "/ideas/1");
    note("UX-01:idea-drawer-buttons", await r.page.locator('[role=dialog] button, [role=dialog] a').allInnerTexts());
    await r.ctx.close();
  });

  // UX-06: the session expires on a write (text typed in "New item"), then Esc.
  await safe("UX-06", async () => {
    let expired = false;
    const { ctx, page } = await open(browser, "/planning/1", { expire: () => expired });
    expired = true;
    await page.getByPlaceholder(/New item/).fill("Typed before expiry");
    await page.getByRole("button", { name: /^Mark done$/ }).click(); await page.waitForTimeout(800);
    const dlg = await page.locator('[role=dialog]').count();
    await shot(page, "UX-06-session-expired", false);
    const text = dlg ? (await page.locator('[role=dialog]').innerText()).replace(/\s+/g, " ") : null;
    await page.keyboard.press("Escape"); await page.waitForTimeout(1000);
    note("UX-06", { dialogShown: dlg > 0, dialogText: text, urlAfterEsc: page.url().replace(BASE, "") });
    await ctx.close();
  });

  // UX-16: lists fail to load (500). The query retries twice, so wait before looking.
  for (const [name, url] of [["dashboard", "/dashboard"], ["ideas", "/ideas"], ["planning", "/planning"]]) {
    await safe("UX-16-" + name, async () => {
      const { ctx, page } = await open(browser, url, { fail: /^\/(ideas|planning)\/$/ });
      await page.waitForTimeout(7000);
      await shot(page, "UX-16-load-error-" + name);
      note("UX-16:" + name, {
        alerts: await page.locator('[role=alert]').count(),
        retry: await page.getByRole("button", { name: /Retry|Try again/ }).count(),
        mainText: (await page.locator("main").innerText()).replace(/\s+/g, " ").slice(0, 400),
      });
      await ctx.close();
    });
  }

  // UX-12 / UX-14: Sound and Appearance texts.
  await safe("UX-12", async () => {
    const { ctx, page } = await open(browser, "/settings?tab=sound");
    note("UX-12:dev-note-visible", await page.getByText(/temporarily for testing/).count());
    await ctx.close();
    const r = await open(browser, "/settings?tab=appearance");
    note("UX-14:appearance-has-dark-switch", { pointerText: await r.page.getByText(/sun\/moon switch/).count() });
    await r.ctx.close();
  });

  // Mobile top bar (375).
  await safe("mobile", async () => {
    const { ctx, page } = await open(browser, "/dashboard", { w: 375 });
    await shot(page, "mobile-dashboard", false);
    await ctx.close();
  });

  fs.writeFileSync(path.join(OUT, "log.json"), JSON.stringify(log, null, 1));
  await browser.close();
})();
