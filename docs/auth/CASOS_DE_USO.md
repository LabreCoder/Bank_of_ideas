# Contas de usuário, login e perfis — Casos de uso e histórias

> Status: **versão final da fase 0 (decisões aceitas em 2026-11-30)**. Nada implementado.
> Base: decisões de `PLANO_AUTH.md` §2 (todas aceitas), correções de `PLANO_AUTH.md` §3 e os 32 achados de `REVISAO_CASOS_DE_USO.md` (rastreados na seção 10).
> Idioma: documento em português; todo texto de tela em inglês entre aspas, como no resto do app.
> Regra de coerência (obrigatória): todo dado que o usuário escreve pode ser visto, editado e removido depois, salvo travas intencionais **explicadas na interface**. Travas marcadas **[trava]** com o texto da tela.
> Fases (de `PLANO_AUTH.md` §4): **1A** fundação no backend · **1B** visibilidade no backend · **1C** frontend · **1D** produção e migração · **1.1** depois · **futuro**. Um UC com "1A · 1C" tem a API na 1A e a tela na 1C.

---

## 0. Ponto de partida (verificado no código)

| Item | Hoje | Consequência |
|---|---|---|
| Autenticação | Nenhuma. Rotas abertas, inclusive os aliases antigos `GET /ideas/list`, `/owner/owners`, `/planning/plannings`, a raiz `GET /` e `/docs`, `/redoc`, `/openapi.json` do FastAPI. | Sessão exigida no nível do app, com lista de exceções (SEC-12). Filtro no *service*, para valer também nos aliases. |
| `owner` | `id` + `name` (nome **não** é único). Excluir owner ligado a ideia → 409. | Continua como **responsável**; toda conta tem um owner (seção 2). |
| `idea.owner_id` / `idea.created_by` | `owner_id` obrigatório; `created_by` é FK para `owner`, sem `ON DELETE`, e só **copia** o `owner_id` na criação. | Os dados atuais não dizem quem criou a ideia; a migração se apoia no `owner_id`. `created_by` impediria excluir owners antigos → `ON DELETE SET NULL` na `0004_auth`. |
| Ideias | **Não podem ser excluídas**, só "Deactivate" (trava já explicada na tela). | Na visibilidade, "desativar" ocupa o lugar de "excluir". |
| Planning / checklist | Planning 1:1 com ideia; checklist pertence ao planning. | Visibilidade herdada da ideia. |
| Ciclos | Globais. `CycleResponse.plannings` embute o planning completo; status, progresso e conflitos de data (409 com `idea_name`) contam **todos** os plannings; excluir ciclo desvincula todos. | Ciclos por usuário com filtro obrigatório (UC-19). |
| Categorias | Globais; qualquer pessoa cria em Settings → Categories. | Passam a ser escritas só pelo admin (decisão 5). |
| Dashboard | Calculado **no navegador** a partir de `/ideas`, `/planning`, `/category`, `/cycle`. | Filtrar no backend basta; filtrar só na tela vazaria dados. |
| Detalhe por URL | `/ideas/:id`, `/planning/:id`, `/cycle/:id` procuram o item na lista já carregada; ausente → `NotFoundMessage` ("Idea not found", "Planning not found"). | Item alheio cai nesse mesmo aviso (UC-15). |
| Appearance / Sound | `localStorage` do navegador. | Continuam por dispositivo. |
| Produção | nginx HTTP (`127.0.0.1:8080`) faz proxy `/api/` → `api:8000/`; uvicorn `--workers 2 --proxy-headers`; `CORS_ORIGINS` padrão `http://localhost:8080,…`; `allow_credentials=True`. | Nada de estado de auth em memória (2 processos); IP real e origem confiável precisam de configuração (SEC-05, SEC-08). |
| E-mail | Nenhum servidor. | Fase 1 sem e-mail (decisão 7). |

**Termos:** **conta** = quem faz login (tabela `app_user`; `user` é reservada no PostgreSQL). **Owner** = responsável pela ideia, com ou sem conta. **"Minha" ideia** = criei (`created_by_user_id = eu`) **ou** o owner é o meu. **Admin** = o "usuário master" (na tela: "Admin"); os demais são "Member".

---

## 1. Atores e papéis

| Ator | Descrição | Fase |
|---|---|---|
| **Visitor** | Não logado. Só vê "Sign in", "Accept invitation", "Forgot password?", "Reset password" e, enquanto não houver admin, a tela "No admin yet". | 1C |
| **Member** | Trabalha nas próprias ideias, plannings, checklists e ciclos; escolhe owner e categoria nas listas mantidas pelo admin. | 1B |
| **Admin** | Tudo do Member, mais: vê e edita dados de todos, gerencia contas, owners, categorias e ciclos sem dono, vê o log de segurança. Pode haver vários; nunca menos de um ativo. | 1A–1C |
| **Operator** | Quem tem acesso ao servidor. Não é papel no app: cria o primeiro admin e recupera acesso pela CLI (UC-01, UC-17). | 1A |
| **Sistema** | Expira sessões e tokens, limita tentativas, grava o log, limpa registros vencidos. | 1A |
| **Team lead / Team member** | Visualização em grupo (seção 8). | futuro |

`role ∈ {admin, member}`, lido do banco a cada requisição (mudança de papel vale na hora).

---

## 2. Modelo de dados (migração `0004_auth`, fase 1A)

| Tabela / coluna | Conteúdo e restrições |
|---|---|
| `app_user` | `id`, `email` (índice único em `lower(email)`), `password_hash` (nulo até aceitar o convite), `role` (`CHECK in ('admin','member')`), `is_active`, `owner_id` (**único, obrigatório**, FK `owner`), `created_at`, `updated_at`, `last_login_at`, `password_changed_at` |
| `user_session` | `id`, `user_id` (FK, `ON DELETE CASCADE`), `token_hash` (SHA-256 do cookie, único), `created_at`, `last_seen_at`, `expires_at`, `persistent`, `ip`, `user_agent`, `revoked_at` |
| `auth_token` | `id`, `user_id` (FK, cascade), `purpose` (`CHECK in ('invite','reset')`), `token_hash`, `created_by_user_id`, `expires_at`, `used_at`; índice único parcial `(user_id, purpose) WHERE used_at IS NULL` (um token ativo por usuário e propósito) |
| `login_attempt` | `identifier_key` = **HMAC-SHA-256** do e-mail normalizado com `AUTH_SECRET_KEY` (SHA puro seria revertível por dicionário), `ip`, `at`, `success` |
| `auth_event` | Log de segurança (SEC-10); `actor_user_id`/`target_user_id` com `ON DELETE SET NULL` |
| `idea.created_by_user_id` | Nova, nula nos dados antigos. |
| `idea.created_by` (antiga) | Mantida sem uso; FK refeita com `ON DELETE SET NULL`; removida na 1.1. |
| `cycle.owner_user_id` | Nova; **nula = ciclo sem dono**, visível e editável só por admins. |

