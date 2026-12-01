# Plano inicial — contas, login e perfis

> Status: **decisões aceitas (2026-11-30). Fase 0 concluída. Fase 1A implementada, testada e commitada (backend, `944091c`, na branch `arch/v3`, sem push) — detalhes em §4. Próximo: fases 1B + 1C juntas — roteiro em `PROXIMO_PASSO_1B_1C.md`.**
> Autor: sessão do Claude Desktop, 2026-11-30.
> Base: `CASOS_DE_USO.md` (18 casos de uso, 17 histórias, escrito por um agente) e `REVISAO_CASOS_DE_USO.md` (32 achados, revisor independente).
> Interface e mensagens sempre em **inglês**, como o resto da plataforma.
> Regras do repositório: `docs/redesign/HANDOFF.md` seção 1 (identidade de git, sem commit/push sem pedido).

---

## 1. Objetivo

Hoje qualquer pessoa que abre o app vê e altera tudo, e "owner" é só um nome. O objetivo é:
- cada pessoa entra com **e-mail e senha** e trabalha nas **próprias** ideias, plannings e ciclos;
- um ou mais **admins** (o "usuário master") veem e gerenciam tudo e todos, sem restrição;
- senhas guardadas só como **hash Argon2id**; recuperação de senha mesmo **sem servidor de e-mail**;
- deixar o caminho aberto para **visualização em grupo** depois, sem construir isso agora.

---

## 2. Decisões — ✅ todas aceitas pelo usuário (2026-11-30)

A coluna "Recomendação" é agora a decisão. Detalhes em `CASOS_DE_USO.md` §7.

| # | Pergunta | Recomendação |
|---|---|---|
| 1 (D-02) | Como alguém ganha conta? | **Só por convite do admin** (link). Auto-cadastro fica para depois, configurável. |
| 2 (R-31) | Como nasce o primeiro admin? | **Pela linha de comando no servidor** (`create-admin`). Elimina o "setup code" na web, que não funciona com 2 processos em produção (achado alto R-01). |
| 3 (D-04) | Ciclos: de cada usuário ou compartilhados? | **De cada usuário.** Compartilhar volta com grupos. |
| 4 (D-01) | Um member pode pôr **outra pessoa** como owner da ideia? | **Sim**, e a ideia fica visível para quem criou e para o owner. |
| 5 (D-03) | Categorias | **Compartilhadas por todos; só admin cria, edita e remove.** (Hoje qualquer um cria.) |
| 6 (R-13) | Aba Owners para member | **Some para member**; ele só edita o próprio nome em "Profile". Owners sem conta são criados pelo admin. |
| 7 (D-05) | E-mail | **Fase 1 sem e-mail** (link gerado pelo admin + linha de comando). SMTP opcional na fase 1.1, quando "Forgot password?" vira autoatendimento. |
| 8 (D-11) | Login por e-mail ou também por nome de usuário? | **Só e-mail.** |
| 9 (R-14) | Pedido de apagar os dados de alguém (LGPD) | **"Anonymize" para o admin na fase 1**: remove conta, sessões e e-mail, troca o nome por "Former user #id" e mantém as ideias. |
| 10 | Owners de hoje → contas | Na migração, o admin **liga cada owner existente a uma conta** (pela tela Users ou pela linha de comando). Owners sem conta continuam existindo; as ideias deles ficam visíveis só para admins até serem atribuídas. |

---

## 3. Correções obrigatórias vindas da revisão (já incorporadas ao plano)

