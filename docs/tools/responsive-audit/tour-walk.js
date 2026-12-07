// Guided tours walk-through (docs/tours-and-help/05-upgrade-analysis-plan-and-execution.md Part 2 and 3).
// Opens every tour from the account menu and presses Next until the end card, as admin and as
// member, at 1280px and 375px, with the mocked API (fixtures.js) and a progress store that
// behaves like the backend. For each step it checks:
//   - the balloon is on the step's screen (no "This step is on …" bridge);
//   - the step's target was found and highlighted (.tour-target);
//   - the page does not scroll sideways.
// Then it runs the Ideas tour in "Learn by doing" mode: clicks "+", types a name, saves,
// and checks that the tour moved on by itself and ended with the end card.
// Run like audit.js (see docs/01-handoff.md §4.1), with `node tour-walk.js`.
// LANG_UI=pt-BR runs it in Portuguese (the mocked account's language): the words it clicks and
// reads come from WORDS below, copied from frontend/src/i18n/<lang>/ (onboarding, layout,
// common and tours). Results go to tour-walk.json (tour-walk.pt-BR.json in Portuguese).
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const fx = require("./fixtures");

const BASE = process.env.BASE || "http://172.19.0.4:5173";
const LANG = process.env.LANG_UI || "en";
const OUT = path.join(__dirname, "shots", LANG === "en" ? "tours" : `tours-${LANG}`);
fs.mkdirSync(OUT, { recursive: true });

const TOURS = ["platform", "ideas", "planning", "cycles", "dashboard", "settings"];
const WORDS = {
  en: {
    titles: { platform: "Platform tour", ideas: "Ideas", planning: "Planning", cycles: "Cycles", dashboard: "Dashboard", settings: "Settings" },
    accountMenu: /Account menu/,
    allTours: "All tours",
    pageTour: /Tour of this page/,
    next: "Next",
    finish: "Finish",
    back: "Back",
    skipStep: "Skip this step",
    close: "Close the tour",
    onlyMine: "Only mine",
    bridge: "This step is on",
    end: "You finished",
    giveItAName: /Give it a name/,
    filterDashboard: /Filter the dashboard/,
  },
  "pt-BR": {
    titles: { platform: "Tour da plataforma", ideas: "Ideias", planning: "Planejamento", cycles: "Ciclos", dashboard: "Dashboard", settings: "Configurações" },
    accountMenu: /Menu da conta/,
    allTours: "Todos os tours",
    pageTour: /Tour desta página/,
    next: "Próximo",
    finish: "Finalizar",
    back: "Voltar",
    skipStep: "Pular este passo",
    close: "Fechar o tour",
    onlyMine: "Só os meus",
    bridge: "Este passo fica em",
    end: "Você concluiu",
    giveItAName: /Dê um nome/,
    filterDashboard: /Filtre o Dashboard/,
  },
}[LANG];
if (!WORDS) throw new Error(`LANG_UI=${LANG}: no words for this language`);
const TITLES = WORDS.titles;
const exact = (word) => new RegExp(`^${word}$`);
const NEXT = exact(WORDS.next);
// Texts read inside the page (page.evaluate gets them as an argument).
const PAGE_WORDS = { bridge: WORDS.bridge, end: WORDS.end };

function newStore(role) {
  return { role, welcome_seen: true, active: false, current_tour: null, current_step: null, mode: "read", completed: {} };
}