Toda conta **é** um owner (`app_user.owner_id`): o nome mora só em `owner.name`, "minhas ideias" é uma comparação simples, e owners sem conta continuam existindo.
**Limpeza:** não há agendador no app. Sessões expiradas, tokens vencidos e `login_attempt` com mais de 24 h são apagados no máximo uma vez por hora, na primeira requisição de login depois disso, e também pelo comando `cli cleanup`. `auth_event` segue a retenção da SEC-10.

---

## 3. Casos de uso

Formato: objetivo · ator · pré-condições · fluxo · alternativos/erros · regras. Mensagens definidas uma vez; os UCs seguintes só as citam.

### UC-01 — Primeiro admin (fase 1A CLI · 1C tela)
- **Objetivo:** sair do estado "sem admin" sem deixar a instância aberta. **Ator:** Operator.
- **Pré-condições:** nenhuma conta admin ativa.
- **Fluxo:**
  1. `GET /auth/status` responde `{"admin_exists": false}`; o frontend mostra a tela pública "No admin yet. Ask the person who runs the server to create one with: docker compose exec api python -m cli create-admin". Nada mais funciona (não há quem faça login).
  2. O Operator roda `cli create-admin`; o comando pede no terminal "Email", "Name", "Password" e "Confirm password" (sem eco) e, se houver owners sem conta, pergunta "Link to an existing owner? [number / Enter = create new]".
  3. Cria a conta admin, grava `admin_created` (ator `cli`); a tela passa a ser "Sign in".
- **Erros:** e-mail já usado → "An account with this email already exists."; senha fora da política → SEC-02.
- **Regras:** não existe fluxo web de setup. Senha nunca como argumento. `create-admin` também serve para criar outro admin depois (o Operator já tem acesso total ao servidor).

### UC-02 — Admin convida um usuário (fase 1A · 1C)
- **Cadastro só por convite** (decisão 1): app interno, ideias da empresa, e sem e-mail não há como confirmar identidade num auto-cadastro.
- **Ator:** Admin. **Fluxo:**
  1. Settings → "Users" → "Invite user": "Email", "Role" (Member/Admin), "Owner" ("Create a new owner" + "Name", ou um owner existente **sem conta**).
  2. Cria a conta sem senha, vincula o owner e gera o convite (`auth_token` `invite`, 72 h).
  3. Mostra o link uma vez, com "Copy link" e "Send this link to {name}. It works once and expires in 3 days."
- **Erros:** e-mail de conta ativa → "An account with this email already exists."; de conta desativada → "This email belongs to a deactivated account. Reactivate it instead."
- **Regras:** status na lista: "Invited" ou, vencido o prazo, "Invitation expired"; para conta só convidada a ação é "Create new invitation link" (invalida o anterior), nunca "Create reset link". O admin nunca define nem vê a senha. Convite por e-mail: 1.1.

### UC-03 — Aceitar convite (fase 1A · 1C)
- **Ator:** Visitor com link. **Pré-condições:** token válido, não usado, não expirado, conta ativa.
- **Fluxo:** abre `/accept-invite#token=…` → o frontend lê o token e o apaga da barra (`history.replaceState`) → `POST /auth/token/check` → "Welcome to Bank of Ideas" com e-mail (só leitura), "Name" (editável), "Password", "Confirm password" → "Create account" → senha gravada, token consumido, sessão iniciada, Dashboard.
- **Erros:** token inválido, usado ou expirado, ou conta desativada → "This invitation link is no longer valid. Ask an admin for a new one."
- **Regras:** se houver outra conta logada no navegador, a sessão dela é encerrada antes. Convite e reset (UC-08) **iniciam sessão** ao terminar: quem tem o link define a senha e entraria com ela logo depois de qualquer forma, então não iniciar sessão não protegeria nada.

### UC-04 — Login (fase 1A · 1C)
- **Ator:** Visitor. **Pré-condições:** conta ativa com senha.
- **Fluxo:** `/login` → "Email", "Password", "Keep me signed in on this device" → "Sign in" → sessão (SEC-04) → volta ao `next` ou ao Dashboard. Login **só por e-mail** (decisão 8).
- **Erros:** senha errada, e-mail inexistente, conta desativada ou só convidada → "Incorrect email or password."; limites → UC-14; `next` que não seja caminho interno (`/…` sem `//`) é ignorado.
- **Regras:** e-mail sem diferenciar maiúsculas e sem espaços nas pontas; senha exatamente como digitada. Sucesso zera falhas daquele e-mail, grava `login_success`, re-hasheia se os parâmetros mudaram e mostra uma vez os **avisos de conta**: "Your password was reset by an admin on {date}." / "Your email was changed by an admin on {date}." (eventos do `auth_event` feitos por outra pessoa desde o último login).
- **Mensagens:** "Forgot password?"; rodapé "Accounts are created by an admin. Ask yours for an invitation."

### UC-05 — Logout (fase 1A · 1C)
- **Ator:** Member/Admin. **Fluxo:** menu do usuário na Topbar (no celular, dentro da barra atual) → "Sign out" → sessão revogada no banco, cookie apagado, login com "You have signed out."
- **Alternativo:** Settings → "Profile" → "Sign out of all devices" revoga todas as sessões da conta.
- **Regras:** responde 204 mesmo com sessão já vencida. O cookie antigo, se reenviado, dá 401.

### UC-06 — Sessão expirada (fase 1C)
- **Ator:** Sistema + Member/Admin. **Pré-condições:** sessão vencida (SEC-04) ou revogada.
- **Fluxo:** a chamada recebe 401; o `api.js` abre, por cima da página, "Your session has expired. Sign in again to continue." com o e-mail do último `/auth/me` (guardado em memória) e o campo de senha. Após entrar, o modal fecha e o formulário aberto continua como estava.
- **Alternativos:** entrou com **outra** conta → o app recarrega no Dashboard (o que estava na tela era do usuário anterior); fechou o modal → `/login?next=<rota atual>`.
- **Regras:** o modal preserva o que o usuário digitou (regra de coerência); o `useUnsavedChangesGuard` existente só avisa ao sair da página, não evita a perda num redirecionamento.

### UC-07 — Esqueci a senha (fase 1C · autoatendimento na 1.1)
- **Fase 1:** "Forgot password?" mostra só "Password resets are handled by your admin. Ask them for a reset link." Sem campo, sem pedido registrado (uma fila aberta a visitantes não confirmaria identidade).
- **Fase 1.1 (SMTP opcional):** "Email" → "Send reset link" → sempre "If an account exists for this email, we sent a link to reset the password. It expires in 30 minutes." → UC-08. Resposta igual e com tempo igual para e-mail existente ou não; 3 pedidos/h por e-mail.