| Achado | Problema | Como o plano resolve |
|---|---|---|
| **R-01** (alta) | "Setup code" em memória não funciona com 2 processos nem com hot reload. | Decisão 2: primeiro admin só pela linha de comando. |
| **R-02** (alta) | Um ciclo meu pode conter planning que eu não vejo; hoje a resposta do ciclo traz o planning inteiro, o progresso conta tudo e o erro 409 de datas cita ideias alheias. | Regra fixa: **ciclo só aceita plannings visíveis ao dono do ciclo**. Quando deixar de valer (troca de owner, ação do admin), o ciclo é **sempre filtrado** por `visible_plannings(user)` e os demais aparecem só como "1 planning you can't see", sem nome. Caso de uso e teste próprios. |
| **R-09** (alta) | Migração entregaria todos os ciclos antigos ao primeiro admin, travando os members. | Na migração ainda não há contas, então os ciclos antigos ficam **"Unassigned"** (só admins veem). Depois de ligar owners a contas, o admin usa **"Assign old cycles"**: cada ciclo vai para o dono da **maioria** dos plannings vinculados (empate ou sem conta → admin). "Cycle owner" na lista permite reatribuir em lote. |
| **R-10** | Member preso num ciclo alheio. | Ação "Remove my planning from this cycle", com confirmação; o 409 cita o ciclo e oferece essa ação. |
| **R-04** | Checagem de origem (proteção CSRF) daria 403 atrás de HTTPS. | Variável nova `APP_ORIGIN`, usada na checagem e para montar links. |
| **R-03** | `idea.created_by` impede excluir owners antigos. | Na migração, FK com `ON DELETE SET NULL`. |
| **R-11 / R-12** | Último admin; travar o admin com tentativas falhas. | Checagem na mesma transação (`SELECT … FOR UPDATE`); comando `unlock` na linha de comando. |
| **R-15** | Member encontra listas vazias sem explicação. | Aviso de estado vazio: "You see ideas you created or own. Ideas from before accounts existed are visible to admins until they're assigned to you." |
| **R-19** | Segurança sem critério testável. | Cada fase abaixo lista os testes que a encerram. |

Os outros 22 achados (média/baixa) são ajustes de texto e detalhe.

**Fase 0 concluída (2026-11-30):** `CASOS_DE_USO.md` reescrito com as decisões e os 32 achados (21 casos de uso, 21 histórias; tabela de rastreabilidade na seção 10). 31 achados resolvidos; R-12 em parte (o comando `unlock` entrou; "não travar navegador com sessão recente" ficou para o futuro). Restam 3 decisões abertas que **não bloqueiam a fase 1**, com padrão já recomendado:
- **D-09:** registrar no log as edições do admin em dados alheios → padrão: não, até existir histórico de ideias (Etapa 3).
- **D-10:** tempos de sessão → padrão: 12 h ocioso; "Keep me signed in" 7 dias ocioso / 30 dias no máximo; ajustáveis por variável.
- **D-12:** um admin, com "Create reset link", consegue entrar como qualquer pessoa → padrão: aceitar, com aviso ao titular no próximo login e registro no log.

---

## 4. Fases

Cada fase termina com build, testes (frontend e backend), auditoria de responsividade e o `coherence-auditor` (dados continuam visíveis, editáveis e removíveis, ou com trava explicada). Commit só quando você pedir.

### Fase 0 — Decisões e documento final (sem código)
- Você responde à seção 2.
- Atualizo `CASOS_DE_USO.md` com as decisões e os 32 achados; marco o que é fase 1, 1.1 e futuro.

### Fase 1A — Fundação no backend (sem ligar a exigência de login)
- Migração Alembic `0004_auth`:
  - tabelas `app_user`, `user_session`, `auth_token`, `login_attempt`, `auth_event`;
  - colunas novas `idea.created_by_user_id` e `cycle.owner_user_id`;
  - FK de `idea.created_by` com `ON DELETE SET NULL`.
- Hash Argon2id (`argon2-cffi`, dependência nova), política de senha, sessão em cookie httpOnly guardada no banco, limites de tentativa no PostgreSQL.
- Rotas `/auth/*` (login, logout, me, trocar senha, aceitar convite, redefinir senha) e `/users/*` (admin).
- Linha de comando: `create-admin`, `reset-link`, `unlock`, `link-owner`.
- **Nesta fase as rotas atuais continuam abertas**, para não quebrar o app enquanto o resto não existe.
- Pronto quando: testes de hash, sessão (logout invalida no servidor, troca de senha encerra as outras sessões), token de uso único, limite de tentativas e mensagens que não revelam se o e-mail existe.