async function openPage(browser, { width, role, store }) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date("2026-11-22T10:00:00"));
  const me = { ...fx.me, role, language: LANG };
  let nextId = 1000;
  await page.route("**/api/**", async (route) => {
    const req = route.request();
    const method = req.method();
    const p = new URL(req.url()).pathname.replace(/^\/api/, "");
    const json = (body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    let body = {};
    try {
      body = JSON.parse(req.postData() || "{}");
    } catch {}
    if (p === "/auth/me/onboarding") {
      if (method === "PUT") {
        if (body.welcome_seen) store.welcome_seen = true;
        if (body.mode) store.mode = body.mode;
        if ("current_tour" in body) {
          store.current_tour = body.current_tour;
          if (!("current_step" in body)) store.current_step = null;
        }
        if ("current_step" in body) store.current_step = body.current_step;
        if (!store.current_tour) {
          store.current_step = null;
          store.active = false;
        } else if (body.active != null) store.active = body.active;
      }
      return json({ ...store, completed: { ...store.completed } });
    }
    if (p === "/auth/me/onboarding/complete") {
      store.completed[body.tour] = body.version;
      if (store.current_tour === body.tour) Object.assign(store, { active: false, current_tour: null, current_step: null });
      return json({ ...store, completed: { ...store.completed } });
    }
    if (method === "GET") {
      if (p === "/auth/me") return json(me);
      if (p === "/auth/status") return json({ admin_exists: true });
      if (p === "/users/") return json(fx.users);
      if (p === "/auth-events/") return json(fx.authEvents);
      if (p === "/category/") return json(fx.categories);
      if (p === "/owner/") return json(fx.owners);
      if (p === "/ideas/") return json(fx.ideas);
      if (p === "/planning/") return json(fx.plannings);
      if (p === "/cycle/") return json(fx.cycles);
      let m;
      if ((m = p.match(/^\/ideas\/(\d+)$/))) return json(fx.ideas.find((x) => x.id == m[1]) || {});
      if ((m = p.match(/^\/planning\/(\d+)$/))) return json(fx.plannings.find((x) => x.id == m[1]) || {});
      if ((m = p.match(/^\/cycle\/(\d+)$/))) return json(fx.cycles.find((x) => x.id == m[1]) || fx.cycles[0]);
      return json([]);
    }
    if (method === "POST" && p === "/ideas/") {
      return json({ ...body, id: nextId++, owner: fx.owners[0], category: null, is_active: true, created_at: "2026-11-22T10:00:00" });
    }
    return json({ ...body, id: nextId++ });
  });
  await page.route("**/audio/**", (r) => r.abort());
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).split("\n")[0]));
  await page.goto(BASE + "/dashboard", { waitUntil: "networkidle" });
  return { ctx, page, errors };
}

async function startFromMenu(page, tour) {
  await page.getByRole("button", { name: WORDS.accountMenu }).click();
  await page.getByRole("button", { name: WORDS.allTours }).click();
  await page.getByRole("button", { name: new RegExp(`^${TITLES[tour]}\\b`) }).first().click();
}

// State of the balloon right now (words = PAGE_WORDS).
function readBalloon(words) {
  const b = document.querySelector("[data-coachmark]");
  if (!b) return null;
  return {
    header: b.querySelector("p")?.innerText || "",
    title: b.querySelector("h2")?.innerText || "",
    bridge: b.innerText.includes(words.bridge),
    end: b.innerText.includes(words.end),
    hasTarget: Boolean(document.querySelector(".tour-target")),
    overflow: document.documentElement.scrollWidth > window.innerWidth,
    path: location.pathname + location.search,
  };
}

async function walk(page, label) {
  const rows = [];
  for (let i = 0; i < 12; i++) {
    // Waits for the target (the balloon keeps looking for ~3 s before giving up on it).
    let state = null;
    for (let t = 0; t < 14; t++) {
      await page.waitForTimeout(250);
      state = await page.evaluate(readBalloon, PAGE_WORDS);
      if (!state || state.end || state.hasTarget) break;
    }
    if (!state) {
      rows.push({ label, problem: "no balloon" });
      break;
    }
    if (state.end) {
      rows.push({ label, step: "end card", ok: true, title: state.title });
      break;
    }
    const ok = !state.bridge && state.hasTarget && !state.overflow;
    rows.push({ label, step: state.header, title: state.title, path: state.path, ok, bridge: state.bridge, target: state.hasTarget, overflow: state.overflow });
    if (!ok) await page.screenshot({ path: path.join(OUT, `${label}__${i + 1}.png`) });
    const next = page.locator("[data-coachmark]").getByRole("button", { name: new RegExp(`^(${WORDS.next}|${WORDS.finish}|${WORDS.skipStep})$`) });
    await next.click();
  }
  return rows;
}