### UC-08 — Redefinir senha pelo link (fase 1A · 1C)
- **Ator:** Visitor com link (UC-13, UC-17; na 1.1 também UC-07).
- **Fluxo:** abre o link → token lido e apagado da barra → `POST /auth/token/check` (só valida, nunca consome) → "Choose a new password": "New password", "Confirm password" → "Save new password" → consumo atômico do token, senha gravada, **todas** as sessões revogadas, falhas zeradas, `password_reset_completed`, nova sessão, Dashboard com "Your password was changed."
- **Erros:** token inválido, usado ou expirado → "This reset link is no longer valid. Ask an admin for a new one."; política → SEC-02.

### UC-09 — Trocar senha logado (fase 1A · 1C)
- **Fluxo:** Settings → "Profile" → "Current password", "New password", "Confirm new password" → "Change password" → senha gravada, **outras** sessões e tokens de reset pendentes revogados, "Password changed. You were signed out on other devices."
- **Erros:** senha atual errada → "Current password is incorrect." (conta para o UC-14); igual à atual → "Choose a password different from the current one."; política → SEC-02.

### UC-10 — Editar perfil (fase 1A · 1C)
- **Fluxo:** Settings → "Profile": "Name" (edita o `owner.name` vinculado, logo muda em todas as ideias), "Email" (exige "Current password"), "Role: Member" (só leitura), "Member since".
- **Erros:** e-mail em uso → "This email is already in use."; nome vazio → "Name is required."
- **Regras:** trocar e-mail revoga tokens pendentes e grava `email_changed` com antes/depois mascarados (`a***@example.com`). Member não muda o próprio papel. **[trava]** "To delete your account, ask an admin." (o admin usa UC-12 ou UC-20).

### UC-11 — Admin gerencia usuários (fase 1A · 1C)
- **Fluxo:** Settings → "Users" (só admin): "Name", "Email", "Role", "Status" ("Active", "Invited", "Invitation expired", "Locked", "Deactivated"), "Last sign-in". Ações: "Edit" (nome, e-mail, papel, "Linked owner"), "Create reset link" (UC-13), "Unlock" (UC-14), "Deactivate"/"Reactivate"/"Delete" (UC-12), "Anonymize" (UC-20), "Security log".
- **Regras / travas:**
  - **[trava]** rebaixar, desativar, excluir ou anonimizar o **último admin ativo**: "There must be at least one active admin." Checado na mesma transação, com `SELECT … FOR UPDATE` nas contas admin ativas, para que dois admins agindo ao mesmo tempo não zerem os admins.
  - **[trava]** o admin não muda o próprio papel nem desativa, exclui ou anonimiza a si mesmo pela lista: "You can't do this to your own account. Ask another admin."
  - Trocar e-mail de alguém revoga os tokens pendentes dessa conta e gera o aviso de conta do UC-04.
  - "Linked owner" troca o owner da conta por outro **sem conta**; o anterior fica como owner sem conta (o admin decide se o exclui).
  - Mudança de papel grava `user_role_changed` (antes/depois).

### UC-12 — Desativar, reativar e excluir conta (fase 1A · 1C)
- **Desativar:** "Deactivate {name}? They will be signed out and won't be able to sign in. Their ideas, plannings and cycles stay as they are." → `is_active = false`, sessões e tokens pendentes revogados, `user_deactivated`.
- **Dados do desativado:** nada é apagado nem escondido. Admins e quem mais tiver acesso pela regra "minha" continuam vendo e editando. O owner aparece como "{name} (deactivated)" nas ideias existentes; para ideias **novas** ele não aparece na lista e o servidor recusa (`400 "This owner's account is deactivated."`). Os ciclos dele continuam dele; o admin pode reatribuí-los (UC-19).
- **Reativar:** "Reactivate" → entra com a senha antiga; o admin pode gerar um reset junto.
- **Excluir:** só conta sem dados (nenhuma ideia criada, nenhum ciclo, owner sem ideias). Exclui a conta; o owner fica sem conta. **[trava]** com dados: "This user still has ideas or cycles. Deactivate the account, or anonymize it if their personal data must be removed."

### UC-13 — Admin gera link de redefinição (fase 1A · 1C)
- **Fluxo:** "Create reset link" → "Anyone with this link can set a new password for {name}. Send it only to them." → link exibido uma vez, 24 h, "Copy link" → UC-08.
- **Regras:** novo link invalida o anterior; `reset_link_created` registra quem gerou para quem; vale também para outro admin. O titular vê o aviso de conta no próximo login. Risco aceito: um admin pode usar o link ele mesmo e entrar como a pessoa (D-12).

### UC-14 — Limite de tentativas e bloqueio (fase 1A)
- **Fluxo:** 5 falhas seguidas para o mesmo e-mail em 15 min → esse e-mail fica bloqueado até 15 min após a última falha, **mesmo com a senha certa**: "Too many failed attempts. Try again later, or ask an admin to unlock your account." Contado por e-mail digitado, exista a conta ou não.
- **Saídas:** admin "Unlock"; redefinir a senha (UC-08); `cli unlock --email` (UC-17) para o admin travado sem outro admin.
- **Por IP:** 100 falhas/15 min em qualquer rota pública de auth (login, `token/check`, aceitar convite, reset) → 429 "Too many attempts from this network. Try again in a few minutes." Alto de propósito: atrás de NAT ou sem IP real (SEC-08) esse limite vale para todos.
- **Regras:** bloqueio sempre temporário. Falhas de "Current password" (UC-09) contam.

### UC-15 — Member trabalha só com o que é seu (fase 1B · 1C)
- **Fluxo:** listas (Ideas, Planning, Cycle, Dashboard, calendário) trazem só o "meu". Nova ideia abre com "Owner" = eu; o member pode escolher **qualquer outro owner** ativo (decisão 4) e a ideia fica visível para quem criou e para a conta do owner. Embaixo da lista de owners: "Don't see the person? Owners are managed by admins. Ask an admin to add or rename a person."
- **Estado vazio / primeiro login:** aviso fixo no topo de Ideas enquanto existirem ideias antigas sem conta: "You see ideas you created or own. Ideas from before accounts existed are visible to admins until they're assigned to you."
- **Alternativos/erros:**
  - item alheio pela URL → a API responde 404 e a tela mostra o `NotFoundMessage` existente ("Idea not found", "Planning not found"), sem texto novo;
  - trocar o owner de uma ideia que ele **não criou** → "You won't be able to see this idea after this change. Continue?";
  - criar planning para ideia que não vê, ou vincular planning alheio → 404.
- **Regras:** filtro no backend, em `visible_ideas(user)`, `visible_plannings(user)`, `visible_cycles(user)`, usadas por todas as rotas, inclusive os aliases.

### UC-16 — Admin vê tudo (fase 1B · 1C)
- **Fluxo:** Ideas, Planning, Cycle e Dashboard ganham, só para admin, "Show: Everyone / Only mine" (padrão "Everyone", lembrado no navegador; API `?scope=all|mine`). O filtro por pessoa continua sendo o filtro de owner que já existe nas listas. Ideias de owner sem conta mostram "No account"; ciclos sem dono, "Unassigned".
- **Regras:** admin cria, edita e desativa ideias de qualquer pessoa, escolhe qualquer owner e vincula plannings respeitando a regra de ciclo (UC-19). Edições de admin em dados alheios não vão para o log (D-09).

