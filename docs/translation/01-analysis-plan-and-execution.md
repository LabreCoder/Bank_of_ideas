# Translation (English / Portuguese) — analysis, plan and execution

> One document for the whole change (rule U-7 of the tour upgrade):
> - **Part 1 — Analysis** (2026-12-06): where the interface text lives today and what is hard about translating it.
> - **Part 2 — Plan**: the user's decisions and how the translation will be built. **Status: approved by the user on 2026-12-06, with the glossary reviewed (§6).**
> - **Part 3 — Execution log**: what was built, how it was verified and what was left out.
>
> Branch: `arch/i18n`, created from `arch/tour-upgrade` (`8207e46`). The tour texts were rewritten there, and they are part of what gets translated; if the tour PR is merged into `main` first, the translation PR shows only its own commits.

---

# Part 1 — Analysis

## 1. Goal

Today the whole interface is in English. The platform will offer **Portuguese (Brazil)** as a second language, for people using it in Brazil. English stays the default and must look **exactly as it does today**: no drastic change to the platform.

## 2. What is translated and what is not

| Translated | Not translated |
|---|---|
| Everything the app itself writes on screen: menus, buttons, labels, titles, empty states, confirmations, placeholders, accessibility names (`aria-label`), tooltips | **What people type**: idea names and descriptions, categories, owners, cycle names and descriptions, planning details, checklist items, people's names and emails |
| Fixed values shown as words: planning status, cycle status, idea stage, roles, account status, theme and text-size names | The **values stored in the database**: `"Not Started"`, `"In Progress"`… stay in English as data; only the word shown on screen changes |
| Error and warning messages from the server (decision L-3) | The repository: docs, code comments and commit messages stay in English (handoff rule 7) |
| The guided tours: titles, texts, "Your turn" texts, the welcome and the end card | The API documentation (`/docs`), the server's command line (`cli.py`) and its logs |
| Dates and numbers in the Brazilian format (`7 de dez. de 2026`, `1.234`) | Sample data (`database/seeds.sql`) and the test fixtures |

## 3. Where the text lives today

The counts are approximate (counted with `grep`) and only size the work.

| Place | Text pieces | Notes |
|---|---|---|
| `frontend/src/pages/` | ~70 | Page titles, subtitles, empty states, loading and error lines |
| `components/Settings/` | ~125 | The biggest area: profile, categories, owners, users (invites, links, confirmations), security log, appearance, sound, tours |
| `components/Planning/`, `Cycle/`, `Ideas/`, `Dashboard/` | ~70, ~75, ~45, ~45 | Forms, panels, cards, conflict messages, the Dashboard cards |
| `components/onboarding/tours.js` | ~50 steps × up to 4 texts | Titles, texts, admin texts, "Your turn" texts, tour names and descriptions |
| Other components (auth, Calendar, Filters, ui, top bar, menus) | ~40 | |
| `frontend/src/utils/` | ~20 | Status labels, subtitles built from numbers, validation messages (`validationMessages.js`) |
| Backend | ~90 | Error messages (`HTTPException` details) in 13 files, custom validation messages, the account notices after sign-in (`auth_service.pending_notices`) |
| Dates | 3 places | `utils/dateFormat.js` (`APP_LOCALE = "en-US"`), `utils/dashboardMetrics.js:280` (fixed `"en-US"`), `Settings/accountFormat.js` |

**In total: about 600 pieces of text in the frontend and 90 in the backend.**

## 4. What makes it hard (risks)

| # | Risk | How the plan handles it |
|---|---|---|
| R-1 | **Portuguese text is longer** (often 20–30%). The top bar, the mobile tab bar, buttons and badges were sized for English; at 768 px the top bar was already tight | Responsive audit run in both languages (§7), with fixes only where Portuguese overflows |
| R-2 | **Tour texts quote screen labels** in bold (**New idea**, **+ Create planning**). In Portuguese, the bold words must be exactly the translated labels | One glossary (§6) and an automatic test: every bold label in a Portuguese tour text must exist in the Portuguese texts of the app |
| R-3 | **Fixed values are used as keys** in the code (`"Not Started"` picks a color, `"Waiting Start"` a rule). Translating the value would break them | The values never change; only the label shown is looked up by the value |
| R-4 | **Plurals**: "1 idea / 2 ideas", "1 cycle assigned". Portuguese has its own rules (and "nenhuma ideia" reads better than "0 ideias") | The library's plural support (`count`), with a `zero` form where it reads better |
| R-5 | **Server messages carry values** ("This cycle belongs to {name}…", dates inside conflict messages) | Messages become templates with named values, filled in after translation; dates inside them follow the language |
| R-6 | **Tests check English messages** (182 backend tests) | Without a language header the server answers in English, exactly as today, so the existing tests stay valid; new tests cover Portuguese |
| R-7 | **Accessibility**: screen readers read the page with the language of `<html lang>` | `<html lang>` follows the chosen language (`en` / `pt-BR`) |
| R-8 | **Missing translations** as the app grows | Automatic tests: the Portuguese files must have every key of the English files, and every server message must have a translation. A missing key falls back to English, never to a blank |

