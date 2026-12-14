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
  // opt.fail: a regex, or a function (path) => boolean, for GETs that answer 500.
  const failing = typeof opt.fail === "function" ? opt.fail(p) : Boolean(opt.fail && opt.fail.test(p));
  if (failing && method === "GET") return { status: 500, body: { detail: "Server error (simulated)." } };
  // opt.anonymous: a visitor without a session (invite / reset screens).
  if (opt.anonymous && p === "/auth/me") return { status: 401, body: { detail: "Not signed in." } };
  if (p === "/auth/token/check") return { body: { email: fx.me.email, name: fx.me.name } };
  // opt.planning: a planning kept in memory, so checklist add / delete / toggle answer like the API.
  if (opt.planning && p.startsWith(`/planning/${opt.planning.id}`)) {
    const pl = opt.planning;
    const items = pl.checklist_items;
    let m;
    if (method === "POST" && p.endsWith("/checklist")) {
      const data = JSON.parse(body || "{}");
      const at = data.position ?? items.length;
      items.splice(at, 0, { id: 900 + items.length + Math.floor(Math.random() * 1000), description: data.description, due_date: data.due_date || null, is_done: false, position: at });
    } else if (method === "DELETE" && (m = p.match(/\/checklist\/(\d+)$/))) {
      pl.checklist_items = items.filter((i) => String(i.id) !== m[1]);
    } else if (method === "PATCH" && (m = p.match(/\/checklist\/(\d+)\/toggle$/))) {
      const it = items.find((i) => String(i.id) === m[1]);
      if (it) it.is_done = !it.is_done;
    }
    pl.checklist_items.forEach((i, n) => { i.position = n; });
    return { body: pl };
  }
  if (opt.expire && opt.expire() && !p.startsWith("/auth")) return { status: 401, body: { detail: "Not signed in." } };
  if (p === "/auth/me/onboarding") return { body: onboardingOff };
  // Trash (Phase 3): one deleted planning in the list; restore answers like the API.
  if (p === "/trash/" && method === "GET")
    return { body: [{ id: 7, kind: "planning", original_id: 42, title: "Old webinar", deleted_at: "2026-11-20T10:00:00Z", expires_at: "2026-12-20T10:00:00Z", deleted_by_name: "Ana" }] };
  if (p === "/trash/7/restore") return { body: { kind: "planning", restored_id: 42, skipped: [] } };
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
  let m2;
  if ((m2 = p.match(/^\/ideas\/(\d+)\/(toggle|toggle-active|active)$/))) {
    const idea = fx.ideas.find((x) => x.id == m2[1]);
    return { body: { ...idea, is_active: !idea.is_active } };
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
    ["settings-appearance", "/settings?tab=appearance"], ["settings-people", "/settings?tab=people"], ["settings-tours", "/settings?tab=tours"],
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
    // Phase 2 (D-3): the plan saves itself; there is no "Save" button any more.
    const saveButtons = await page.getByRole("button", { name: /^Save$/ }).count();
    await shot(page, "UX-04-planning-new-item-typed");
    note("UX-04", { unsavedBefore: before, unsavedAfterTypingChecklistItem: after, planSaveButtons: saveButtons });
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
    note("UX-08:delete-planning-buttons", await page.locator("[role=alertdialog] button").allInnerTexts());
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
      tabs: await page.locator("main button").evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, " ").trim()).filter((t) => /^(All|Draft|Shaping|In progress|Shipped|Archived|Cancelled)/.test(t))),
      showInactive: await page.getByText(/Show (inactive|archived)/).count(),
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
    // The planning opens in a side panel (also a dialog, Phase 2): pick the session dialog by its name.
    const sessionDialog = page.getByRole("dialog", { name: /session has expired/i });
    const dlg = await sessionDialog.count();
    await shot(page, "UX-06-session-expired", false);
    const text = dlg ? (await sessionDialog.innerText()).replace(/\s+/g, " ") : null;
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

  // UX-12 / UX-14 / D-6: one sound control (in Preferences, with "None"), no Sound tab; Light / Dark /
  // System in Appearance.
  await safe("UX-12", async () => {
    const { ctx, page } = await open(browser, "/settings");
    const tabs = await page.getByRole("tab").allInnerTexts();
    await page.getByRole("button", { name: /^Preferences:/ }).click();
    await page.waitForTimeout(300);
    await shot(page, "phase2-preferences", false);
    const panel = (await page.getByRole("dialog", { name: "Preferences" }).innerText()).replace(/\s+/g, " ");
    note("UX-12:sound", { settingsTabs: tabs, preferencesPanel: panel });
    await ctx.close();
    const r = await open(browser, "/settings?tab=appearance");
    note("UX-14:appearance-modes", await r.page.getByRole("radiogroup", { name: "Light or dark" }).innerText().catch(() => null));
    await r.ctx.close();
  });

  // Mobile top bar (375).
  await safe("mobile", async () => {
    const { ctx, page } = await open(browser, "/dashboard", { w: 375 });
    await shot(page, "mobile-dashboard", false);
    await ctx.close();
  });

  // ---------- Phase 1 checks (docs/ux-review/01-analysis-plan-and-execution.md, Part 3) ----------

  // UX-08: deleting a checklist item is immediate, and "Undo" puts it back in the same place, ticked.
  await safe("UX-08-checklist-undo", async () => {
    const planning = JSON.parse(JSON.stringify(fx.plannings[0]));
    const { ctx, page } = await open(browser, `/planning/${planning.id}`, { planning });
    const before = planning.checklist_items.map((i) => `${i.description}${i.is_done ? " ✓" : ""}`);
    await page.getByRole("button", { name: new RegExp(`^Delete ${planning.checklist_items[0].description}`) }).click();
    await page.waitForTimeout(500);
    const dialog = await page.locator("[role=alertdialog]").count();
    const toast = (await page.getByRole("status", { name: "Notifications" }).innerText()).replace(/\s+/g, " ");
    const afterDelete = planning.checklist_items.length;
    await page.getByRole("button", { name: "Undo" }).click();
    await page.waitForTimeout(800);
    const after = planning.checklist_items.map((i) => `${i.description}${i.is_done ? " ✓" : ""}`);
    note("UX-08:checklist-undo", { confirmDialog: dialog > 0, toast, itemsAfterDelete: afterDelete, restoredSameOrder: JSON.stringify(after) === JSON.stringify(before), after });
    await ctx.close();
  });

  // UX-18: Settings asks before switching tabs with text typed and not saved.
  await safe("UX-18-settings", async () => {
    const { ctx, page } = await open(browser, "/settings?tab=categories");
    await page.getByPlaceholder(/Category name/).fill("Half typed");
    await page.getByRole("tab", { name: "People" }).click();
    await page.waitForTimeout(400);
    const dialog = await page.locator("[role=alertdialog], [role=dialog]").first().innerText().catch(() => null);
    await page.getByRole("button", { name: "Stay" }).click();
    await page.waitForTimeout(300);
    const kept = await page.getByPlaceholder(/Category name/).inputValue();
    note("UX-18:settings-tab-switch", { dialog: dialog && dialog.replace(/\s+/g, " "), textKeptAfterStay: kept });
    await ctx.close();
  });

  // UX-17 / UX-48: an end date before the start shows an error next to the field and blocks "Create";
  // the chosen date also shows in the app's format.
  await safe("UX-17-dates", async () => {
    const { ctx, page } = await open(browser, "/planning/new");
    const dates = page.locator('input[type="date"]');
    await dates.nth(0).fill("2026-12-10");
    await dates.nth(1).fill("2026-12-01");
    await page.waitForTimeout(300);
    const err = await page.getByText("The end date can't be before the start date.").count();
    const submitDisabled = await page.getByRole("button", { name: /Create planning/ }).isDisabled();
    const hints = await page.locator("span.num.text-xs").allInnerTexts();
    const required = await page.locator("label").filter({ hasText: "Idea" }).first().innerText();
    await shot(page, "phase1-date-error");
    note("UX-17:dates", { errorShown: err > 0, submitDisabled, formattedHints: hints.slice(0, 3), ideaLabel: required.replace(/\s+/g, " ") });
    await ctx.close();
  });

  // UX-16: "Try again" reloads after a failed load, without the false empty state.
  await safe("UX-16-retry", async () => {
    let failures = 6;
    const { ctx, page } = await open(browser, "/ideas", { fail: (p) => p === "/ideas/" && failures-- > 0 });
    await page.waitForTimeout(7000);
    const alert = await page.locator("[role=alert]").innerText().catch(() => null);
    const falseEmpty = await page.getByText("No ideas yet").count();
    failures = 0;
    await page.getByRole("button", { name: "Try again" }).click();
    await page.waitForTimeout(1500);
    const cards = await page.locator('[data-tour="ideas-list"] a[href^="/ideas/"]').count();
    note("UX-16:retry", { alert, falseEmptyStateShown: falseEmpty > 0, cardsAfterTryAgain: cards });
    await ctx.close();
  });

  // UX-38: the password rule and the match are checked while typing.
  await safe("UX-38-password", async () => {
    const { ctx, page } = await open(browser, "/accept-invite#token=audit-token", { anonymous: true });
    await page.locator("#token-password").fill("short");
    await page.locator("#token-confirm").fill("shorter");
    await page.waitForTimeout(200);
    const mismatch = await page.getByText("Passwords don't match.").count();
    const submitDisabled = await page.locator('button[type="submit"]').isDisabled();
    const invalid = await page.locator("#token-password").getAttribute("aria-invalid");
    note("UX-38:password", { mismatchShown: mismatch > 0, submitDisabled, passwordAriaInvalid: invalid });
    await ctx.close();
  });

  // UX-03: deactivating an idea shows a toast with "Undo".
  await safe("UX-03-deactivate", async () => {
    const { ctx, page } = await open(browser, "/ideas/1");
    await page.getByRole("button", { name: /^(Deactivate|Archive)$/ }).click();
    await page.waitForTimeout(500);
    const toast = (await page.getByRole("status", { name: "Notifications" }).innerText()).replace(/\s+/g, " ");
    note("UX-03:deactivate-toast", { toast });
    await ctx.close();
  });

  // ---------- Phase 3 checks ----------

  // D-5: N / P / C open the forms from anywhere, but never while typing (the user's condition).
  await safe("D-5-keys", async () => {
    const { ctx, page } = await open(browser, "/dashboard");
    await page.keyboard.press("n");
    await page.waitForTimeout(400);
    const afterN = page.url().replace(BASE, "");
    await page.goto(BASE + "/ideas", { waitUntil: "networkidle" });
    await page.getByPlaceholder(/Search/).click();
    await page.keyboard.type("np c");
    await page.waitForTimeout(400);
    const whileTyping = { url: page.url().replace(BASE, ""), search: await page.getByPlaceholder(/Search/).inputValue() };
    await page.locator("main h1").click();
    await page.keyboard.press("c");
    await page.waitForTimeout(500);
    const afterC = { url: page.url().replace(BASE, ""), cycleModal: await page.getByRole("dialog", { name: /New cycle/i }).count() };
    await page.keyboard.press("p"); // a dialog is open: nothing happens
    await page.waitForTimeout(300);
    const pWithDialog = page.url().replace(BASE, "");
    note("D-5:keys", { afterN, whileTyping, afterC, pWithDialogOpen: pWithDialog });
    await ctx.close();
  });

  await safe("D-5-menu", async () => {
    const { ctx, page } = await open(browser, "/dashboard");
    await page.getByRole("button", { name: "Create new" }).click();
    await page.waitForTimeout(300);
    await shot(page, "phase3-new-menu", false);
    note("D-5:menu", (await page.getByRole("menu", { name: "Create new" }).innerText()).replace(/\s+/g, " "));
    await ctx.close();
  });

  // Calendar: drag a planning to another day of the month; the "No date" tray.
  await safe("calendar-drag", async () => {
    const { ctx, page } = await open(browser, "/dashboard");
    await page.getByText("Full calendar").click();
    await page.waitForTimeout(500);
    const tray = (await page.locator("#no-date-tray-title").locator("..").innerText()).replace(/\s+/g, " ");
    const chip = page.locator('[role="group"][aria-label="Month calendar"] span[draggable="true"]').first();
    const target = page.locator('[role="group"][aria-label="Month calendar"]').getByRole("button", { name: /November 25, 2026/ }).locator("..");
    let request = null;
    page.on("request", (r) => { if (r.method() === "PUT" && r.url().includes("/planning/")) request = r.postData(); });
    await chip.dragTo(target);
    await page.waitForTimeout(800);
    await shot(page, "phase3-calendar-drag", false);
    const toast = (await page.getByRole("status", { name: "Notifications" }).innerText()).replace(/\s+/g, " ");
    note("calendar:drag", { tray: tray.slice(0, 160), request, toast });
    await ctx.close();
  });

  // Trash: Settings → Personal → Trash lists deleted items and restores them.
  await safe("trash", async () => {
    const { ctx, page } = await open(browser, "/settings?tab=trash");
    const tabs = await page.getByRole("tab").allInnerTexts();
    const row = (await page.locator('[aria-labelledby="settings-trash-title"]').innerText()).replace(/\s+/g, " ");
    await page.getByRole("button", { name: "Restore Old webinar" }).click();
    await page.waitForTimeout(500);
    await shot(page, "phase3-trash", false);
    const toast = (await page.getByRole("status", { name: "Notifications" }).innerText()).replace(/\s+/g, " ");
    note("trash", { tabs, panel: row.slice(0, 220), toast });
    await ctx.close();
  });

  // UX-35: the funnel stages open Ideas filtered.
  await safe("UX-35", async () => {
    const { ctx, page } = await open(browser, "/dashboard");
    await page.getByRole("link", { name: /^Draft: \d+\. Open these ideas/ }).click();
    await page.waitForTimeout(500);
    const pressed = await page.locator('[aria-pressed="true"]').allInnerTexts();
    note("UX-35:funnel-link", { url: page.url().replace(BASE, ""), pressedTab: pressed.map((s) => s.replace(/\s+/g, " ")) });
    await ctx.close();
  });

  fs.writeFileSync(path.join(OUT, "log.json"), JSON.stringify(log, null, 1));
  await browser.close();
})();