### UC-17 — Comandos de servidor (fase 1A)
- **Ator:** Operator. `docker compose exec api python -m cli <comando>`:
  - `create-admin` (UC-01);
  - `reset-link --email` → imprime link de reset de 1 h (UC-08);
  - `unlock --email` → zera as falhas do e-mail;
  - `link-owner --owner-id --email` → liga um owner sem conta a uma conta que ainda não tem ideias, trocando o owner dela (UC-18);
  - `cleanup` → limpeza da seção 2.
- **Regras:** todos gravam `auth_event` com ator `cli`; senha só por prompt sem eco; nada exposto por HTTP.

### UC-18 — Migração dos dados existentes (fase 1A migração · 1D roteiro)
- **Ator:** Operator + Admin (decisão 10).
- **Fluxo:**
  1. Backup do banco; atualização. A `0004_auth` cria tabelas e colunas novas, refaz a FK de `idea.created_by` com `ON DELETE SET NULL` e **não altera nenhum dado** (ciclos antigos ficam sem dono, `owner_user_id` nulo).
  2. Operator cria o admin (UC-01), ligando-o ao próprio owner.
  3. Admin liga cada owner existente a uma conta: em "Invite user" escolhendo o owner (UC-02), em Settings → "Owners" → "Invite as user", ou pela CLI `link-owner`. A aba Owners mostra "Linked to {email}" ou "No account" e quantas ideias cada owner tem (owners com nome repetido se distinguem por isso).
  4. Quem aceita o convite passa a ver **todas** as ideias em que é owner, com plannings e checklists.
  5. Admin abre Cycle e usa "Assign old cycles": cada ciclo sem dono vai para a conta dona da **maioria** dos plannings vinculados (dono de um planning = conta do owner da ideia); empate ou nenhum planning com conta → continua "Unassigned" (só admins). Feito **depois** dos vínculos, porque antes disso não existem contas para receber os ciclos. A coluna "Cycle owner" na lista permite reatribuir vários de uma vez.
  6. Conferir com o roteiro da fase 1D.
- **Alternativos:** owners que nunca terão conta → ideias só com admins até o admin trocar o owner (o member vê o aviso do UC-15).
- **Regras:** `downgrade` apaga contas, sessões e log (avisado no README).

### UC-19 — Ciclos por usuário e plannings que o dono não vê (fase 1B · 1C)
- **Ator:** Member/Admin. Decisão 3: cada ciclo tem um dono (`owner_user_id`); compartilhar volta com grupos.
- **Regra fixa (invariante):** um ciclo **só aceita** plannings visíveis ao **dono do ciclo**. Vale para todos, inclusive admin vinculando em ciclo de outra pessoa: `409 "This planning isn't visible to the cycle owner."`
- **Quando a regra deixa de valer** (troca de owner de uma ideia, admin muda o "Cycle owner", ciclo antigo atribuído pela maioria, conta desativada), o ciclo é **sempre** entregue filtrado por `visible_plannings(user)`:
  - os plannings que o usuário não vê aparecem só como "{n} planning(s) you can't see", sem nome nem detalhe;
  - progresso e status usam só os plannings visíveis;
  - no 409 de datas do ciclo, conflitos invisíveis aparecem como "1 planning you can't see";
  - o dono do ciclo pode "Remove plannings you can't see from this cycle" (desvincula, não apaga os plannings);
  - excluir o ciclo confirma "This cycle also has {n} planning(s) you can't see. They will be removed from the cycle, not deleted."
- **O outro lado (meu planning em ciclo alheio):** o ciclo aparece no meu Cycle em "Cycles with your plannings", só leitura, com nome, período, "Owned by {name}" e apenas os meus plannings, e o aviso "This cycle belongs to {name}. You can only remove your own plannings from it." Ação: "Remove my planning from this cycle" com confirmação. Se o ciclo bloquear a data do meu planning, o 409 cita o nome do ciclo e oferece essa mesma ação.
- **Admin:** "Cycle owner" no detalhe e na lista; ciclos "Unassigned" são só de admins.

### UC-20 — Anonimizar uma pessoa (fase 1A · 1C)
- **Objetivo:** atender pedido de eliminação de dados pessoais (LGPD) sem perder as ideias (decisão 9). **Ator:** Admin.
- **Fluxo:** "Anonymize" → "Anonymize {name}? Their account, sessions and email are removed and their name becomes "Former user #{id}". Ideas, plannings and cycles are kept. This can't be undone." → apaga `app_user` (sessões e tokens em cascata); `owner.name` vira "Former user #{owner_id}" e o owner fica sem conta; ciclos dela ficam "Unassigned"; nas linhas de `auth_event` sobre ela, `ip`, `user_agent` e e-mails nos detalhes são apagados; grava `user_anonymized` (ator = admin, alvo sem identificação).
- **Regras:** travas do UC-11 (último admin, a si mesmo). As ideias passam a ser só de admins até o admin trocar o owner. Exportar os próprios dados: fora de escopo (seção 8).

### UC-21 — Admin mantém owners e categorias (fase 1B · 1C)
- **Owners (decisão 6):** a aba Settings → "Owners" **some para member**; o member só muda o próprio nome em "Profile". Admin cria owners sem conta, renomeia, liga a contas e exclui. **[trava]** excluir owner com ideias: mantém a mensagem atual ("…still linked to one or more ideas"); excluir owner ligado a conta: "This owner is linked to {email}'s account. Delete that account first, or rename the owner instead." A condição considera só `idea.owner_id` (`created_by` virou `SET NULL`). Owners criados por members antes do auth passam a ser mantidos pelo admin.
- **Categorias (decisão 5):** compartilhadas; só admin cria, edita e remove. Para member a aba Categories fica só leitura, com "Categories are shared by everyone. Only admins can add or change them." (a mesma frase aparece ao lado do campo de categoria da ideia). A trava atual de exclusão com ideias continua.
- **API:** escrita em `/owner` e `/category` por member → 403.

---

## 4. Histórias de usuário e critérios de aceite

