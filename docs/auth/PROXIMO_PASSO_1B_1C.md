# Próximo passo: fases 1B + 1C — login na tela e cada pessoa vendo o que é seu

> Status: **roteiro pronto para começar; nada iniciado.** Registrado em 2026-11-30 (sessão do Claude Desktop) a pedido do usuário.
> Branch: **`arch/v3`** (local, sem upstream). Commit, push e merge só com pedido do usuário.
> Referências: `PLANO_AUTH.md` §4 (fases), `CASOS_DE_USO.md` (UC-xx, US-xx, SEC-xx), `docs/redesign/HANDOFF.md` §1 (regras).
> Toda a interface em **inglês**; visual atual (componentes de `frontend/src/components/ui/`, sem mudar estilo).

---

## 1. Onde paramos

A **fase 1A (backend do login)** está pronta, commitada na `arch/v3` (`944091c`), com 139 testes passando.

O backend tem:
- contas, sessão em cookie httpOnly e senha com Argon2id;
- convite, redefinição de senha, bloqueio, log de segurança e anonimizar;
- os comandos `python -m cli`.

Em 2026-11-30, o usuário pediu um teste prático e o fluxo inteiro funcionou no navegador, passando pelo proxy do Vite na porta 5173. Depois do teste, o banco local voltou a não ter nenhuma conta.

O que **ainda não existe**:
- **Telas:** o app não pede login.
- **Filtro por pessoa:** as rotas antigas (`/ideas`, `/planning`, `/cycle`, `/category`, `/owner`) continuam abertas e devolvem tudo para todos.

## 2. Por que 1B e 1C juntas

A 1B (backend) passa a **exigir sessão em todas as rotas** e a filtrar os dados por pessoa. Sem as telas da 1C, o app ficaria inacessível. Por isso as duas vão no **mesmo bloco de trabalho e no mesmo merge**, com a 1B feita primeiro, no backend e com testes, e a 1C logo em seguida.

---

## 3. Fase 1B — backend (fazer primeiro)

| # | O que | Onde | Referência |
|---|---|---|---|
| B1 | Sessão exigida no app inteiro (dependência global), com as exceções `GET /health`, `GET /auth/status`, `POST /auth/login`, `/auth/logout`, `/auth/token/check`, `/auth/accept-invite`, `/auth/reset-password`. `GET /` também passa a exigir. | `main.py`, `auth_deps.py` | SEC-12 |
| B2 | Checagem anti-CSRF (`Origin`/`Referer` = `APP_ORIGIN` + `X-Requested-With: BankOfIdeas`) em **todo** POST/PUT/PATCH/DELETE, não só em `/auth` e `/users`. | `main.py`, `auth_deps.py` | SEC-05 |
| B3 | Funções únicas de visibilidade: `visible_ideas(user)` ("minha" = criei **ou** o owner é o meu), `visible_plannings(user)`, `visible_cycles(user)`. **Todas** as rotas e aliases antigos passam a usá-las. Item alheio → **404**; rota de admin → **403**. | `services/` (novo módulo), `idea_services.py`, `planning_service.py`, `checklist_service.py`, `cycle_service.py` | UC-15, UC-16 |
| B4 | Ideia nova grava `created_by_user_id = eu`; owner padrão = o meu; recusar owner de conta desativada (`400 "This owner's account is deactivated."`). | `idea_services.py` | UC-12, UC-15 (pendência da 1A) |
| B5 | Ciclos por pessoa: `cycle.owner_user_id = eu` ao criar; a regra fixa "ciclo só aceita planning visível ao dono" (`409 "This planning isn't visible to the cycle owner."`); ciclo sempre filtrado ("{n} planning(s) you can't see", progresso só do visível, 409 de datas sem nome alheio); "Remove plannings you can't see"; "Remove my planning from this cycle" em ciclo alheio; ciclos "Unassigned" só para admin; `POST /cycle/assign-unowned` (regra da maioria). | `cycle_service.py`, `routes/cycle.py`, `schemas/cycle.py` | UC-19, UC-18 passo 5, US-18 |
| B6 | Categorias e owners: escrita só admin (403 para member). Excluir owner ligado a conta → "This owner is linked to {email}'s account. Delete that account first, or rename the owner instead." | `category_service.py`, `owner_service.py`, rotas | UC-21 (pendência da 1A) |
| B7 | Admin: `?scope=all\|mine` nas listas (ignorado para member). Owners com "Linked to {email}" / "No account" e nº de ideias. | rotas de listas, `owner_service.py` | UC-16, UC-18 |
| B8 | Testes: os 79 testes antigos passam a usar cliente logado (fixtures já existem: `admin_client`, `make_client`, `member` em `tests/test_auth.py`); testes novos de visibilidade (404 alheio, 403 admin, aliases `/ideas/list` e `/planning/plannings`, ciclo com planning invisível, 409 sem nome alheio). | `backend/tests/` | US-14, US-18, US-20, US-21 |
| B9 | Trocar `HTTP_422_UNPROCESSABLE_ENTITY` por `HTTP_422_UNPROCESSABLE_CONTENT` em `routes/cycle.py:43` (aviso dos testes). | `routes/cycle.py` | manutenção |