(async () => {
  const browser = await chromium.launch();
  const all = [];
  for (const width of [1280, 375]) {
    for (const role of ["admin", "member"]) {
      for (const tour of TOURS) {
        const store = newStore(role);
        const { ctx, page, errors } = await openPage(browser, { width, role, store });
        const label = `${tour}-${role}-${width}`;
        try {
          await startFromMenu(page, tour);
          const rows = await walk(page, label);
          rows.forEach((r) => all.push(r));
          const done = Number.isInteger(store.completed[tour]) && store.completed[tour] >= 1; // the tour version (it goes up when the content changes)
          all.push({ label, step: "completion stored", ok: done });
          if (errors.length) all.push({ label, step: "page errors", ok: false, errors });
        } catch (e) {
          all.push({ label, step: "FAIL", ok: false, error: e.message.split("\n")[0] });
        }
        await ctx.close();
      }
    }
  }

  // Learn by doing: the Ideas tour follows the person (click "+", type, save).
  for (const width of [1280, 375]) {
    const store = newStore("member");
    store.mode = "practice";
    const { ctx, page, errors } = await openPage(browser, { width, role: "member", store });
    const label = `practice-ideas-${width}`;
    try {
      await startFromMenu(page, "ideas");
      for (let i = 0; i < 3; i++) await page.locator("[data-coachmark]").getByRole("button", { name: NEXT }).click();
      await page.waitForTimeout(300);
      const skip = await page.locator("[data-coachmark]").getByRole("button", { name: WORDS.skipStep }).count();
      all.push({ label, step: "I-04 asks 'Your turn'", ok: skip === 1 });
      await page.locator('[data-tour="new-idea"]').click(); // the person clicks "+"
      await page.waitForTimeout(500);
      let s = await page.evaluate(readBalloon, PAGE_WORDS);
      all.push({ label, step: "moved on after '+'", ok: WORDS.giveItAName.test(s?.title || ""), title: s?.title });
      await page.locator('[data-tour="idea-name"] input').first().fill("Tour practice idea");
      await page.locator("[data-coachmark]").getByRole("button", { name: NEXT }).click();
      await page.locator("[data-coachmark]").getByRole("button", { name: NEXT }).click();
      await page.waitForTimeout(300);
      await page.locator('[data-tour="idea-save"]').click(); // the person saves
      await page.waitForTimeout(800);
      s = await page.evaluate(readBalloon, PAGE_WORDS);
      all.push({ label, step: "end card after Save", ok: Boolean(s?.end), title: s?.title });
      all.push({ label, step: "completion stored", ok: Number.isInteger(store.completed.ideas) && store.completed.ideas >= 1 });
      if (errors.length) all.push({ label, step: "page errors", ok: false, errors });
    } catch (e) {
      all.push({ label, step: "FAIL", ok: false, error: e.message.split("\n")[0] });
    }
    await ctx.close();
  }

  // No flash: after Next, the new step's balloon must not show up in the corner for a moment
  // before jumping to its target (reported by the user on 2026-12-06). Records the balloon on
  // every animation frame and flags any visible frame of the new step away from its final place.
  for (const [tourId, nexts] of [["dashboard", 6], ["platform", 7], ["cycles", 5], ["settings", 6]]) {
    const width = 1280;
    const store = newStore("admin");
    const { ctx, page, errors } = await openPage(browser, { width, role: "admin", store });
    const label = `no-flash-${tourId}-${width}`;
    try {
      await startFromMenu(page, tourId);
      await page.waitForTimeout(1500);
      for (let i = 0; i < nexts; i++) {
        // Records the balloon after every DOM change (a MutationObserver runs before the browser
        // paints), so even a state shown for a single frame is caught. Sampling once per frame
        // with requestAnimationFrame missed it.
        await page.evaluate((words) => {
          window.__frames = [];
          window.__flashObserver?.disconnect();
          const record = () => {
            const b = document.querySelector("[data-coachmark]");
            if (!b) return;
            const r = b.getBoundingClientRect();
            const cs = getComputedStyle(b);
            window.__frames.push({
              head: b.querySelector("p")?.innerText || "",
              x: Math.round(r.left),
              y: Math.round(r.top),
              corner: Math.abs(window.innerWidth - 24 - r.right) <= 2 && Math.abs(window.innerHeight - 24 - r.bottom) <= 2,
              shown: cs.opacity !== "0" && cs.visibility !== "hidden",
              bridge: b.innerText.includes(words.bridge),
            });
          };
          window.__flashObserver = new MutationObserver(record);
          window.__flashObserver.observe(document.body, { childList: true, subtree: true, attributes: true });
        }, PAGE_WORDS);
        const before = await page.evaluate(() => document.querySelector("[data-coachmark] p")?.innerText || "");
        await page.locator("[data-coachmark]").getByRole("button", { name: NEXT }).click();
        await page.waitForTimeout(1500);
        const frames = await page.evaluate(() => window.__frames);
        const mine = frames.filter((f) => f.head && f.head !== before && f.shown);
        const last = mine[mine.length - 1];
        // A frame in the bottom-right corner when the final place is next to the target = the flash.
        // (Moving along with the page while it scrolls to the target is expected: the balloon follows it.)
        const cornerFlash = last && !last.corner ? mine.filter((f) => f.corner) : [];
        // Any visible "This step is on …" bridge during the move (the old step, seen in the
        // user's video when Next changes screen) is a flash too.
        const bridgeFlash = frames.filter((f) => f.shown && f.bridge);
        const off = [...cornerFlash, ...bridgeFlash];
        all.push({ label, step: `Next #${i + 1}: no flash (corner or bridge)`, ok: Boolean(last) && off.length === 0, offFrames: off.length, sample: off[0], final: last && { x: last.x, y: last.y } });
      }
      if (errors.length) all.push({ label, step: "page errors", ok: false, errors });
    } catch (e) {
      all.push({ label, step: "FAIL", ok: false, error: e.message.split("\n")[0] });
    }
    await ctx.close();
  }

  // Fluidity fixes (Part 1 §6): Back from a form step, Everyone / Only mine, "Tour of this page".
  {
    const store = newStore("admin");
    const { ctx, page, errors } = await openPage(browser, { width: 1280, role: "admin", store });
    const label = "fluidity-admin-1280";
    const nextBtn = () => page.locator("[data-coachmark]").getByRole("button", { name: NEXT }).click();
    const settle = async () => {
      for (let t = 0; t < 14; t++) {
        await page.waitForTimeout(250);
        const s = await page.evaluate(readBalloon, PAGE_WORDS);
        if (s?.hasTarget) return s;
      }
      return page.evaluate(readBalloon, PAGE_WORDS);
    };
    try {
      // B-1: Back from "Give it a name" (/ideas/new) returns to the list, with the target found.
      await startFromMenu(page, "ideas");
      for (let i = 0; i < 4; i++) await nextBtn();
      let s = await settle();
      all.push({ label, step: "I-05 on the form", ok: s.path === "/ideas/new" && s.hasTarget, path: s.path });
      await page.locator("[data-coachmark]").getByRole("button", { name: WORDS.back }).click();
      s = await settle();
      all.push({ label, step: "Back to I-04 goes to the list (B-1)", ok: s.path === "/ideas" && s.hasTarget && !s.bridge, path: s.path });
      await page.locator("[data-coachmark]").getByRole("button", { name: WORDS.close }).click();

      // B-1: "Tour of this page" from the new idea form starts on the list.
      await page.goto(BASE + "/ideas/new", { waitUntil: "networkidle" });
      await page.getByRole("button", { name: WORDS.accountMenu }).click();
      await page.getByRole("button", { name: WORDS.pageTour }).click();
      s = await settle();
      all.push({ label, step: "'Tour of this page' from /ideas/new (B-1)", ok: s.path === "/ideas" && s.hasTarget, path: s.path });
      await page.locator("[data-coachmark]").getByRole("button", { name: WORDS.close }).click();

      // B-2: switching Everyone / Only mine on the Dashboard keeps the highlight.
      await startFromMenu(page, "dashboard");
      await nextBtn(); // D-02: filters + scope toggle
      s = await settle();
      await page.getByRole("radio", { name: WORDS.onlyMine }).click();
      s = await settle();
      all.push({ label, step: "highlight kept after Only mine (B-2)", ok: s.hasTarget && WORDS.filterDashboard.test(s.title), title: s.title });
      if (errors.length) all.push({ label, step: "page errors", ok: false, errors });
    } catch (e) {
      all.push({ label, step: "FAIL", ok: false, error: e.message.split("\n")[0] });
    }
    await ctx.close();
  }

  await browser.close();
  fs.writeFileSync(path.join(__dirname, LANG === "en" ? "tour-walk.json" : `tour-walk.${LANG}.json`), JSON.stringify(all, null, 1));
  const bad = all.filter((r) => !r.ok);
  console.log(`checks: ${all.length}, failed: ${bad.length}`);
  for (const r of bad) console.log("FAIL", JSON.stringify(r));
})();