| ID | História | UC |
|---|---|---|
| US-01 | As an operator, I want to create the first admin from the server command line, so that nobody else can take over a fresh instance. | UC-01, UC-17 |
| US-02 | As an admin, I want to invite people by link, so that only people I choose get an account, even without email. | UC-02 |
| US-03 | As an invited person, I want to set my own password from the invitation, so that nobody else knows it. | UC-03 |
| US-04 | As a member, I want to sign in with my email and password, so that I reach my own ideas. | UC-04 |
| US-05 | As a member, I want to stay signed in on my own computer, so that I don't type my password every day. | UC-04 |
| US-06 | As a member, I want to sign out here or everywhere, so that nobody uses my session. | UC-05 |
| US-07 | As a member, I want to sign in again without losing what I was typing when my session expires. | UC-06 |
| US-08 | As a member who forgot the password, I want a clear way to get a new one, so that I'm not stuck. | UC-07, UC-08, UC-13 |
| US-09 | As a member, I want to change my password, so that I can replace a weak or leaked one. | UC-09 |
| US-10 | As a member, I want to edit my name and email, so that my data stays correct. | UC-10 |
| US-11 | As an admin, I want to manage users and roles, so that access matches who works here. | UC-11 |
| US-12 | As an admin, I want to deactivate a person who left without losing their ideas. | UC-12 |
| US-13 | As a member, I want my account protected against password guessing. | UC-14 |
| US-14 | As a member, I want to see only my ideas, plannings and cycles, so that my workspace is mine. | UC-15 |
| US-15 | As an admin, I want to see everyone's dashboard and ideas, so that I can follow all the work. | UC-16 |
| US-16 | As an admin, I want to link existing owners to accounts and hand out old cycles, so that people find their old work after the upgrade. | UC-18 |
| US-17 | As an admin, I want a security log, so that I can tell who signed in and who changed access. | SEC-10 |
| US-18 | As a member, I want my cycles to show only what I can see, and to leave someone else's cycle, so that cycles never leak or trap my work. | UC-19 |
| US-19 | As an admin, I want to anonymize a person who asks for their data to be erased, so that we comply without losing ideas. | UC-20 |
| US-20 | As an admin, I want to be the only one who changes owners and categories, so that everyone uses the same lists. | UC-21 |
| US-21 | As an operator, I want the API to refuse cross-site and unauthenticated requests, so that exposing the app is safe. | SEC-05, SEC-12 |

**US-01**
- Given no active admin, When anyone opens the app, Then the "No admin yet" screen shows the `create-admin` command and no data loads.
- Given I run `create-admin` with valid data, Then I can sign in on the web, and `auth_event` has `admin_created` with actor `cli`.

**US-02**
- Given I'm an admin, When I invite "ana@example.com" as Member, Then the list shows her as "Invited" and I see a copyable link once; after 3 days she shows "Invitation expired" and the action is "Create new invitation link".
- Given "carla@example.com" is a deactivated account, When I invite it, Then I see "This email belongs to a deactivated account. Reactivate it instead."
- Given I'm a member, When I call the invite endpoint, Then I get 403 and nothing is created.

**US-03**
- Given a valid invitation, When I set a valid password, Then I'm signed in on the Dashboard and the URL no longer contains the token.
- Given I'm signed in as Bruno in this browser, When I accept Ana's invitation, Then Bruno's session ends first and I end up signed in as Ana.
- Given a used or expired invitation, Then I see "This invitation link is no longer valid. Ask an admin for a new one."

**US-04**
- Given a wrong password or an unknown email, When I sign in, Then I see the same "Incorrect email or password." in both cases.
- Given correct credentials typed as " Ana@Example.com ", Then it works.
- Given I opened `/ideas/7` signed out, When I sign in, Then I return to `/ideas/7`; Given `next=https://evil.example`, Then I go to the Dashboard.

**US-05** (verificado no servidor, não no navegador)
- Given "Keep me signed in" was checked, When a request comes 6 days after the last one, Then it is accepted; When it comes 8 days after, or 31 days after sign-in, Then it gets 401.
- Given it was unchecked, When a request comes 13 hours after the last one, or 25 hours after sign-in, Then it gets 401.

**US-06**
- Given I signed out, When the old cookie is sent again, Then the request gets 401.
- Given I'm signed in on two devices, When I use "Sign out of all devices" on one, Then the next request on the other gets 401.

**US-07**
- Given unsaved text in the planning form, When my session expires and I save, Then a sign-in modal appears and, after signing in as the same user, my text is still there.
- Given the modal, When I sign in as a different user, Then the app reloads on the Dashboard.

**US-08**
- Given phase 1 (no SMTP), When I open "Forgot password?", Then I see "Password resets are handled by your admin. Ask them for a reset link."
- Given a reset link created 25 hours ago by an admin, Then it is rejected; Given a valid one, When I check it with `token/check` twice, Then it still works.
- Given the same valid token is submitted twice at the same time, Then exactly one succeeds and the other gets the invalid-link message.
- Given a successful reset, Then all my old sessions get 401 and I'm signed in with a new one.

**US-09**
- Given a wrong current password, Then I see "Current password is incorrect." and the attempt counts toward the lockout.
- Given a successful change, Then my other devices get 401, this one doesn't, and a reset link created before the change no longer works.

**US-10**
- Given I change my name, When I open any of my ideas, Then the owner shows the new name.
- Given I change my email without the current password, Then the change is refused; Given an email already in use, Then I see "This email is already in use."
- Given an admin changed my email, When I next sign in, Then I see "Your email was changed by an admin on {date}." once.

**US-11**
- Given I'm the only active admin, When I try to make myself Member or deactivate myself, Then nothing changes and the message explains why.
- Given admins A and B are the only admins, When A demotes B and B demotes A at the same moment, Then one change succeeds and the other gets "There must be at least one active admin."
- Given I make Bruno an admin, When Bruno makes his next request, Then he sees everyone's ideas without signing in again.

**US-12**
- Given Carla is deactivated, When she signs in with the right password, Then she sees "Incorrect email or password."; her sessions and any pending reset link already stopped working.
- Given Carla is deactivated, When an admin opens Ideas with "Everyone", Then Carla's ideas are listed and editable with owner "Carla (deactivated)", and a new idea can't be given to her.
- Given Carla has ideas, When the admin clicks "Delete", Then it is refused with the explanation.

**US-13**
- Given 5 wrong passwords for an email in 15 minutes, When the right password is used, Then it is refused until 15 minutes pass, an admin clicks "Unlock", or the operator runs `cli unlock`.
- Given an email that has no account, When 5 wrong attempts happen, Then the same lockout message appears.
- Given 100 failed attempts from one IP in 15 minutes, Then the next public auth request from that IP gets 429.

**US-14**
- Given I'm a member, When I list ideas, plannings or cycles (also via `/ideas/list` and `/planning/plannings`), Then only my items come back from the API.
- Given idea 42 is someone else's, When I call `GET /ideas/42`, Then I get 404; When I open `/ideas/42`, Then I see "Idea not found".
- Given I own an idea I didn't create, When I change its owner to Bruno, Then I'm warned before saving; Given I created it, Then Bruno and I both keep seeing it.
- Given old ideas without account exist, When I open Ideas, Then I see the notice explaining that admins still hold them.

**US-15**
- Given I'm an admin, When I pick "Only mine" on the Dashboard, Then every card and the calendar count only my items; with "Everyone", all items.