**Pronto quando:** member nunca recebe dado alheio em nenhuma rota (inclusive dentro de ciclos e no 409), e admin vê tudo. Também: todos os testes passando e o `coherence-auditor` sem achados (`.claude/agents/`).

---

## 4. Fase 1C — frontend (logo depois da 1B)

### 4.1 Base (fazer primeiro)
| # | O que | Onde |
|---|---|---|
| F1 | `api.js`: mandar `credentials: "same-origin"` e o cabeçalho `X-Requested-With: BankOfIdeas` em toda requisição; erro **401** abre o modal de sessão expirada (F4), exceto nas próprias rotas `/auth/*`; **429** mostra a mensagem do servidor. | `services/api.js` |
| F2 | Serviços novos: `authApi` (`status`, `login`, `logout`, `logoutAll`, `me`, `updateMe`, `changePassword`, `checkToken`, `acceptInvite`, `resetPassword`) e `usersApi` (`list`, `invite`, `update`, `remove`, `deactivate`, `reactivate`, `anonymize`, `resetLink`, `inviteLink`, `unlock`, `events`). | `services/auth.js`, `services/users.js` |
| F3 | `AuthContext`: carrega `GET /auth/status` e `GET /auth/me` ao abrir; guarda o usuário e o papel; `signIn`, `signOut`; guarda em memória o e-mail do último `/auth/me` (para o modal). | `context/AuthContext.jsx`, `main.jsx`/`App.jsx` |
| F4 | Guarda de rotas: sem sessão → `/login?next=<rota>` (aceitar só caminho interno `/…` sem `//`). Sessão expirada no meio do uso → **modal** "Your session has expired. Sign in again to continue." com o e-mail preenchido, **sem perder o que estava digitado**; entrou com outra conta → recarrega no Dashboard. | `App.jsx`, `router/routes.jsx`, componente novo de modal |

### 4.2 Telas públicas
| Rota | Conteúdo (textos do `CASOS_DE_USO.md`) |
|---|---|
| `/login` | "Email", "Password", "Keep me signed in on this device", "Sign in", "Forgot password?", rodapé "Accounts are created by an admin. Ask yours for an invitation."; avisos de conta (`notices`) mostrados uma vez após entrar; "You have signed out." após sair. |
| "No admin yet" | Quando `admin_exists = false`: "No admin yet. Ask the person who runs the server to create one with: docker compose exec api python -m cli create-admin". |
| `/accept-invite` | Lê `#token=`, apaga da barra (`history.replaceState`), `token/check` → "Welcome to Bank of Ideas" (e-mail só leitura, "Name", "Password", "Confirm password", "Create account"). Link inválido → "This invitation link is no longer valid. Ask an admin for a new one." |
| `/reset-password` | Mesmo padrão: "Choose a new password", "New password", "Confirm password", "Save new password"; depois, Dashboard com "Your password was changed." |
| `/forgot-password` | Fase 1: só "Password resets are handled by your admin. Ask them for a reset link." |

Campos de senha com "Show password" e colar permitido; mensagens de política vêm do servidor (SEC-02).