---

# Part 2 — Plan

## 1. Decisions taken by the user (2026-12-06)

| # | Question | Decision |
|---|---|---|
| L-1 | Where is the language choice stored? | **In the account.** It follows the person to any computer. The screens before sign-in (login, invite, password reset) use the browser's language |
| L-2 | Translation tool | **react-i18next** (with `i18next`, MIT license, about 15 kB): plurals, values inside texts and texts with bold or links |
| L-3 | Messages from the server | **Translated on the server**: the API answers in the language the screen asks for |
| L-4 | Branch | **A new branch**, `arch/i18n`, from the tour upgrade (see the note at the top) |
| L-5 | Which Portuguese | **Brazilian Portuguese (`pt-BR`)**, confirmed by the user |
| L-6 | Docs and code | Stay in English (handoff rule 7). The rule "everything the person sees stays in English" of the tour upgrade (doc 05, Part 2) is replaced by this change: **English by default, Portuguese as an option** |

## 2. How the language is chosen

1. **Signed in:** the account's language, when the person has chosen one.
2. **Before sign-in, or no choice in the account yet:** the last language used in this browser, otherwise the browser's own language (Portuguese if it is any Portuguese, English otherwise).
3. **Where to change it:**
   - **Settings → Profile**, a "Language" panel (English / Português (Brasil)), right below the profile. Like the theme, it applies at once, without reloading and without a Save button, and it is saved in the account;
   - a small selector on the **login screen** (and the other screens before sign-in), saved only in the browser.
4. **First sign-in:** if the account has no language yet, it keeps the language the person was already using on the login screen, and saves it to the account.

## 3. Frontend

- **Setup:** `i18next` + `react-i18next`, with the texts **bundled in the app** (no extra download). Folder `frontend/src/i18n/`:
  - `index.js`: setup, language detection (§2), fallback to English;
  - `en/` and `pt-BR/`: one file per area (`common`, `nav`, `ideas`, `planning`, `cycles`, `dashboard`, `settings`, `auth`, `tours`, `validation`).
- **In the code:** every text on screen becomes `t("ideas.empty.title")` (or the `<Trans>` component when the text has bold or a link). The English texts are moved **word for word**, so the English screens do not change.
- **Fixed values:** helpers such as `planningStatusLabel(value)` and `stageLabel(id)` look up the label for the value. The value itself stays in English, as data.
- **Dates and numbers:** `dateFormat.js` and `dashboardMetrics.js` use the current language (`en-US` / `pt-BR`) instead of the fixed `"en-US"`. The pure helpers take the locale as a parameter, so `node --test` keeps working without the library.
- **To the server:** `api.js` sends `Accept-Language: en` or `pt-BR` on every call.
- **`<html lang>`** follows the language (R-7).
- **Validation messages** (`validationMessages.js`): the sentences and the field names get translated; the rules stay as they are.

## 4. Backend