**US-16**
- Given the upgrade on a database with owners "Ana" and "Bruno", When I'm created linked to "Ana", Then the Owners tab shows Ana "Linked to …" and Bruno "No account" with "Invite as user".
- Given Bruno accepts, Then he sees every idea whose owner is Bruno, with plannings and checklists.
- Given an old cycle with 3 of Bruno's plannings and 1 of Ana's, When I run "Assign old cycles", Then the cycle belongs to Bruno and he sees "1 planning you can't see"; a cycle with a tie stays "Unassigned".

**US-17**
- Given an admin created a reset link for Ana, When I open "Security log", Then I see who, for whom and when, and no token, hash or password anywhere.
- Given a log entry, Then there is no edit or delete action and the page says "Security log entries can't be edited or deleted."

**US-18**
- Given my cycle contains a planning I can't see, When I open the cycle (`GET /cycle/{id}`), Then the response has no name, detail or checklist of it, progress counts only my plannings, and the screen shows "1 planning you can't see".
- Given I change my cycle's dates and that hidden planning conflicts, Then the 409 lists it as "1 planning you can't see", without its name.
- Given an admin tries to bind Ana's planning into Bruno's cycle and Bruno can't see it, Then the API answers 409 "This planning isn't visible to the cycle owner."
- Given my planning is in Ana's cycle, When I open Cycle, Then I see it under "Cycles with your plannings", read-only, and "Remove my planning from this cycle" removes only mine.
- Given Ana's cycle blocks my planning's new due date, Then the 409 names Ana's cycle and offers "Remove my planning from this cycle".

**US-19**
- Given Carla asked for erasure, When an admin anonymizes her, Then she can't sign in, her owner reads "Former user #{id}", her ideas still exist for admins, and her log entries have no IP, user agent or email.

**US-20**
- Given I'm a member, Then I don't see the Owners tab, the Categories tab is read-only with the lock sentence, and `POST /category` or `PUT /owner/{id}` gets 403.
- Given an owner linked to an account, When the admin deletes it, Then the API refuses with "…Delete that account first, or rename the owner instead."

**US-21**
- Given `APP_ORIGIN=https://ideas.example.test`, When a POST comes with `Origin: https://evil.example`, or with neither Origin nor Referer, or without `X-Requested-With`, Then it gets 403; from `APP_ORIGIN` it works.
- Given production settings, When `/docs`, `/redoc` or `/openapi.json` is requested, Then it gets 404; any data route without a session gets 401.
- Given any `/auth/*` response, Then it has `Cache-Control: no-store`; Given `index.html` and `/assets/*`, Then they carry the CSP and the other headers of SEC-03.

---

## 5. Regras de visibilidade

**V** ver · **C** criar · **E** editar · **X** excluir · **D** desativar. Visitor não acessa nenhuma entidade.

| Entidade | Member | Admin |
|---|---|---|
| **Idea** | V/C/E/D nas **minhas**; escolhe qualquer owner ativo. Excluir não existe (trava atual). | V/C/E/D em todas. |
| **Planning / checklist** | V/C/E/X se a ideia é visível. | Todos. |
| **Cycle** | V/C/E/X nos **próprios**; vincula só plannings que vê. Ciclo alheio com planning meu: só leitura e "Remove my planning from this cycle" (UC-19). | Todos, inclusive "Unassigned"; muda "Cycle owner". |
| **Category** | V. **[trava]** escrita (UC-21). | V/C/E/X. |
| **Owner** | V nomes no campo de owner; aba oculta; edita só o próprio nome em "Profile". | V/C/E/X; liga a contas (UC-21). |
| **Dashboard / calendário** | Só com os dados dele (filtro no backend). | "Everyone / Only mine". |
| **Users / Security log** | Não. | Users V/C(convite)/E/D/X/anonimizar; log V, **[trava]** sem edição (US-17). |
| **Profile próprio** | V/E nome, e-mail, senha. | Igual. |
| **Appearance / Sound** | Por navegador. | Igual. |

Fora do alcance → **404**; rota proibida pelo papel → **403**.

---

## 6. Requisitos de segurança

| ID | Requisito |
|---|---|
| **SEC-01 Hash** | **Argon2id** (`argon2-cffi`, dependência nova): padrões t=3, m=64 MiB, p=4, salt por senha, formato PHC; re-hash no login quando os parâmetros mudarem. bcrypt descartado (trunca em 72 bytes, não é memory-hard). Servidor pequeno: mínimo OWASP m=19 MiB, t=2, p=1. **No máximo 2 hashes simultâneos por processo** (semáforo), contando o hash falso da SEC-09, para uma rajada de logins não esgotar a memória. |
| **SEC-02 Senha** | 12 a 128 caracteres (mínimo do OWASP ASVS 4 §2.1.1); qualquer caractere, normalizado em NFKC; sem regras de composição nem expiração periódica; recusa as ~10 mil senhas mais comuns (lista embarcada), o e-mail, o nome e "bankofideas". Mensagens: "Use at least 12 characters.", "Use at most 128 characters.", "This password is too common. Choose another one.", "Don't use your name or email in the password.", "Passwords don't match." "Show password" e colar permitidos. |
| **SEC-03 Transporte e cabeçalhos** | Fora de `localhost`, só HTTPS (TLS num proxy na frente do nginx, com HSTS lá). `SESSION_COOKIE_SECURE` (padrão `true`; `false` só no compose de dev). No nginx, cabeçalhos num arquivo incluído **em cada `location`** (o `add_header` do nível `server` não é herdado por blocos que têm o seu): `Content-Security-Policy: default-src 'self'; frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`. Respostas de `/auth/*`: `Cache-Control: no-store`. |
| **SEC-04 Sessão** | Cookie httpOnly com sessão **no banco**, não token no `localStorage`: frontend e API são a mesma origem, httpOnly protege o token de XSS e a sessão no banco é revogável na hora. Cookie `boi_session`: 256 bits aleatórios, `HttpOnly`, `SameSite=Lax`, `Secure`, `Path=/`; banco guarda o SHA-256. Comum: cookie de sessão, 12 h ocioso, **24 h absoluto**. "Keep me signed in": 7 dias ocioso, 30 dias absoluto. `last_seen_at` gravado no máximo a cada 5 min. Token novo a cada login. |
| **SEC-05 CSRF** | `SameSite=Lax` + checagem de `Origin` (ou `Referer`) em todo POST/PUT/PATCH/DELETE, inclusive login, contra a variável nova **`APP_ORIGIN`** (ex.: `https://ideas.example.test`; dev: `http://localhost:5173`) — não contra o `Host`, que o nginx e o Vite reescrevem. Sem nenhum dos dois → 403. Header obrigatório `X-Requested-With: BankOfIdeas` (posto pelo `api.js`). `APP_ORIGIN` também monta os links de convite e reset; a API nunca deriva esquema ou host da requisição. `CORS_ORIGINS` nunca `*`. |
| **SEC-06 Limites** | No PostgreSQL (2 processos). Fase 1: por e-mail (UC-14) e por IP (100/15 min nas rotas públicas de auth). Na 1.1, "Forgot password" ganha 3/h por e-mail. |
| **SEC-07 Tokens** | 256 bits (`secrets.token_urlsafe(32)`), banco guarda o SHA-256; um ativo por usuário e propósito. Consumo atômico: `UPDATE … SET used_at = now() WHERE token_hash = … AND used_at IS NULL AND expires_at > now() RETURNING …`; `token/check` nunca consome. Validade: convite 72 h, reset do admin 24 h, reset da CLI 1 h (1.1: reset por e-mail 30 min). Token no fragmento (`#token=`), lido e apagado da barra, enviado por POST. Revogam tokens pendentes: usar um reset, trocar senha, trocar e-mail, desativar ou anonimizar a conta. |
| **SEC-08 IP real** | O nginx da app envia **um único valor** em `X-Forwarded-For` (`$remote_addr`, sobrescrevendo, nunca acrescentando); com proxy TLS na frente, o nginx calcula `$remote_addr` com `set_real_ip_from <proxy>` + `real_ip_header X-Forwarded-For`. A API usa `FORWARDED_ALLOW_IPS="*"` (seguro porque em produção a API não publica porta) e nunca confia no primeiro valor de uma lista. No startup, se o IP visto for o do próprio proxy, a API grava um aviso no log ("client IP is the proxy; per-IP limits apply to everyone"). Pré-requisito da fase 1D. |
| **SEC-09 Não revelar existência** | Login, bloqueio, token inválido e (1.1) "Forgot password" têm mensagem e tempo iguais para conta existente, inexistente, desativada ou só convidada (hash falso para e-mail inexistente). Item de dados fora do alcance → 404. |
| **SEC-10 Log de segurança** | `auth_event` (`at`, `event`, `actor_user_id`, `target_user_id`, `ip`, `user_agent` truncado, `details` JSON). Eventos: `admin_created`, `login_success`, `login_failure`, `lockout`, `account_unlocked`, `logout`, `logout_all`, `password_changed`, `reset_link_created`, `password_reset_completed`, `invite_created`, `invite_accepted`, `user_updated`, `email_changed`, `user_role_changed`, `owner_linked`, `user_deactivated`, `user_reactivated`, `user_deleted`, `user_anonymized`, `cycles_assigned`. Nunca senha, token ou hash; e-mail de login falho só se a conta existir. Só admin vê (Settings → Users → "Security log"). Retenção 365 dias (`AUTH_LOG_RETENTION_DAYS`), apagada pela limpeza da seção 2. |
| **SEC-11 Respostas** | Nada devolve `password_hash`, tokens ou sessões de outros. Erros da API em inglês. |
| **SEC-12 Superfície** | Sessão exigida por dependência no nível do app; exceções explícitas: `GET /health`, `GET /auth/status`, `POST /auth/login`, `POST /auth/logout`, `POST /auth/token/check`, `POST /auth/accept-invite`, `POST /auth/reset-password`. `GET /` passa a exigir sessão. Em produção, `docs_url`, `redoc_url` e `openapi_url` desligados. |