### 4.3 Telas de quem está logado
| # | O que | Onde |
|---|---|---|
| F5 | Menu do usuário na Topbar (nome, "Profile", "Sign out"); no celular, dentro da barra de baixo atual. | `Topbar.jsx`, `MobileTabBar.jsx` |
| F6 | Settings → **"Profile"**: "Name", "Email" (pede "Current password"), "Role" (só leitura), "Member since"; "Change password" ("Current password", "New password", "Confirm new password"); "Sign out of all devices"; trava "To delete your account, ask an admin." | `pages/Settings.jsx`, novo `Settings/ProfilePanel.jsx` |
| F7 | Settings → **"Users"** (só admin): lista com "Name", "Email", "Role", "Status", "Last sign-in"; "Invite user" (e-mail, papel, owner novo ou existente sem conta) mostrando o link **uma vez** com "Copy link"; ações "Edit", "Create reset link", "Create new invitation link", "Unlock", "Deactivate"/"Reactivate", "Delete", "Anonymize" (com as confirmações e travas do UC-11/12/20); "Security log" só leitura com "Security log entries can't be edited or deleted." | novo `Settings/UsersPanel.jsx` |
| F8 | Owners e Categories para member: aba **Owners some**; **Categories só leitura** com "Categories are shared by everyone. Only admins can add or change them." (a mesma frase ao lado do campo de categoria da ideia); no campo de owner, "Don't see the person? Owners are managed by admins. Ask an admin to add or rename a person." | `Settings.jsx`, `OwnersPanel.jsx`, `CategoriesPanel.jsx`, `IdeaFormPanel.jsx` |
| F9 | Ideas: aviso fixo para member enquanto houver ideias antigas sem conta ("You see ideas you created or own. Ideas from before accounts existed are visible to admins until they're assigned to you."); trocar owner de ideia que ele não criou → "You won't be able to see this idea after this change. Continue?". | `pages/Ideas.jsx`, `IdeaDetailPanel.jsx` |
| F10 | Cycles: seção "Cycles with your plannings" (só leitura, "Owned by {name}", "Remove my planning from this cycle"); "{n} planning(s) you can't see"; admin: "Cycle owner", "Unassigned", "Assign old cycles". | `pages/Cycles.jsx`, `Cycle/*` |
| F11 | Admin: seletor "Show: Everyone / Only mine" em Ideas, Planning, Cycle e Dashboard (lembrado no navegador). | páginas + `utils/dashboardMetrics.js` só para o seletor |

**Pronto quando:**
- A auditoria de responsividade dá 0 rolagem lateral, inclusive nas telas novas. É preciso incluir as telas novas em `docs/redesign/responsive-audit/audit.js` e simular as rotas `/auth/*` em `fixtures.js`.
- O `coherence-auditor` passa sem achados.
- Build e testes passam.
- O usuário valida as telas.

---

## 5. Como começar (checklist da próxima sessão)

1. Ler `docs/redesign/HANDOFF.md` §1 e §2 e este arquivo.
2. Conferir: `git branch --show-current` = `arch/v3`, `git status --short` vazio, `docker compose ps` com os 3 serviços, `alembic current` = `0004_auth`.
3. Fazer a 1B (seção 3) com testes. **Nada de frontend antes de a 1B estar verde.**
4. Fazer a 1C (seção 4), na ordem 4.1 → 4.2 → 4.3.
5. Para testar as telas no app local:
   - criar o admin com `docker compose exec -it api python -m cli create-admin`;
   - convidar um member pela tela "Users" e abrir o link numa janela anônima.

   Contas de teste usam `@example.test`. Pergunte ao usuário antes de deixar contas no banco local dele; o teste de 2026-11-30 apagou as suas.
6. Ao terminar, mostrar ao usuário e atualizar o HANDOFF (§5 dele). Commit só com pedido.

## 6. Decisões que podem aparecer no caminho (perguntar ao usuário)
- Onde fica o menu do usuário no celular (dentro da barra de baixo ou no topo, ao lado do anel do ciclo).
- Se a lista "Users" deve ter busca já na primeira versão (poucos usuários → recomendação: não).
- As 3 decisões abertas do `CASOS_DE_USO.md` §7 (D-09, D-10, D-12) seguem com o padrão adotado, salvo pedido.

## 7. Depois da 1B + 1C
**Fase 1D: produção.**
- Configurar `APP_ENV=production`, `APP_ORIGIN`, `AUTH_SECRET_KEY`, `SESSION_COOKIE_SECURE` e `FORWARDED_ALLOW_IPS`.
- No nginx: cabeçalhos de segurança, IP real e HTTPS obrigatório.
- Lista completa de senhas comuns, README e o roteiro de migração dos owners para contas.

Depois vêm a fase 1.1 (e-mail) e o tour de boas-vindas (`docs/onboarding/TOUR_PLANEJAMENTO.md`).

---

## 8. Execução (2026-12-01, sessão do Claude Desktop) — **feito, não commitado**

O usuário autorizou começar ("pode seguir para o desenvolvimento… do front-end"). As fases 1B e 1C foram feitas juntas na `arch/v3`.