- **Migration `0010_user_language`:** `app_user.language` (`VARCHAR(8)`, empty = not chosen yet, CHECK `language IN ('en', 'pt-BR')`). No existing data changes; `downgrade` removes the column. Backup of the database before applying it.
- **API:** `GET /auth/me` (and the sign-in responses) return `language`; a separate `PUT /auth/me/language {language}` saves it. It is a preference like the tour, so, unlike `PUT /auth/me` (the profile), it writes no security-log event.
- **Language of each request:** a small middleware reads `Accept-Language` and keeps it for the request. Without the header, or with any other language: English, exactly as today (R-6).
- **Messages:** a `tr("This cycle belongs to {owner}. …", owner=name)` function. The English text is the key, and the Portuguese catalog lives in `backend/app/i18n/pt_BR.py`. The ~90 messages in 13 files are wrapped, without changing their English text. The structured 409 conflicts translate their `message` fields; their data (ids, dates, names) stays as data.
- **Custom validation messages** (from the schemas' validators) are translated by the same catalog, in the 422 response.
- **Account notices after sign-in:** the date inside them follows the language ("on Dec 7, 2026" / "em 7 de dez. de 2026").
- **Not translated:** `/docs`, the CLI, the logs, fixed values sent as data (status, role, account status).

## 5. Guided tours

- `tours.js` keeps the structure (ids, order, routes, targets, roles, `practice`). The texts move to `i18n/en/tours.js` and `i18n/pt-BR/tours.js`, by step id.
- Translating a tour **does not raise its version**: the content is the same, so nobody sees "Updated" because of the translation.
- `{areas}` and `{settingsTabs}` come from the translated menus, so they never drift.
- Test R-2: every bold label in a Portuguese tour text must exist in the Portuguese texts of the app.

## 6. Glossary — reviewed by the user (2026-12-06)

The words below decide how the app "sounds" in Portuguese. The user approved the list on 2026-12-06 (Dashboard kept in English); the same word is used everywhere (screens, tours, server messages).

| English | Portuguese (proposal) | Note |
|---|---|---|
| Dashboard | **Dashboard** | Kept in English (user decision; common in Brazil) |
| Ideas / idea | Ideias / ideia | |
| Planning (area) / a planning | Planejamento / planejamento | "+ New Planning" → "+ Novo planejamento" |
| Cycles / cycle | Ciclos / ciclo | |
| Settings | Configurações | Long: checked in the top bar and mobile bar (R-1) |
| Owner | **Responsável** | Person in charge of an idea (approved) |
| Category | Categoria | |
| Checklist | **Checklist** | Kept (approved) |
| Stage: Draft · Shaping · In progress · Shipped · Archived | Rascunho · Em formação · Em andamento · Entregue · Arquivada | Stage of an idea |
| Status: Not Started · Under Review · Started · In Development · Completed · Cancelled | Não iniciado · Em revisão · Iniciado · Em desenvolvimento · Concluído · Cancelado | Status of a planning |
| Cycle: Waiting Start · In Progress · Finished · Overdue | Aguardando início · Em andamento · Concluído · Atrasado | |
| Admin · Member | Administrador · Membro | |
| Everyone · Only mine | Todos · Só os meus | The admin's switch |
| Active · Invited · Invitation expired · Locked · Deactivated | Ativa · Convidada · Convite expirado · Bloqueada · Desativada | Account status ("a conta") |
| Guided tour · Learn by doing · Your turn | Tour guiado · Aprender fazendo · Sua vez | |
| Show me around · Let me try · Skip for now | Me mostre · Quero tentar · Agora não | Welcome buttons |
| Sign in · Sign out · Profile | Entrar · Sair · Perfil | |
| Save · Cancel · Delete · Back · Next · Done | Salvar · Cancelar · Excluir · Voltar · Próximo · Concluir | |

## 7. Phases and verification

| Phase | Content | Verification |
|---|---|---|
| 0 | Fix the 4 broken characters in `tour-walk.js` comments | — |
| 1 | Foundation: migration `0010`, `language` in the profile, `Accept-Language`, `tr()` and the catalog on the server; `i18next` setup, detection (§2), selectors, `<html lang>`, dates | `pytest` (all + new), `npm test`, build |
| 2 | Move every frontend text to `en/`, word for word | **English unchanged**: the visible text of every page (mocked API, as in the responsive audit) is captured **before and after** and must be identical |
| 3 | Portuguese texts in `pt-BR/` (glossary §6) and the server catalog | Tests: same keys in both languages; every server message has a translation; server answers in Portuguese with `Accept-Language: pt-BR` |
| 4 | Tours in Portuguese | `tour-walk.js` in both languages (every tour, admin/member, 1280/375 px); test R-2 |
| 5 | Layout in Portuguese | Responsive audit in Portuguese (320–1920 px, light/dark, Extra large); fixes only where Portuguese overflows |
| 6 | Docs: Part 3 of this file, `00-index.md`, `01-handoff.md`, `02-change-history.md`, `03-decisions-not-adopted.md`, README | Links checked |

The user reviews the Portuguese in the app at the end of phases 3 and 4.

**Git:** commits with the LabreCoder identity; push and PR only when the user asks.

## 8. Out of scope (for now)

- Other languages. The structure allows them (one more folder and one more catalog), but only English and Portuguese are planned.
- Translating what people type, sample data, the docs, `/docs`, the CLI and the logs.
- Right-to-left languages.

---

# Part 3 — Execution log

> Done on 2026-12-06/07 on branch `arch/i18n` (from `arch/tour-upgrade` `8207e46`), in the main folder with the usual compose. The work was split by area among agents that never shared a file; the main session built the foundation, merged and verified.

## 1. What was built

### Foundation (frontend)
- **Libraries:** `i18next` 25 and `react-i18next` 15.
- **`src/i18n/index.js`:** setup, choice of the starting language (§2), `changeLanguage`, `applyAccountLanguage`, and the side effects of a change: `<html lang>`, the date locale and the `Accept-Language` sent by `api.js`. The browser choice is kept in `localStorage` (`content-planner-language`).
- **`src/i18n/runtime.js`:** `tx()` and `appLocale()` for plain JS in `src/utils/`. Without i18next (in `node --test`) it answers from the English files, so the pure helpers and their tests keep working.
- **Texts:** `src/i18n/en/` and `src/i18n/pt-BR/`, one file per area: `common`, `status`, `nav`, `layout`, `auth`, `onboarding`, `dashboard`, `ideas`, `planning`, `cycles`, `settings`, `tours`, `validation`. 1,055 texts per language.
- **Fixed values:** `src/utils/labels.js` (`planningStatusLabel`, `cycleStatusLabel`, `overdueLabel`, `stageLabel`, `executionStatusLabel`, `roleLabel`, `accountStatusLabel`). The value stays in English as data; an unknown value shows as it came.
- **Dates:** `dateFormat.js` follows the language. `WEEKDAY_LABELS` / `MONTH_LABELS` became functions (`weekdayLabels()`, `monthLabels()`), because a constant would freeze the language of the first load. `weekdayInitials()` replaces the fixed "S M T W T F S".
- **Where to change it:**
  - `LanguagePanel` in Settings → Profile: applies at once and saves to the account; if saving fails, it still applies in this browser;
  - `LanguageSelect` in the header of the screens before sign-in (browser only);
  - each language is named in itself ("English", "Português (Brasil)").
- **Sign-in:** `AuthContext.applyUser` applies the account language; an account with no language yet keeps the one in use and saves it.

### Backend
- **Migration `0010_user_language`:** `app_user.language` `VARCHAR(8)` NULL, CHECK `app_user_language_valid`. Database backed up before applying it (`C:\Users\jlabre\Backups\Bank_of_ideas-banco-local-antes-0010_user_language-2026-12-06.sql`); downgrade → upgrade round trip checked.
- **API:** `MeResponse.language`; `PUT /auth/me/language {language}` (signed in, CSRF, no security-log event).
- **`backend/app/i18n/`:**
  - `LanguageMiddleware` reads `Accept-Language` (first tag; any `pt*` → `pt-BR`; anything else → `en`) into a ContextVar;
  - `tr(msgid, **params)` with the English text as the key, and `pt_BR.py` with 78 messages for 106 call sites. A missing translation gives the English text, never an error;
  - the sign-in notice date uses a fixed month table ("7 de dez. de 2026").
- **What changed to translate cleanly:** the "Updating cycle {changed}…" message became three whole sentences; `visibility.not_found` takes the whole message.
- **409 conflicts:** only the `message` fields are translated; ids, names, dates and `origin` stay as data.
- **Not translated:** status/role/event values, `/docs`, the CLI, logs, Starlette's own 404/405, "Former user #id" (stored as data).

### Screens and tours
- Every screen, dialog, menu, empty state, accessibility name and tooltip goes through `t()` / `<Trans>`. A user-typed name inside a sentence goes in as a component (`<name/>`), never as `{{name}}`, so a name with `<` or `{{` can't break the sentence.
- **Plurals:** in Brazilian Portuguese 0 takes the singular form ("0 ciclo"), so every count that can be 0 has a `_zero` key; the English `_zero` text equals today's English.
- **Tours:** `tours.js` keeps only the structure; the texts live in `i18n/*/tours.js` (`tours.<tour>.title`, `tours.steps.<step>.<field>`), read through getters, so every consumer gets the current language without changes. `{areas}` and `{settingsTabs}` come from the translated menus. **No tour version was raised.**
- **Server messages on screen:** `validationMessages.js` also recognizes the Portuguese "não pode ficar vazio"; `OwnersPanel` recognizes "uma ou mais ideias".

### Terms settled while building (besides the glossary in §6)
| English | Portuguese |
|---|---|
| Stage (of an idea) | etapa |
| Step (of a tour; checklist steps) | passo |
| Role | Função |
| Next: (the next checklist step) | A seguir: |
| Due / Due date | Prazo |
| Platform tour | Tour da plataforma (the other tours use the area name) |
| Capture (an idea) | Registrar |
| Finish (tour balloon) | Finalizar ("Done" is "Concluir") |

## 2. Where it differs from the plan
| Plan | Built | Why |
|---|---|---|
| `PUT /auth/me` accepts `language` | A separate `PUT /auth/me/language` | A preference, like the tour: no password, no security-log event |
| A "Language" field in the profile form | A "Language" panel below the profile, applied at once | Same behavior as the theme; no Save button for a preference |
| Custom 422 messages translated by an exception handler | Translated where they are raised | The request language is already known there; same output |

## 3. Verification
- **Backend:** `pytest` 217 passed (182 existing, unchanged, + 35 in `test_i18n.py`: catalog completeness and placeholders, header parsing, the language route, Portuguese vs English on real errors, the notice date). `alembic check` clean.
- **Frontend:** `npm test` 38 passed, including `i18nResources.test.js` (same keys, values and markup in both languages) and `tourLabels.test.js` (risk R-2: every **bold** label in a tour text exists on screen, in each language). Build OK.
- **English unchanged:** `docs/tools/responsive-audit/text-snapshot.js` captured the text, accessibility names, tooltips and options of 31 pages and states before the change; after it, the only differences are the new language picker and panel. The tour catalog, rebuilt from the English files, is identical to the one before (319 texts).
- **Portuguese:** the same snapshot in Portuguese has no English left on screen except user data from the fixtures, "Bank of Ideas", "Dashboard", "Checklist" and "Status".
- **Tours:** `tour-walk.js` (now also with `LANG_UI=pt-BR`): 250 checks, 0 failed, in English and in Portuguese.
- **Layout in Portuguese:** `audit.js` with `LANG_UI=pt-BR` — see §4.
- **Not verified:** a manual pass by the user with a real account; screen readers.

## 4. Layout in Portuguese
- `audit.js` gained `LANG_UI=pt-BR` (screenshots in `shots/pt-BR`, results in `results.pt-BR.json`). 25 pages × 12 configurations (320–1920 px, light/dark, Extra large) = **301 results, no sideways scroll, no page errors.**
- **What Portuguese cut with "…":** only two words, in the phone bottom bar: "Configurações" (320 and 375 px) and "Planejamento" (320 px). Everything else cut was long sample data, cut in English too.
- **Fix:** the bottom bar has a short form per area (`nav.short.*`): "Config." and "Planej." in Portuguese; in English it is the same word, so English does not change. The full word stays the accessible name and the tooltip. The top bar and the tours keep the full words. Re-audit of the pages with the bar: 0 sideways scroll, no word cut.

## 5. Left out (still open)
- The user's review of the Portuguese in the app (the choices are listed in §1 "Terms settled"; the agents' notes on wording are in the session log).
- Screen readers in Portuguese (NVDA/VoiceOver).
- Two English details kept word for word on purpose, to keep English identical: "1 days late" and "1 steps" (no singular form). Portuguese has the right forms.
- Some accessibility names carry a raw date key ("… 2026-11-22"); changing them would change the English.

## 6. Settings → Language as cards (2026-12-07)
- The native `<select>` in Settings → Profile → "Language" became one card per language: flag + name in itself + one line in that language ("Interface in English" / "Interface em português"), the active one framed in the accent color. Underneath it is a native radio group (keyboard and screen readers as before); it still applies at once and saves to the account.
- The flag moved out of the top bar menu into `LanguageFlag.jsx`, shared by both. The sign-in screens keep the compact `LanguageSelect`.