**Rotas novas:** `GET /auth/status`, `POST /auth/login`, `/logout`, `/logout-all`, `GET|PUT /auth/me`, `POST /auth/me/password`, `POST /auth/token/check`, `/accept-invite`, `/reset-password`; admin: `GET|POST /users`, `PUT|DELETE /users/{id}`, `POST /users/{id}/deactivate|reactivate|anonymize|reset-link|invite-link|unlock`, `GET /auth-events`, `POST /cycle/assign-unowned`; member: `DELETE /cycle/{id}/unbind/{planning_id}` passa a aceitar o próprio planning em ciclo alheio. Listas: `?scope=all|mine` (só admin). 1.1: `POST /auth/forgot-password`.
**Telas novas:** `/login`, `/accept-invite`, `/forgot-password`, `/reset-password`, "No admin yet"; abas "Profile" e "Users" (com "Security log"); menu do usuário na Topbar e na barra do celular.

---

## 7. Decisões

### Decididas (aceitas em 2026-11-30)

| # | Decisão | Escolha | Onde |
|---|---|---|---|
| 1 (D-02) | Cadastro | Só por convite do admin; auto-cadastro configurável fica para depois. | UC-02 |
| 2 (R-31) | Primeiro admin | Só pela CLI `create-admin`; sem setup na web. | UC-01 |
| 3 (D-04) | Ciclos | De cada usuário, com a regra do UC-19. | UC-19 |
| 4 (D-01) | Member põe outro owner | Sim; a ideia fica visível para quem criou e para o owner. | UC-15 |
| 5 (D-03) | Categorias | Compartilhadas; escrita só do admin. | UC-21 |
| 6 (R-13) | Aba Owners | Só admin; member edita o próprio nome em "Profile". | UC-21 |
| 7 (D-05/D-06) | E-mail | Fase 1 sem e-mail (link do admin + CLI); SMTP opcional na 1.1. Sem fila de pedidos de reset. | UC-07, UC-13 |
| 8 (D-11) | Identificador de login | Só e-mail. | UC-04 |
| 9 (R-14) | Eliminação de dados | "Anonymize" do admin na fase 1. | UC-20 |
| 10 | Owners atuais → contas | Admin liga cada owner a uma conta (tela ou CLI). | UC-18 |
| — (D-07, D-08) | Transferir dados; coluna `idea.created_by` | Ambos na 1.1 (`PLANO_AUTH.md` §4). | seção 8 |

### Em aberto (não bloqueiam a fase 1; valem os padrões até o dono decidir)

| # | Pergunta | Opções | Padrão adotado |
|---|---|---|---|
| D-09 | Registrar edições de admin em dados de outras pessoas? | (a) não; (b) sim, no `auth_event`. | (a); rever junto com o histórico de ideias da Etapa 3. |
| D-10 | Tempos de sessão. | Os da SEC-04, ou mais curtos para computadores compartilhados. | SEC-04, ajustáveis por `SESSION_IDLE_HOURS`, `SESSION_ABSOLUTE_HOURS`, `SESSION_PERSISTENT_DAYS`. |
| D-12 | Aceitar que um admin, com "Create reset link", consiga entrar como qualquer pessoa? | (a) aceitar, com aviso ao titular no próximo login; (b) exigir que o titular confirme por outro canal (só possível com e-mail, 1.1). | (a): app interno, admin já vê e edita tudo; o aviso e o log tornam o uso visível. |

---

## 8. Fora de escopo agora

- **Grupos/times (futuro).** Caminho aberto por: visibilidade concentrada em `visible_*(user)` (grupos viram mais um `OR`); papel como enum (`team_lead` depois); ciclo com dono, que pode virar dono **ou** time. Desenho previsto: `team`, `team_member(team_id, user_id, role)`, `idea.team_id` e `cycle.team_id` nulos. Ciclos compartilhados voltam aqui.
- **1.1:** SMTP (autoatendimento do "Forgot password?", convite por e-mail), transferir dados de uma pessoa para outra antes de excluir, remover `idea.created_by`.
- **Futuro:** SSO (`password_hash` nulo já permite contas sem senha local), 2FA, "entrar como" formal, compartilhar uma ideia com uma pessoa específica, exportar os próprios dados, excluir a própria conta pelo member, confirmar troca de e-mail por e-mail, preferências de aparência por usuário, não bloquear login vindo de navegador com sessão recente, tour de boas-vindas (`docs/onboarding/`).