**1B — backend:**
- `services/visibility.py` (novo) concentra as regras de quem vê o quê.
- Todas as rotas de dados exigem sessão e a checagem anti-CSRF (`main.py`).
- Ideias, plannings e checklist são filtrados por pessoa; item alheio responde 404.
- Ciclos têm dono e seguem a regra do UC-19. Rotas novas: `DELETE /cycle/{id}/hidden-plannings` e `POST /cycle/assign-unowned`.
- Categorias e owners: escrita só para admin. Owner ligado a conta não é excluído. Owner de conta desativada não recebe ideia nova.
- `?scope=mine` para o admin. `/auth/me` ganhou `legacy_ideas_pending`.
- O `HTTP_422_UNPROCESSABLE_ENTITY` obsoleto foi trocado.
- Testes:
  - os antigos rodam como admin logado (fixture `client`); `anon_client` é o visitante;
  - `tests/test_visibility.py` é novo;
  - **154 passando**.

**1C — frontend:**
- Base:
  - `services/api.js` envia o cookie e o cabeçalho anti-CSRF, abre o modal no 401 e aplica o escopo;
  - `services/auth.js`, `services/users.js`, `context/AuthContext.jsx`;
  - `components/auth/`: `AuthShell`, `RequireAuth`, `SessionExpiredModal`, `UserMenu`, `NoticeBanner`, `ScopeToggle`;
  - `pages/auth/`: `Login`, `TokenPasswordPage` (convite e reset), `ForgotPassword`, `NoAdmin`;
  - `App.jsx` (rotas públicas e guarda), `main.jsx`, `MainLayout` e `Topbar` (menu do usuário).
- Feito por 3 agentes em paralelo, cada um com arquivos exclusivos:
  - Settings: Profile, Users com Security log, Owners com "Invite as user", Categories só leitura para member;
  - Cycles: "Cycles with your plannings", ciclo alheio só leitura, "Remove my planning", "{n} planning(s) you can't see", "Cycle owner", "Assign old cycles";
  - Ideas, Planning e Dashboard: owner padrão, frases de trava, aviso de ideias antigas, confirmação ao perder acesso, `ScopeToggle`.
- Build ok; testes 19/19.

**Verificação:**
- **Teste prático no navegador**, com contas `qa-*@example.test` apagadas no fim; o banco voltou ao estado anterior:
  - login errado e certo, com `next`;
  - convite pela tela "Users", com owner existente;
  - aceitar o convite, com o token apagado da barra;
  - visão de member: 2 ideias + a criada, aviso de ideias antigas, Settings sem Owners/Users, Categories só leitura, ciclo alheio em "Cycles with your plannings";
  - sessão expirada no meio do formulário: o modal abre, o texto digitado fica e o salvar funciona depois de entrar;
  - "Sign out" leva a "You have signed out.".
- **`coherence-auditor`:** 4 achados, nenhum grave. Corrigido: `idea_count` dos owners não vai mais para member. Os demais foram aceitos por desenho: ideias de "Former user" ficam com os admins, que podem reatribuir; o seletor de dono do ciclo já mostra o dono desativado.
- **Revisão independente do frontend:** 1 achado médio e 6 baixos. Corrigidos:
  - modal de sessão expirada também no Profile;
  - `next` não aceita `/\…` nem rotas públicas;
  - `replaceState` preserva o estado do router;
  - o token do link fica só nesta aba (`sessionStorage`), para um F5 não "invalidar" o link;
  - contador de geração contra a corrida entre `refresh` e login, e tela "Couldn't reach Bank of Ideas" com "Try again" quando a API não responde;
  - "Sign out" só limpa a tela depois de o servidor confirmar.
- **Não corrigido (registrado):**
  - se o 401 acontecer no carregamento de uma lista, depois de entrar pelo modal a lista só volta com F5;
  - o modal entra sem "Keep me signed in".
- **Auditoria de responsividade:** `audit.js`, `extras.js` e `fixtures.js` ganharam sessão simulada de admin, as abas Profile e Users, as telas públicas (login, convite, reset, esqueci a senha) e o menu do usuário.
  - Primeira rodada: 34 rolagens, todas causadas pelo avatar novo no topo, em 768px e em 320px com "Extra large".
  - Correção: `Topbar.jsx` com espaçamentos menores abaixo de `sm` e itens do menu com `px-2` em `md`; avatar com 28px abaixo de `sm`.
  - Resultado final: **0 de 252** e extras com 0 problemas.