**✅ Fase 1A feita em 2026-11-30 (commit `944091c` na branch `arch/v3`, sem push).**

Arquivos novos:
- `backend/app/`: `auth_config.py`, `auth_deps.py`, `cli.py`;
- `models/user.py`, `schemas/auth.py`;
- `services/security.py`, `services/auth_service.py`, `services/user_service.py`;
- `routes/auth.py`, `routes/users.py`;
- `migrations/versions/0004_auth.py`.

Arquivos existentes alterados:
- `main.py`: registra as rotas e um cabeçalho `no-store`;
- `models/idea.py`, `models/cycle.py`, `models/__init__.py`;
- `requirements.txt`: `argon2-cffi==23.1.0`; a imagem da API foi reconstruída;
- `tests/conftest.py`: variáveis de teste e fixtures de login.

Verificação:
- Testes: `test_auth.py`, `test_auth_review.py`, `test_auth_concurrency.py`. Backend com **139 testes passando** (79 antigos + 60 novos), incluindo testes de concorrência real: logins em paralelo contra o bloqueio, o mesmo token enviado 2 vezes ao mesmo tempo, dois admins rebaixando um ao outro e duplo clique.
- Migração `0004_auth` aplicada no banco local, depois de um backup em `C:\Users\jlabre\Backups\Bank_of_ideas-banco-local-antes-0004_auth-2026-11-30.sql`. Ela não altera nenhum dado; contagens conferidas com o backup. `downgrade` e `upgrade` testados; `alembic check` sem diferenças.

Revisão de segurança independente: 7 achados, todos corrigidos e com teste.
- Logins em paralelo furavam o bloqueio → advisory lock por e-mail.
- Troca de e-mail permitia adivinhar a senha atual sem limite → passa pelo mesmo caminho da troca de senha.
- A trava do último admin contava admins só convidados.
- Conta bloqueada respondia 401 na troca de senha → agora 429.
- `link-owner` ignorava as ideias do owner.
- O admin mudava o próprio e-mail sem senha → agora só em "Profile".
- Duplo clique em "Create reset link" dava erro 500.

Desvios do documento de casos de uso:
- **Coluna extra `app_user.notices_seen_at`:** o reset por link também inicia sessão e não pode "consumir" o aviso "Your password was reset by an admin".
- **Lista de senhas comuns reduzida:** cerca de 60 senhas com 12 ou mais caracteres, mais checagem de sequências e repetições. A lista completa (~10 mil) entra na 1D, sem mudar o código.
- **Checagem anti-CSRF só nas rotas novas** (`/auth`, `/users`, `/auth-events`). No app inteiro, na 1B, junto com o `api.js` da 1C.
- **Ficaram para a 1B**, porque mexem em serviços existentes:
  - recusar owner desativado em ideia nova (UC-12);
  - a mensagem "This owner is linked to {email}'s account" ao excluir owner (UC-21).
- **Limite por IP:** pode passar um pouco de 100 com requisições simultâneas (só o limite por e-mail é serializado). Aceito, porque é um limite grosso.
- **Sem `AUTH_SECRET_KEY` fora de produção:** a API usa uma chave fixa de desenvolvimento e avisa no log. Com `APP_ENV=production`, ela não sobe sem a chave.

### Fase 1B — Visibilidade no backend (aqui o login passa a ser exigido)
- Funções únicas `visible_ideas(user)`, `visible_plannings(user)`, `visible_cycles(user)`; todas as rotas passam a usá-las. Item alheio → 404; rota de admin → 403.
- Ciclos por usuário com a regra do R-02; "Remove my planning from this cycle" (R-10).
- Categorias e Owners: escrita só para admin (decisões 5 e 6).
- Admin: listas aceitam `?scope=all|mine`.
- Os 79 testes atuais ganham login (cliente admin e cliente member) + testes novos de visibilidade.
- Pronto quando: member nunca recebe dado alheio em nenhuma rota, inclusive dentro de ciclos e no erro 409.