---

## 9. Impacto de implementação

- `backend/requirements.txt`: `argon2-cffi`.
- Variáveis novas: `APP_ORIGIN`, `SESSION_COOKIE_SECURE`, `FORWARDED_ALLOW_IPS`, `AUTH_SECRET_KEY` (chave do HMAC do `login_attempt`; a API não sobe em produção sem ela), opcionais `SESSION_*` e `AUTH_LOG_RETENTION_DAYS`. Entram no `.env` de exemplo, no README e no aviso do `docker-compose.prod.yml`.
- Os 79 testes do backend ganham fixtures de cliente admin e member; testes novos cobrem os critérios da seção 4.
- `database/schema.sql` continua sendo a base (`0001_baseline`); tudo novo entra por Alembic.
- Dev: nenhuma senha em `database/seeds.sql`. As contas de teste são criadas por um script de bootstrap que chama `cli create-admin` (e-mails `@example.test`). Se um dia ficar no seed, cabeçalho "DEV ONLY — never load in a real instance".

---

## 10. Rastreabilidade da revisão

| Achado | Gravidade | Resolução |
|---|---|---|
| R-01 | alta | Setup web removido; primeiro admin só pela CLI (UC-01, decisão 2). |
| R-02 | alta | Invariante + filtro obrigatório + "planning you can't see" no ciclo, no progresso e no 409; remoção dos invisíveis; exclusão confirmada (UC-19, US-18). |
| R-03 | média | FK `idea.created_by` com `ON DELETE SET NULL` (seção 2, UC-18); condição de exclusão de owner só por `owner_id` (UC-21). |
| R-04 | média | `APP_ORIGIN` na checagem de origem e nos links (SEC-05, seção 9); critério em US-21. |
| R-05 | baixa | `X-Forwarded-For` de valor único, `real_ip` com proxy TLS, `FORWARDED_ALLOW_IPS="*"`, esquema/host vindos de `APP_ORIGIN` (SEC-08, SEC-05). |
| R-06 | baixa | Inventário de rotas (seção 0); auth no nível do app com exceções, docs desligados, filtro no service (SEC-12, UC-15); critério em US-14 e US-21. |
| R-07 | baixa | Mantido o `NotFoundMessage` existente; rota `/cycle/:cycleId` corrigida (seção 0, UC-15, US-14). |
| R-08 | baixa | Sem senha no seed; bootstrap pela CLI; cabeçalho "DEV ONLY" se necessário (seção 9). |
| R-09 | alta | Ciclos antigos ficam "Unassigned" e "Assign old cycles" aplica a regra da maioria depois dos vínculos; "Cycle owner" na lista; aviso de só leitura (UC-18, UC-19, US-16). |
| R-10 | média | "Remove my planning from this cycle" e 409 que oferece a ação (UC-19, US-18). |
| R-11 | média | `SELECT … FOR UPDATE`; auto-desativação/exclusão/anonimização bloqueadas (UC-11, US-11). |
| R-12 | média | `cli unlock` (UC-14, UC-17, US-13). Não bloquear navegador com sessão recente: futuro (seção 8), a CLI já cobre o admin único. |
| R-13 | média | Aba Owners só admin, frase de trava no campo de owner, owners antigos passam ao admin (UC-21, UC-15, US-20; decisão 6). |
| R-14 | média | "Anonymize" (UC-20, US-19; decisão 9); exportar dados como futuro (seção 8). |
| R-15 | média | Aviso fixo para member enquanto houver ideias antigas sem conta (UC-15, US-14). |
| R-16 | baixa | "Invitation expired", "Create new invitation link", convite para conta desativada, sessão anterior encerrada ao aceitar (UC-02, UC-03, US-02, US-03). |
| R-17 | baixa | Troca de e-mail revoga tokens, `email_changed` mascarado e aviso de conta no próximo login (UC-10, UC-11, UC-04, SEC-07, US-10). |
| R-18 | baixa | Sem tela de setup, a lista de owners não é exposta; a CLI lista só owners sem conta (UC-01). |
| R-19 | média | Critérios novos: CSRF e superfície (US-21), cookie após "Sign out" (US-06), 429 por IP (US-13), token em paralelo e `check` sem consumo (US-08), desativação revoga tokens (US-12), e-mail duplicado (US-10), corrida do último admin (US-11), ciclos (US-18). Critério de setup code removido junto com o fluxo. |
| R-20 | baixa | Critérios de sessão verificados no servidor; 24 h absoluto para a sessão comum (US-05, SEC-04). |
| R-21 | baixa | Convite e reset iniciam sessão, com justificativa única (UC-03, UC-08). |
| R-22 | baixa | Outra conta no modal recarrega o app; e-mail vindo do último `/auth/me` em memória (UC-06, US-07). |
| R-23 | baixa | Mínimo 12 com base no OWASP ASVS (não no NIST); mensagem do máximo (SEC-02). |
| R-24 | média | Cabeçalhos incluídos em cada `location`, CSP, `no-store`, HSTS no proxy TLS (SEC-03, US-21). |
| R-25 | média | Limite por IP alto (100), aviso no log quando o IP visto é o do proxy, IP real como pré-requisito da 1D (UC-14, SEC-08). |
| R-26 | baixa | Consumo atômico, `check` sem consumo, troca de senha revoga resets, fragmento apagado (SEC-07, UC-03, UC-08, UC-09, US-08, US-09). |
| R-27 | baixa | Risco declarado (D-12) e aviso ao titular no próximo login (UC-13, UC-04). |
| R-28 | baixa | Semáforo de 2 hashes por processo (SEC-01); `argon2-cffi` no impacto (seção 9). |
| R-29 | baixa | Índice em `lower(email)`, `CHECK`s, índice parcial de token ativo, HMAC com `AUTH_SECRET_KEY`, limpeza sem agendador (seção 2); bloqueio no servidor de owner desativado em ideia nova (UC-12). |
| R-30 | baixa | Sem promessa de "transfer"; termo único "deactivated"; trava de owner com o que fazer; bloqueio com "Try again later" (UC-12, UC-21, UC-14). |
| R-31 | baixa | Adotado: CLI única (decisão 2, UC-01). |
| R-32 | baixa | Seletor só "Everyone / Only mine" (UC-16); limites reduzidos a e-mail + IP na fase 1 (SEC-06); visão de ciclo alheio mínima com remoção (UC-19). Modal de sessão mantido: o guard existente não evita perda no redirecionamento (UC-06). |
