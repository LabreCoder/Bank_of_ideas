# Documentation index — Bank of Ideas

> Where to read each thing: use cases, user stories, functional and non-functional requirements, plans, reviews and the log of each session.
> Updated on 2026-12-06 (folders and names reorganized; the old → new names table is in §10). All paths are relative to the repository root.
> **Language:** on 2026-12-06 the docs were translated from Portuguese to English, and folder and file names changed from Portuguese to English (table in §10). The repository language is now English (UI, docs, comments); a translated version of the platform will come later.
> Since 2026-12-06 `main` has every document (`arch/v3-tour` was merged through PRs #5 and #6). New work branches from `main`; the tour upgrade lives on `arch/tour-upgrade` until it is merged. All branches share the same folder (`Bank_of_ideas`): you switch with `git checkout`, and the `docker compose` app (http://localhost:5173) runs whichever is active.

---

## 1. How the `docs/` folder is organized

```
docs/
├── 00-index.md                       ← this index
├── 01-handoff.md                     ← non-negotiable rules, current state and session log (whole project)
├── 02-change-history.md              ← everything that changed since c948063 and is in the code today, with decision and reason
├── 03-decisions-not-adopted.md       ← what was considered and not followed (rejected, replaced, postponed, pending)
├── visual-redesign/                  ← change: visual redesign of the frontend (Stages 1 and 2)
│   ├── 01-plan-and-stage1-execution.md
│   ├── 02-stage2-proposal.md
│   └── 03-stage2-prototype.html
├── accounts-and-login/               ← change: accounts, login, roles and per-person visibility
│   ├── 01-use-case-specification.md
│   ├── 02-specification-review.md
│   ├── 03-phased-plan-and-decisions.md
│   └── 04-phases-1b-1c-execution-log.md
├── tours-and-help/                   ← change: welcome, guided tours and help (?)
│   ├── 01-original-request.md
│   ├── 02-specification.md
│   ├── 03-specification-review.md
│   ├── 04-plan-and-execution.md
│   └── 05-upgrade-analysis-plan-and-execution.md
├── translation/                      ← change: English / Portuguese interface (branch arch/i18n)
│   └── 01-analysis-plan-and-execution.md
├── ux-review/                        ← change: UX review (heuristics, duplicates, first click, competitors) and fix plan (branch ux/review)
│   └── 01-analysis-plan-and-execution.md
├── planning-adjustments/             ← change: checklist editing in New planning, idea text as guide, Shipped look (2026-12-30)
│   └── 01-analysis-plan-and-execution.md
├── performance/                      ← performance analyses, one per date
│   └── 2026-12-06-page-switch-slowness-analysis.md
├── reviews/                          ← whole-project reviews (database, backend, frontend), one per date
│   └── 2026-12-06-database-backend-frontend-review.md
└── tools/                            ← tools that run (they are not documents)
    └── responsive-audit/             ← Playwright in Docker: audit.js, extras.js, fixtures.js, summarize.js
```

**Naming rules:**
- Everything in lowercase, words separated by hyphens, in English.
- **One folder per change** (or per recurring subject, such as performance and reviews).
- Inside a change's folder, the number gives the **order in which the documents were written**, which is also the reading order to understand the story. The name gives the document's **role**:
  - `original-request` — what the user asked for, in plain language;
  - `specification` — what to do, in detail (use cases, requirements, acceptance criteria);
  - `specification-review` — independent review of the specification, with findings;
  - `plan` — phases, accepted decisions and order of work;
  - `execution` / `log` — what was done, how it was verified and what was left out;
  - a later round of the same change (an upgrade) gets **one** file with its analysis, plan and execution log as parts (e.g. `05-upgrade-analysis-plan-and-execution.md`), not one file per step;
  - `proposal`, `prototype` — design material for making a decision.
- In recurring-subject folders, the prefix is the **date** (`YYYY-MM-DD`).
- The whole-project documents (this index, the handoff, the change history and the decisions not adopted) live at the root of `docs/`, numbered `00` to `03` so they appear first.
- When the status written inside a document became stale, there is a **"Note (2026-12-06)"** line right below the title saying what applies.

## 2. Where to start
| If you want to… | Read |
|---|---|
| Know the current state, the rules and what comes next | `docs/01-handoff.md` (sections 1, 2 and 4.4; session log in section 6) |
| See everything that changed since `c948063`, with the decision and reason for each change, and the open pending items | `docs/02-change-history.md` |
| See what was considered and not followed (rejected, replaced, postponed or awaiting a decision) | `docs/03-decisions-not-adopted.md` |
| Understand the whole login in 10 minutes | `docs/accounts-and-login/03-phased-plan-and-decisions.md` (decisions in §2; phases in §4) |
| Understand the guided tours as they are today | `docs/tours-and-help/05-upgrade-analysis-plan-and-execution.md` (Part 2: decisions and design; Part 3: what was built) |
| Understand the English / Portuguese translation, or add a text in both languages | `docs/translation/01-analysis-plan-and-execution.md` (Part 2: decisions L-1 to L-6, design and glossary; Part 3: what was built and how it was verified) |
| See the UX problems of each screen (heuristics, duplicate buttons, first click, competitors) and the plan to fix them | `docs/ux-review/01-analysis-plan-and-execution.md` (Part 1 §2: the top ten; Part 2: decisions D-1 to D-7 and phases) |
| Run the responsive audit | `docs/01-handoff.md` §4.1 or the agent `.claude/agents/responsive-auditor.md` |

## 3. Accounts, login and roles — `docs/accounts-and-login/` (branch `arch/v3`, phases 1A, 1B and 1C done)
Order: the specification (01) was written, reviewed (02), turned into a plan with decisions (03) and was rewritten with them; 04 started as the roadmap for phases 1B/1C and became the execution log.

| Document | What it has | Where each kind of requirement is |
|---|---|---|
| `01-use-case-specification.md` | Full login specification (this is the one that applies) | **Use cases:** §3, UC-01 to UC-21, each with phase, flow, errors and rules.<br>**User stories:** §4, US-01 to US-21, with Given/When/Then criteria.<br>**Functional requirements:** §5, the table of who sees/creates/edits/deletes what per role, and the UC flows.<br>**Non-functional requirements (security):** §6, SEC-01 to SEC-12 (hash, password, session, CSRF, limits, tokens, IP, log, surface).<br>**Decisions:** §7. **Out of scope:** §8. **Review traceability:** §10. |
| `02-specification-review.md` | Independent review of the specification | 32 findings (R-01 to R-32), each with severity and fix |
| `03-phased-plan-and-decisions.md` | Phased plan (1A to 1D) and the 10 accepted decisions | §2 decisions; §3 mandatory fixes; §4 phases, with the 1A log (files, tests, deviations) |
| `04-phases-1b-1c-execution-log.md` | Roadmap and execution of phases 1B and 1C | §3 backend; §4 frontend (screens and texts); §8 what was done, how it was verified and what was left out |

## 4. Guided tours and help — `docs/tours-and-help/` (in `main`; upgraded on 2026-12-06 on `arch/tour-upgrade`)
Order: the request (01) became a specification (02), which was reviewed (03); the plan (04) cut a smaller v1, logged the execution and then the two reworks requested by the user; 05 is the upgrade (analysis, plan and execution in one file). **What applies today is 05 Parts 2 and 3**; 01 to 04 are history.

| Document | What it has | Where each kind of requirement is |
|---|---|---|
| `01-original-request.md` | The original request | Goals in plain language |
| `02-specification.md` | Full specification (includes parts never built, such as the balloon inside a drawer/modal; beware: the "Tour v2" in 04 §8 is something else, the guided step-by-step) | **Functional requirements:** §2, the 5 help moments; §3, steps T-01 to T-09 with targets, texts and completion; §4, persistence and routes.<br>**Non-functional requirements:** §5, in-house components and why (weight, CSP); §6, accessibility (focus, keyboard, screen reader, reduced motion) and responsiveness (320px, "Extra large", phone).<br>**Acceptance criteria (stories):** §7, in Given/When/Then.<br>**Decisions:** §8. **Impact:** §9. |
| `03-specification-review.md` | Independent review | 24 findings (RT-01 to RT-24); v1 proposal in RT-16 |
| `04-plan-and-execution.md` | Plan, decisions, execution and what applies today | **§8 and §9 apply today:**<br>§8 has the rules of the guided step-by-step (does not look at the data; goes forward, back and skips);<br>§9 has the tours (platform + Dashboard, Ideas, Planning, Cycles and Settings), the size limits, where to open them, the API and the verification.<br>§2 to §7 record v1 (a list that checked itself off from the data), replaced at the user's request.<br>Superseded by 05 on 2026-12-06. |
| `05-upgrade-analysis-plan-and-execution.md` | The tour upgrade, in three parts. **This is what applies today.** | **Part 1:** analysis of the system before the upgrade (architecture, step inventory, bugs B-1 to B-10, limitations L-1 to L-11, genericity for a future plugin in §8).<br>**Part 2:** the user's decisions U-1 to U-7 (catalog in the frontend, completion per tour version, optional "Learn by doing", tours started from the account menu, one document per change), the new step outline and the code changes.<br>**Part 3:** what was built by phase, deviations from the plan, verification (226-check walk-through) and what was left out. |

## 5. Visual redesign — `docs/visual-redesign/` (branch `design/v2`, finished and in `main`)
Order: the plan and Stage 1 (01), the Stage 2 proposal (02) and the prototype used to choose the variation (03). All history; the current state is in `docs/01-handoff.md`.

| Document | What it has |
|---|---|
| `01-plan-and-stage1-execution.md` | Redesign plan and what Stage 1 did (base components, accessibility) |
| `02-stage2-proposal.md` | Stage 2 proposal: maturity scale and the visual variations |
| `03-stage2-prototype.html` | Clickable Stage 2 prototype (open in the browser) |

## 6. Performance — `docs/performance/`
| Document | What it has |
|---|---|
| `2026-12-06-page-switch-slowness-analysis.md` | Why switching pages was slow, with measurements of each layer: database, API, Vite proxy and frontend.<br>What was done: Vite polling, list caching with TanStack Query and indexes (migration `0007`).<br>How to take it to another machine and possible next steps (pagination, environment outside OneDrive).<br>Glossary of terms. |

## 7. Reviews — `docs/reviews/`
Whole-project reviews. Reviews of a specification live in the change's folder (`02-specification-review.md`, `03-specification-review.md`).

| Document | What it has |
|---|---|
| `2026-12-06-database-backend-frontend-review.md` | Review of the database, backend and frontend done by three agents.<br>What was fixed (migration `0008`, cycle bind bugs, typed text that got lost, tour accessibility) and the decisions pending from the user: production, real IP, database user and the "Overdue" time zone. |

## 8. Tools and agents
| Where | What it is |
|---|---|
| `docs/tools/responsive-audit/` | Responsive audit (Playwright in Docker): `audit.js` (pages × widths × modes), `extras.js` (menus, modals, popovers), `fixtures.js` (mocked API), `summarize.js` (summary of the culprits). `shots/`, `node_modules/`, `results.json`, `extras.json` and `package-lock.json` are generated and ignored by git. How to run: `docs/01-handoff.md` §4.1.<br>`ux-check.js` (same folder, same command with `node ux-check.js`): plain screenshots of every screen at 1280 px with no tour open, plus the on-screen checks of the UX review (`docs/ux-review/01-analysis-plan-and-execution.md` Part 1 §7); output in `shots/ux/` (ignored by git).<br>`tour-walk.js` (same folder, same command with `node tour-walk.js`): walks every guided tour as admin and member at 1280/375 px and checks screen, target and sideways scroll on each step, plus "Learn by doing"; output in `tour-walk.json` (ignored by git). |
| `.claude/agents/responsive-auditor.md` | Agent that runs the audit above and returns a short summary |
| `.claude/agents/coherence-auditor.md` | Agent that checks data coherence (everything written can be viewed, edited and removed) |

## 9. Summary of the non-functional requirements that apply to the whole app
- **Language:** the repository language is English (UI, docs, comments); a translated version of the platform will come later.
- **Visual:** no new style without a request. Use the components in `frontend/src/components/ui/` and the color tokens.
- **Responsiveness:** no page scrolls sideways from 320px to 1920px, in light, dark and "Extra large" text modes (audit in `docs/tools/responsive-audit/`).
- **Accessibility:**
  - visible focus;
  - full keyboard (Esc closes dialogs);
  - `prefers-reduced-motion`;
  - accessible names on icon buttons;
  - contrast in the 10 themes × 2 modes.
- **Data coherence:** everything the user writes can later be viewed, edited and removed, except deliberate locks explained on screen.
- **Security:** SEC-01 to SEC-12 in `docs/accounts-and-login/01-use-case-specification.md` §6.
- **Git:**
  - never commit with an `@biosys.com.br` e-mail;
  - no mention of Claude as co-author;
  - commit and push only on request. The full rules are in `docs/01-handoff.md` §1.

## 10. Old → new names (2026-12-06 reorganization)
For anyone who finds an old reference (in commits, conversations or memories). The sections (§) did not change: the content of the documents is the same.

| Old path | New path |
|---|---|
| `docs/INDICE.md` | `docs/00-index.md` |
| `docs/redesign/HANDOFF.md` | `docs/01-handoff.md` |
| `docs/redesign/PLANO_REDESIGN.md` | `docs/visual-redesign/01-plan-and-stage1-execution.md` |
| `docs/redesign/ETAPA2_PROPOSTA.md` | `docs/visual-redesign/02-stage2-proposal.md` |
| `docs/redesign/prototype/etapa2-prototipo.html` | `docs/visual-redesign/03-stage2-prototype.html` |
| `docs/redesign/responsive-audit/` (whole folder) | `docs/tools/responsive-audit/` |
| `docs/auth/CASOS_DE_USO.md` | `docs/accounts-and-login/01-use-case-specification.md` |
| `docs/auth/REVISAO_CASOS_DE_USO.md` | `docs/accounts-and-login/02-specification-review.md` |
| `docs/auth/PLANO_AUTH.md` | `docs/accounts-and-login/03-phased-plan-and-decisions.md` |
| `docs/auth/PROXIMO_PASSO_1B_1C.md` | `docs/accounts-and-login/04-phases-1b-1c-execution-log.md` |
| `docs/onboarding/TOUR_PLANEJAMENTO.md` | `docs/tours-and-help/01-original-request.md` |
| `docs/onboarding/ESPECIFICACAO_TOUR.md` | `docs/tours-and-help/02-specification.md` |
| `docs/onboarding/REVISAO_TOUR.md` | `docs/tours-and-help/03-specification-review.md` |
| `docs/onboarding/PLANO_TOUR.md` | `docs/tours-and-help/04-plan-and-execution.md` |
| `docs/onboarding/preview-tour.ps1` | removed on 2026-12-05 (see `docs/tours-and-help/04-plan-and-execution.md` §8) |
| `docs/desempenho/ANALISE_LENTIDAO.md` | `docs/performance/2026-12-06-page-switch-slowness-analysis.md` |
| `docs/revisao/REVISAO_2026-12-06.md` | `docs/reviews/2026-12-06-database-backend-frontend-review.md` |
| `docs/redesign/responsive-audit;C` (empty folder, leftover from a Docker path) | deleted |

**Portuguese → English names (translation of 2026-12-06).** On the same day, after the reorganization above, the docs were translated into English and the Portuguese folder and file names were renamed to English. Sections (§) did not change.

| Old path (Portuguese) | New path (English) |
|---|---|
| `docs/00-indice.md` | `docs/00-index.md` |
| `docs/02-historico-de-mudancas.md` | `docs/02-change-history.md` |
| `docs/03-decisoes-nao-adotadas.md` | `docs/03-decisions-not-adopted.md` |
| `docs/redesign-visual/` | `docs/visual-redesign/` |
| `docs/redesign-visual/01-plano-e-execucao-etapa1.md` | `docs/visual-redesign/01-plan-and-stage1-execution.md` |
| `docs/redesign-visual/02-proposta-etapa2.md` | `docs/visual-redesign/02-stage2-proposal.md` |
| `docs/redesign-visual/03-prototipo-etapa2.html` | `docs/visual-redesign/03-stage2-prototype.html` |
| `docs/contas-e-login/` | `docs/accounts-and-login/` |
| `docs/contas-e-login/01-especificacao-casos-de-uso.md` | `docs/accounts-and-login/01-use-case-specification.md` |
| `docs/contas-e-login/02-revisao-da-especificacao.md` | `docs/accounts-and-login/02-specification-review.md` |
| `docs/contas-e-login/03-plano-fases-e-decisoes.md` | `docs/accounts-and-login/03-phased-plan-and-decisions.md` |
| `docs/contas-e-login/04-execucao-e-registro-fases-1b-1c.md` | `docs/accounts-and-login/04-phases-1b-1c-execution-log.md` |
| `docs/tours-e-ajuda/` | `docs/tours-and-help/` |
| `docs/tours-e-ajuda/01-pedido-original.md` | `docs/tours-and-help/01-original-request.md` |
| `docs/tours-e-ajuda/02-especificacao.md` | `docs/tours-and-help/02-specification.md` |
| `docs/tours-e-ajuda/03-revisao-da-especificacao.md` | `docs/tours-and-help/03-specification-review.md` |
| `docs/tours-e-ajuda/04-plano-e-execucao.md` | `docs/tours-and-help/04-plan-and-execution.md` |
| `docs/desempenho/2026-12-06-analise-lentidao-troca-de-paginas.md` | `docs/performance/2026-12-06-page-switch-slowness-analysis.md` |
| `docs/revisoes-gerais/2026-12-06-revisao-banco-backend-frontend.md` | `docs/reviews/2026-12-06-database-backend-frontend-review.md` |
| `docs/ferramentas/auditoria-responsividade/` | `docs/tools/responsive-audit/` |