### Fase 1C — Frontend
- Telas novas: `/login`, `/accept-invite`, `/reset-password`, `/forgot-password` (fase 1: só orienta a falar com o admin).
- Guarda de rotas (sem sessão → login, voltando para onde estava) e tratamento de sessão expirada.
- Topbar: menu do usuário (nome, "Profile", "Sign out"). No celular, dentro da barra atual.
- Settings: abas novas "Profile" e "Users" (admin; inclui "Security log"); aba "Owners" e escrita de categorias só para admin, com as frases de trava.
- Dashboard: admin escolhe "Everyone / Only mine".
- Tudo com os componentes de `components/ui/` e o visual atual (sem mudança de estilo).

### Fase 1D — Produção e migração dos dados
- Variáveis novas: `APP_ORIGIN`, `SESSION_COOKIE_SECURE`, `FORWARDED_ALLOW_IPS`, `AUTH_SECRET_KEY` (chave para não guardar e-mails legíveis no controle de tentativas; achado R-29).
- nginx: cabeçalhos de segurança aplicados em todos os blocos (achado R-24).
- HTTPS obrigatório fora do localhost (proxy na frente do nginx).
- `seeds.sql` com contas de teste documentadas; README e aviso do compose atualizados.
- Roteiro de migração: criar o admin → ligar owners a contas → convidar as pessoas → conferir ciclos atribuídos.

### Fase 1.1 — Depois
SMTP opcional ("Forgot password?" por e-mail e convite por e-mail), transferir dados de uma pessoa para outra antes de excluir, remover a coluna antiga `idea.created_by`.

### Futuro
Grupos/times (o desenho atual já deixa o caminho aberto), SSO, autenticação em dois fatores, e o **tour de boas-vindas e ajuda** (`docs/onboarding/TOUR_PLANEJAMENTO.md`), que depende do login para saber se é o primeiro acesso de cada pessoa.

---

## 5. Partes do código atual que serão tocadas (aviso antes de mexer)

| Área | O que muda | Fase |
|---|---|---|
| `backend/app/main.py` | registra rotas de auth/users; dependência de usuário logado em todas as rotas | 1A/1B |
| `backend/app/models/*` | modelos novos; `Idea` e `Cycle` ganham colunas | 1A |
| `backend/app/routes/*` e `services/*` (ideas, planning, checklist, cycle, category, owner) | passam a filtrar pelo usuário; escrita de categoria/owner só admin | 1B |
| `backend/tests/*` (79 testes) | fixtures com login | 1B |
| `backend/requirements.txt` | `argon2-cffi` | 1A |
| `frontend/src/services/api.js` | cookie, cabeçalho anti-CSRF, tratamento de 401 | 1C |
| `frontend/src/router/routes.jsx`, `Topbar.jsx`, `MobileTabBar.jsx` | rotas públicas, guarda, menu do usuário | 1C |
| `frontend/src/pages/Settings.jsx`, `Settings/OwnersPanel.jsx`, `CategoriesPanel.jsx` | abas novas e travas para member | 1C |
| `Dashboard.jsx` / `utils/dashboardMetrics.js` | só o seletor do admin (os números já saem certos com o filtro no backend) | 1C |
| `docker-compose*.yml`, `frontend/nginx.conf`, `backend/Dockerfile`, `README.md`, `database/seeds.sql` | variáveis, cabeçalhos, IP real, contas de teste | 1D |

Nada fora desta lista deve mudar. Se aparecer necessidade, aviso antes.

---

## 6. Riscos e cuidados

- **Ligar a exigência de login quebra o uso atual** até a fase 1C estar pronta. Por isso 1A não exige login, e 1B e 1C entram juntas no mesmo merge.
- **Dados antigos:** ninguém perde nada; o pior caso é uma ideia ficar visível só para admins até ser atribuída, com aviso na tela.
- **Produção sem HTTPS:** login funcionaria, mas o cookie e a senha trafegariam abertos. A fase 1D exige HTTPS fora do localhost.
- **Admin único travado ou esquecido:** a linha de comando (`reset-link`, `unlock`) sempre recupera o acesso.
