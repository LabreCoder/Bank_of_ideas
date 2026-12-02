# Tour de boas-vindas, dicas e ajuda — especificação

> Status: **especificação para revisão do dono do produto; nada implementado.** Escrita em 2026-12-01 (sessão do Claude Desktop) na branch `arch/v3-tour`.
> Base: o pedido em `TOUR_PLANEJAMENTO.md`; o código lido na pasta `Bank_of_ideas` (branch `arch/v3`, com as fases 1B/1C do login **ainda não commitadas**); `docs/auth/CASOS_DE_USO.md`; `docs/auth/PROXIMO_PASSO_1B_1C.md` §8.
> Regras: `docs/redesign/HANDOFF.md` §1 (não repetidas aqui). Interface em inglês; textos de tela entre aspas.

---

## 0. O que o código atual muda no plano

1. **"Primeiro acesso" não pode vir de `last_login_at`.** O login e o aceite de convite já preenchem esse campo (`services/auth_service.py`, perto das linhas 455 e 522). Por isso o tour precisa de estado próprio (§4).
2. **Member não cria categoria** (UC-21; `CategoriesPanel.jsx` fica só leitura para ele). "Configurar categorias (com a cor)" vira passo só do admin. O member ganha "dar uma categoria a uma ideia", e esse passo some se não houver nenhuma categoria.
3. **Aparência fica no navegador.** Ela é guardada no `localStorage` (`context/ThemeContext.jsx`), e o claro/escuro está no topo (`ThemeModeSwitch`), não na aba "Appearance". O backend não consegue conferir esse passo, então ele conclui por um evento no navegador.
4. **Ideias não podem ser excluídas**, só desativadas com "Deactivate". O tour não deve induzir a criar uma ideia de teste: o texto pede uma ideia real, e o tour nunca cria nada sozinho.
5. **Os estados vazios atuais não ensinam.** Ideas mostra "No ideas found with the current filters." mesmo sem nenhuma ideia; Planning mostra "No planning found with the current filters.".
6. **Depois de salvar, o app não abre o item criado.** Criar ideia ou planning chama `goBack()` (volta para a tela anterior), e criar ciclo mantém a lista aberta (`pages/Cycles.jsx`). O tour não pode contar que o usuário cai no detalhe, por isso usa "pontes" (§3.1).
7. **A gaveta e os modais prendem o foco.** Estão nessa situação a gaveta da ideia (`IdeaDetailPanel`, z-40), o `DetailModal` (z-50), o `ConfirmDialog` (z-60) e o `SessionExpiredModal` (z-70). Um balão solto no `body` ficaria por baixo ou fora da navegação por Tab. Por isso o balão é desenhado dentro do diálogo que contém o alvo (§5).
8. **`CycleRow` é um `<Link>` inteiro**, e um botão (?) dentro de um link é HTML inválido. As ajudas de "Overdue" e "planning(s) you can't see" ficam na tela do ciclo (`CycleDetailPage`).
9. **O menu do usuário (`UserMenu`) fica no topo em todos os tamanhos**; a barra de baixo do celular só tem os 5 módulos. Por isso ele é o lugar para reabrir o tour, sem pôr mais um ícone no topo, que em 320px já corta o nome do app ("Bank of Ide…").
10. **"Overdue" é calculado no backend** (`cycle_service.py`: a data final passou e o ciclo não está "Finished", isto é, nem todos os plannings estão concluídos ou cancelados). O texto de ajuda segue o código.
11. **A CSP de produção ainda não está ativa.** A regra `default-src 'self'` só entra no `nginx.conf` na fase 1D, mas o desenho deste documento já a respeita.

---

## 1. Objetivos e não-objetivos

**Objetivos**
- Receber a pessoa no primeiro acesso e mostrar o caminho ideia → planning (checklist) → ciclo → Dashboard, usando o trabalho dela.
- Ensinar fazendo: cada passo pede a ação real e avança quando ela acontece.
- Deixar ajuda curta nos pontos que confundem: escala de maturidade, régua do ciclo, "Overdue", plannings que a pessoa não vê, "Show: Everyone / Only mine".
- Guardar o progresso na conta, no backend, para que seja o mesmo em qualquer navegador.
- Respeitar a situação de cada pessoa: papel (member ou admin), dados que já existem e permissões.

**Não-objetivos**
- Dados de exemplo ou "modo demonstração" (o tour nunca cria nada).
- Vídeos, animações, confete, brilho ou efeito de pulsar.
- Tradução (a interface continua em inglês).
- Central de ajuda completa, busca ou chat.
- Métricas de uso do tour.
- Mudar o visual das telas existentes além dos estados vazios e do (?); tudo usa `components/ui/` e os tokens atuais.
- Guiar o admin na migração para contas (ligar owners a contas, "Assign old cycles"); isso fica no roteiro da fase 1D.

---

## 2. Momentos de ajuda

| # | Momento | Quando aparece | Quando some | Como reabrir |
|---|---|---|---|---|
| M1 | Boas-vindas | Na 1ª página do app depois de entrar, se `status = new`. Espera fechar qualquer diálogo modal que esteja aberto, como o de sessão expirada | Com "Take the tour", "Skip for now" ou Esc (que vale como "Skip for now") | Não reaparece. "Restart tour", no menu do usuário, começa o tour direto |
| M2 | Tour guiado (balões) | Com `status = running`, quando a tela é a do passo atual e o alvo está visível | Quando o passo é concluído (vai para o próximo); com "Pause tour", ✕ ou Esc (vira `paused`); ao terminar todos os passos | "Resume tour" (na lista), "Show me" (em cada item) ou "Restart tour" (no menu do usuário) |
| M3 | Lista "Getting started" | No topo do Dashboard, enquanto `status ≠ completed` e a lista não foi escondida | Quando tudo está feito, mostra "You're all set" até "Dismiss". Também some com "Hide this list" | Menu do usuário → "Getting started" (mostra de novo e leva ao Dashboard) |
| M4 | Estados vazios que ensinam | Sempre que a tela está vazia, com ou sem tour | Quando passa a haver dados | Não precisa |
| M5 | Ajuda (?) | Sempre, nos 5 pontos da §2.5 | Com Esc, novo clique no (?) ou clique fora | Clicar no (?) de novo |

### 2.1 M1 — Boas-vindas
- **Formato:** diálogo modal feito com o `ConfirmDialog` existente (`tone="primary"`): aberto por portal, com foco preso, Esc cancela e o foco começa na opção segura.
- **Título:** "Welcome aboard, {first name}", com o primeiro nome do `owner.name` (sem nome: "Welcome aboard"). Não repete "Welcome to Bank of Ideas", que a tela do convite (`TokenPasswordPage`) já mostra.
- **Texto para member:** "Bank of Ideas takes an idea from a rough draft to something shipped. A short tour shows you how in 6 steps, using your own work. You can pause at any time."
- **Texto para admin:** troca "6 steps" por "8 steps" e acrescenta "It also covers categories, people and owners, which only admins manage."
- **Se os dados já mostram passos feitos:** acrescenta "{k} of them are already done, so the tour skips them."
- **Rodapé:** "You can find the tour again in your account menu."
- **Botões:**
  - "Take the tour": muda para `status = running` e abre o primeiro passo pendente.
  - "Skip for now": muda para `status = paused`; a lista "Getting started" (M3) continua no Dashboard.

### 2.2 M2 — Tour guiado
As regras estão na §3.1. Aparece um balão por vez, e nunca por cima de um modal que não contém o alvo.

### 2.3 M3 — "Getting started"
- **Onde:** um `.panel` logo abaixo do `DashboardHeader`, antes do funil.
- **Título:** "Getting started", seguido de um `<small>` com "{feitos} of {total}".
- **Itens:** um por passo do papel, na ordem do tour. Cada item tem:
  - um ícone;
  - o título;
  - o estado em texto: "Done", "Skipped" ou "Not available yet: {motivo}";
  - o botão "Show me", nos itens pendentes e pulados.
- **Cabeçalho:** "Resume tour" quando `paused`; "Pause tour" quando `running`.
- **Rodapé:** "Hide this list", com a frase de apoio "Bring it back from your account menu."
- **Tudo concluído:** o painel passa a mostrar:
  - "You're all set";
  - "Tips stay one click away: look for the ? icons, or open your account menu.";
  - o botão "Dismiss", que muda para `status = completed` e esconde a lista.

### 2.4 M4 — Estados vazios que ensinam
Usam o mesmo visual dos vazios atuais (texto `text-ui-text-muted` e borda tracejada onde ela já existe), com no máximo um botão de `components/ui/`.

| Tela (arquivo) | Hoje | Proposta |
|---|---|---|
| Ideas (`pages/Ideas.jsx`) | "No ideas found with the current filters.", sempre | **Sem ideias e sem filtros:** "No ideas yet" / "Capture anything worth exploring — a video series, a feature, a post. A name is enough to start." + "+ New idea".<br>**Só ideias inativas:** "All your ideas are inactive. Turn on "Show inactive" to see them."<br>**Com filtros:** o texto atual + "Clear filters". |
| Planning (`pages/Planning.jsx`) | "No planning found with the current filters." | **Sem plannings:** "No plannings yet" / "A planning turns an idea into dated steps." + "+ New Planning".<br>**Sem ideias:** o botão passa a ser "+ New idea". |
| Cycles (`pages/Cycles.jsx`) | "No cycles created yet." | "No cycles yet" / "A cycle groups the plannings you want to ship in the same stretch of time — a sprint, a month, a quarter." + "+ New Cycle". |
| Ciclo (`Cycle/CycleDetailPage.jsx`) | "No plannings bound to this cycle yet." | Acrescenta "Pick one below and press Add to cycle."<br>**Seletor vazio:** "No open planning to add. Completed or cancelled plannings can't join a cycle." + link "Planning". |
| Dashboard (`Dashboard/CategoryBalanceCard.jsx`) | "No ideas to show yet." | Acrescenta "Each idea becomes a square here, in its category's color." |
| Dashboard (`Dashboard/NextDaysCard.jsx`) | "No deliveries with a due date yet." | Acrescenta "Give a planning a due date and it shows up here." |
| Settings › Categories (`CategoriesPanel.jsx`) | "No categories yet." | **Admin:** acrescenta "Add one so people can group their ideas."<br>**Member:** acrescenta "Only admins can add them." |
| Settings › Users (`UsersPanel.jsx`) | A lista mostra só o admin, sem explicação | **Só a própria conta:** "You're the only one here. Invite someone with + Invite user." |

### 2.5 M5 — Ajuda (?)
O componente `HelpTip` (§5) é um botão (?) com nome acessível próprio. Ele abre um texto curto logo abaixo, no padrão *disclosure* (abre ao clicar), não como *tooltip* de passar o mouse.

| Ponto | Onde (arquivo) | Nome acessível | Texto |
|---|---|---|---|
| Escala de maturidade | Título "From draft to shipped" (`Dashboard/StageFunnelCard.jsx`) | "About the stages" | "Draft: no plan yet. Shaping: planned, not started. In progress: being produced. Shipped: done. The stage follows the planning's status — you never set it by hand." |
| Régua do ciclo | Título "Cycle ruler" (`Cycle/CycleDetailPage.jsx`) | "About the cycle ruler" | "The bar runs from the cycle's start to its end and fills up to today. Each pin is a planning's due date; red pins fall outside the cycle. Select a pin to open the planning." |
| "Overdue" | Ao lado do selo, no cabeçalho do ciclo (`CycleDetailPage.jsx`; não em `CycleRow`, ver §0, item 8) | "What does Overdue mean?" | "The cycle's end date has passed and it isn't finished — a cycle finishes when all its plannings are completed or cancelled. Finish them, remove them from the cycle, or move the end date." |
| "{n} planning(s) you can't see" | Bloco tracejado (`CycleDetailPage.jsx`) | "About plannings you can't see" | "They belong to ideas owned by other people, so their names and details stay hidden. Progress and status count only what you can see." Para o dono do ciclo, acrescenta: "Removing them from this cycle doesn't delete them." |
| "Show: Everyone / Only mine" | `auth/ScopeToggle.jsx` (só admin) | "About Everyone and Only mine" | "Everyone shows the work of all people. Only mine shows ideas you created or own, and your cycles. Your admin powers stay the same. The choice is remembered on this device." |

---

## 3. Passos do tour

### 3.1 Regras comuns
- **Sequências:**
  - member: T-01, T-02, T-03, T-04, T-05, T-07 (6 passos);
  - admin: T-01, T-02, T-03, T-04, T-06, T-07, T-08, T-09 (8 passos);
  - quando não existe nenhuma categoria, o T-06 do admin passa para o 1º lugar (D-07);
  - o balão mostra a posição na sequência ("Step 2 of 6"), não o número T.
- **Tipos de passo:**
  - *fazer*: conclui quando um fato nos dados (§4.3), uma chamada à API ou uma mudança de tema mostra que a ação aconteceu;
  - *ler*: conclui com "Done" ou "Got it".
- **Balões de cada passo:** cada passo tem de 1 a 3 balões. Cada balão tem uma rota e um alvo marcado com `data-tour="…"` no elemento real. Depois de cada navegação, o controlador procura o alvo com um `MutationObserver`, por até 5 s, sem consultas repetidas.
- **Ponte:** se o usuário está fora da rota do passo atual, aparece um balão fixo com o título, uma frase e o botão "Let's go", que navega até a rota. No desktop ele fica no canto inferior direito; no celular, logo acima da barra de baixo. O tour só troca de tela quando o usuário aperta um botão.
- **Alvo ausente:** se o usuário está na rota certa e o alvo não aparece em 5 s, surge um balão fixo que explica o caso (descrito em cada passo) e oferece um link para seguir.
- **Celular:** o balão fica fixo embaixo, acima da barra (§6). Cada passo só traz observações para o celular quando muda algo além disso.
- **Controles do balão:**
  - em todos: "Step k of N", o título e o texto;
  - passos *fazer*: "Skip this step" e "Pause tour";
  - passos *ler*: "Back", "Next" (ou "Done" no último balão) e "Pause tour";
  - o ✕ e a tecla Esc equivalem a "Pause tour".
- **Já feito pelos dados:** o passo aparece como "Done" e o tour o pula. Quem já tem ideias nunca recebe "Capture your first idea".
- **Pré-condição não cumprida** (por exemplo, criar planning sem ter ideia): o item mostra "Not available yet: {motivo}" e um link para o passo que falta. Ele conta no total.
- **Passo que não vale para a pessoa** (member num sistema sem categorias): sai do total, e a lista mostra o motivo.
- **Ao concluir um passo:** a região viva anuncia "Done: {title}. Next: {next title}.", e o balão seguinte aparece quando o alvo dele estiver na tela.
- **Pular:** "Skip this step" marca o passo como `skipped`. O item continua com "Show me" na lista, e um passo pulado conta como resolvido para terminar o tour.

### 3.2 Passos do member

**T-01 — "Capture your first idea"** (fazer)
- **Alvos:**
  - (a) o botão "+ New idea" do topo (`components/Topbar.jsx`, `data-tour="new-idea"`);
  - (b) em `/ideas/new`, o campo "Name" (`Ideas/IdeaFormPanel.jsx`, `data-tour="idea-name"`).
- **Textos:**
  - (a) "Everything starts as an idea. Press the + New idea button at the top — a name is enough to start."
  - (b) "Give it a short name; category and description can wait. Then press Save. Ideas can be deactivated later but not deleted, so use a real one."
- **Conclui quando:** o fato `has_idea` fica verdadeiro.
- **Celular / alvo ausente:**
  - abaixo de `lg`, o botão mostra só "+" (o rótulo fica em `sr-only`), por isso o texto fala em "+ New idea button at the top";
  - se o botão não for encontrado, aparece a ponte com "Let's go" para `/ideas/new`.
- **Pular:** "Skip this step".

**T-02 — "Plan it, step by step"** (fazer)
- **Pré-condição:** `has_idea`.
- **Alvos:**
  - (a) a ponte "Plan an idea", que leva a `/planning/new`;
  - (b) a seção "Initial checklist" (`Planning/PlanningFormPanel.jsx`, `data-tour="planning-checklist"`);
  - (c) se o planning foi salvo sem checklist: uma ponte para `/planning`, o cabeçalho da lista (`pages/Planning.jsx`, `data-tour="planning-list"`) e, no detalhe, o campo de novo item com o botão "Add" (`Planning/PlanningDetailPanel.jsx`, `data-tour="checklist-add"`).
- **Textos:**
  - (b) "Pick your idea, then break it into steps — add at least one, like "Write the outline". Dates and status can wait. Then press + Create planning."
  - (c) "Open your planning and add the first step of its checklist. Checklist changes save instantly."
- **Conclui quando:** `has_planning` **e** `has_checklist_item` são verdadeiros.
- **Alvo ausente:** o seletor "Idea" só lista ideias ativas sem planning. Se ele estiver vazio (por exemplo, todas as ideias inativas), o balão diz "None of your ideas is free to plan. Activate one in Ideas or capture a new one." e oferece "+ New idea".
- **Pular:** "Skip this step".

**T-03 — "Group plannings in a cycle"** (fazer)
- **Pré-condição:** `has_planning`.
- **Alvos:**
  - (a) em `/cycle`, o botão "+ New Cycle" (`pages/Cycles.jsx`, `data-tour="new-cycle"`);
  - (b) se o ciclo próprio já foi criado e está vazio: a 1ª linha de ciclo próprio (`Cycle/CycleRow.jsx`, no `<Link>`, `data-tour="own-cycle"`);
  - (c) em `/cycle/:id`, o seletor "Planning to add to this cycle" e o botão "Add to cycle" (`Cycle/CycleDetailPage.jsx`, `data-tour="cycle-add-planning"`).
- **Textos:**
  - (a) "A cycle is a stretch of time — a sprint, a month — for the plannings you want to ship together. A name and a start date are enough."
  - (b) "Open your cycle to add plannings to it."
  - (c) "Pick a planning and press Add to cycle. If it has no due date, you can use the cycle's end date."
- **Conclui quando:** o fato `owns_cycle_with_planning` fica verdadeiro.
- **Alvo ausente:**
  - o modal "New Cycle" (z-50) fica por cima do balão, e o próprio formulário já explica o que fazer;
  - depois de "Create cycle", a lista continua aberta, e o tour segue para o balão (b);
  - seletor vazio: mostra o texto do estado vazio (§2.4) e "Go to Planning";
  - ciclo de outra pessoa (só leitura, sem seletor): "This cycle belongs to someone else. Open one of yours." e "Go to Cycles".
- **Pular:** "Skip this step".

**T-04 — "Read your Dashboard"** (ler, 3 balões)
- **Alvos em `/dashboard`:**
  - (a) `Dashboard/StageFunnelCard.jsx` (`data-tour="stage-funnel"`);
  - (b) `CategoryBalanceCard.jsx` (`data-tour="energy"`);
  - (c) `NextDaysCard.jsx` (`data-tour="next-deliveries"`).
- **Textos:**
  - (a) "From draft to shipped: each active idea sits in one stage — Draft, Shaping, In progress or Shipped. The stage follows its planning."
  - (b) "Where your energy goes: one square per idea, in its category's color."
  - (c) "Next deliveries: the next 7 days and anything late. Select a day to see what's due."
- **Conclui quando:** o usuário aperta "Done" no balão (c) ou abre um dia em "Next deliveries" durante o passo.
- **Celular / alvo ausente:**
  - no celular os cards ficam empilhados, e o tour rola a página até o card de cada balão;
  - enquanto o Dashboard carrega, o tour espera; passados 5 s, mostra "Your Dashboard is still loading." e "Try again".
- **Quando fazer:** pode ser feito a qualquer momento, mas faz mais sentido depois do T-03, quando já há dados.
- **Pular:** "Pause tour" ou "Skip this step" no último balão.

**T-05 — "Give an idea a category"** (fazer; só member)
- **Pré-condição:** `has_idea`.
- **Sem categorias no sistema** (`categories_exist = false`): o passo não vale e mostra "No categories yet. Only admins can add them."
- **Alvos:**
  - (a) em `/ideas`, o 1º card (`Ideas/IdeaCard.jsx`, `data-tour="idea-card"`);
  - (b) na gaveta, o botão "Edit" (`Ideas/IdeaDetailPanel.jsx`, `data-tour="idea-edit"`);
  - (c) no modo de edição, o campo "Category" (`data-tour="idea-category"`).
- **Textos:**
  - (a) "Open an idea to give it a category."
  - (b) "Press Edit."
  - (c) "Pick a category. Categories are shared by everyone and only admins change them; their colors show on the Dashboard."
- **Conclui quando:** o fato `has_categorized_idea` fica verdadeiro. Ele já vale se a pessoa escolheu categoria ao criar a ideia no T-01.
- **Alvo ausente:**
  - a gaveta é um diálogo modal (foco preso, z-40), por isso o balão é desenhado dentro dela (§5);
  - se a lista estiver vazia por causa de filtros: "Clear filters to see your ideas.".
- **Pular:** "Skip this step".

**T-07 — "Make it yours"** (fazer ou confirmar)
- **Alvo:** em `/settings?tab=appearance`, o grupo "Accent color" (`Settings/ThemePanel.jsx`, `data-tour="appearance"`).
- **Texto:** "Pick an accent color and a text size. For light or dark, use the sun/moon switch at the top. These choices are saved on this device only."
- **Conclui quando:** depois de o passo começar, o usuário muda `theme`, `mode` ou `textSize` no `ThemeContext`, ou aperta "Keep as is".
- **Pular:** "Keep as is" (conta como feito) ou "Skip this step".

### 3.3 Passos do admin
T-01 a T-04 e T-07 são iguais aos do member. No lugar do T-05, entram os passos abaixo.

Se o papel mudar (admin passa a member), os passos só de admin saem da sequência na próxima leitura; as marcas guardadas continuam.

**T-06 — "Create a category and pick its color"** (fazer)
- **Alvo:** em `/settings?tab=categories`, o formulário de criação com o `CategoryColorPicker` (`Settings/CategoriesPanel.jsx`, `data-tour="category-add"`). Se já houver categorias, o alvo é o lápis "Edit {name}" da 1ª categoria.
- **Texto:** "Categories group ideas for everyone, and only admins manage them. Add one and pick its color — or keep Automatic. The color shows on cards and on the Dashboard."
- **Texto quando já há categorias:** "Use the pencil to change a category's color."
- **Conclui quando:** `POST /category/` ou `PUT /category/{id}` responde com sucesso (evento da API).
- **Pular:** "Skip this step".

**T-08 — "Invite a person"** (fazer ou "Got it")
- **Alvo:** em `/settings?tab=users`, o botão "+ Invite user" (`Settings/UsersPanel.jsx`, `data-tour="invite-user"`).
- **Texto:** "Accounts are created by invitation. Invite someone and you get a link to send them — it's shown only once and expires in 3 days."
- **Conclui quando:** `POST /users/` responde com sucesso, ou o admin aperta "Got it". O "Got it" existe porque convidar alguém só para o tour criaria uma conta de verdade.
- **Pular:** "Got it" (conta como feito) ou "Skip this step".

**T-09 — "Owners and accounts"** (ler)
- **Alvo:** em `/settings?tab=owners`, a lista (`Settings/OwnersPanel.jsx`, `data-tour="owners"`).
- **Texto:** "Owners are the people ideas belong to. Every account is an owner, and people without an account can own ideas too. Invite as user gives an owner an account. Members don't see this tab."
- **Conclui quando:** o admin aperta "Got it".
- **Pular:** "Skip this step".

---

## 4. Persistência

### 4.1 O que guardar (por conta)
- `status`: começa em `new`, passa a `running` ou `paused` e termina em `completed`.
- `welcome_seen_at`: quando as boas-vindas foram vistas.
- `checklist_hidden`: se a lista "Getting started" foi escondida.
- `steps`: marcas feitas pela própria pessoa em cada passo:
  - `done`: passos *ler*, e os passos T-06, T-07 e T-08, que concluem por evento;
  - `skipped`: passos pulados.
- `tour_version`: versão do roteiro do tour. Permite um futuro "what's new" sem reabrir o tour inteiro.

Não guardar:
- o que os próprios dados já dizem (os fatos da §4.3);
- a aparência, que continua por dispositivo (`CASOS_DE_USO.md` §5).

### 4.2 Modelo e migração mínima (`0005_onboarding`, `down_revision = "0004_auth"`)
```
user_onboarding
  user_id          INTEGER PRIMARY KEY REFERENCES app_user(id) ON DELETE CASCADE
  tour_version     SMALLINT    NOT NULL DEFAULT 1
  status           VARCHAR(10) NOT NULL DEFAULT 'new'
                   CHECK (status IN ('new','running','paused','completed'))
  welcome_seen_at  TIMESTAMPTZ NULL
  checklist_hidden BOOLEAN     NOT NULL DEFAULT false
  steps            JSONB       NOT NULL DEFAULT '{}'   -- {"T-04": "done", "T-02": "skipped"}
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
```
- **Tabela própria (1:1), não colunas em `app_user`:** a tabela de login guarda só dados da conta. Quando a conta é excluída ou anonimizada, a linha do tour é apagada junto (cascata).
- **Sem preencher linhas na migração:** conta sem linha usa o padrão (`new`). A linha é criada no primeiro `PUT`.
- **`downgrade()`:** apaga a tabela; só se perde o progresso do tour.

### 4.3 Fatos derivados (calculados a cada leitura, nunca guardados)
Os fatos sempre consideram só o que é da pessoa (`visibility.mine_idea_clause`), mesmo para o admin com "Everyone" ligado.

| Fato | Regra |
|---|---|
| `has_idea` | Existe uma ideia minha: eu criei ou o owner é o meu, ativa ou não |
| `has_planning` | Existe planning de uma ideia minha |
| `has_checklist_item` | Existe item de checklist num planning de ideia minha |
| `owns_cycle` | Existe ciclo com `owner_user_id` igual ao meu |
| `owns_cycle_with_planning` | Existe ciclo meu com pelo menos 1 planning vinculado |
| `has_categorized_idea` | Existe ideia minha com categoria |
| `categories_exist` | Existe alguma categoria |

São consultas `EXISTS` simples, 7 por leitura.

### 4.4 Rotas (no router `/auth` atual, que já exige sessão e checa anti-CSRF)
- **`GET /auth/me/onboarding`** devolve `{ tour_version, status, welcome_seen, checklist_hidden, steps, facts }`.
- **`PUT /auth/me/onboarding`** recebe só os campos que mudam e mescla por chave, para que duas abas não apaguem as marcas uma da outra:
  - `status`;
  - `welcome_seen: true`;
  - `checklist_hidden`;
  - `steps: {"T-04": "done" | "skipped" | "todo"}`, em que `todo` desfaz a marca;
  - `restart: true`, que limpa `steps`, muda para `status = running` e volta a mostrar a lista.
- **Validação:** ids fora da lista T-01…T-09 ou valores inválidos respondem 422.
- **Resposta do `PUT`:** o mesmo corpo do `GET`.
- **Quem acessa:** só a própria conta. Não há rota de admin para ler o tour de outra pessoa.
- **Por que rotas separadas, e não um campo no `/auth/me` (D-06):** o `/auth/me` já é usado no login, no convite e no modal de sessão. Os fatos precisam ser lidos de novo depois de cada criação, sem buscar o perfil inteiro.

### 4.5 Por que não usar só o `localStorage`
- **O pedido é progresso por conta**, igual em qualquer navegador.
- **Computador compartilhado:** o `localStorage` pertence ao navegador, não à pessoa. "Sign out" não o limpa, e a próxima conta herdaria o estado.
- **Só o backend sabe certos fatos:** "primeiro acesso" e "já tem ideias" dependem da conta e dos dados filtrados por visibilidade.
- **Modo privado ou armazenamento bloqueado perdem o estado:** o `ThemeContext` já trata essa falha. Com o tour guardado no navegador, as boas-vindas apareceriam a cada visita.

O `localStorage` e o `sessionStorage` ficam só para conveniências da sessão; nenhuma é necessária agora.

### 4.6 Dados antigos
- **Admin ligado a um owner que já tinha ideias (UC-18):** `has_idea` e `has_planning` já valem, então T-01 e T-02 aparecem como "Done", e as boas-vindas dizem quantos passos foram pulados.
- **Member convidado para um owner antigo:** mesma situação, pelas ideias desse owner.
- **Contas que já existirem quando o tour for lançado:** veem as boas-vindas uma vez (D-09).

### 4.7 Falhas
- **O `GET` falha:** não há tour nesta sessão, e o app segue normal. Ele tenta de novo no próximo carregamento.
- **O `PUT` falha:** o estado fica em memória e é enviado de novo na próxima mudança. Nada trava o uso.
- **A sessão expira no meio do tour:** o modal de sessão (z-70) fica por cima de tudo. Se a pessoa entrar com outra conta, o estado do tour é lido de novo para essa conta (o provider usa `key = user.id`).

---

## 5. Componentes

### 5.1 Proposta: componentes próprios
| Arquivo novo | Papel |
|---|---|
| `utils/onboarding.js` (+ `.test.js`) | Define os passos (ids, papéis, textos, balões e regra de conclusão) e a função pura `computeSteps(role, facts, steps)`. Testado com o `node --test` que o projeto já usa |
| `services/onboarding.js` | `get()` e `update()` |
| `context/OnboardingContext.jsx` | Guarda o estado, os fatos e as ações (`start`, `pause`, `skip`, `markDone`, `restart`, `hideChecklist`). Relê os fatos depois de cada mudança bem-sucedida na API (gancho novo no `api.js`) e observa o `ThemeContext` para o T-07 |
| `components/onboarding/TourController.jsx` | Escolhe o balão da vez, acha o alvo, marca `data-tour-active` e mostra o balão. Esconde o balão quando abre um diálogo modal que não contém o alvo |
| `components/onboarding/Coachmark.jsx` | O balão. Vai para o `body`, ou **para dentro do diálogo que contém o alvo**. Fica perto do alvo a partir de 768px, ou fixo embaixo abaixo disso e nas pontes. Usa `z-[35]`: acima do topo e da barra de baixo (z-30) e abaixo da gaveta, dos menus (z-40) e dos modais |
| `components/onboarding/GettingStartedPanel.jsx` | A lista do Dashboard, com `.panel`, `.panel-title` e `Button` |
| `components/onboarding/WelcomeDialog.jsx` | As boas-vindas, usando o `ConfirmDialog` existente |
| `components/ui/HelpTip.jsx` | O botão (?) e o texto; exportado em `components/ui/index.js` |

**Destaque do alvo:** uma única regra em `index.css`, `[data-tour-active] { outline: 2px solid rgb(var(--color-ui-accent)); outline-offset: 3px; }`. Não há sombra animada nem escurecimento da página.

**Tamanho estimado (suposição):** de 500 a 700 linhas de frontend.

### 5.2 Biblioteca externa ou componentes próprios
| Critério | Bibliotecas de tour (react-joyride, driver.js, Shepherd.js, Intro.js) | Componentes próprios |
|---|---|---|
| "Aprender fazendo" | Feitas para "Next/Back"; avançar quando a ação acontece nos dados teria de ser escrito à parte | Já nasce assim: fatos + eventos |
| Foco e camadas do app | O balão vai para o `body` e fica fora da navegação por Tab da gaveta e dos modais (`useDialogFocus`) | O balão vai para dentro do diálogo do alvo |
| Visual | CSS próprio, que teria de ser sobrescrito; várias escurecem a página com uma camada (*overlay*) | Tokens `ui-*`, 10 cores, claro/escuro e "Extra large" |
| Peso | Dependência nova (hoje há só 4 em `dependencies`), algumas com bibliotecas extras de posicionamento | Nenhuma dependência nova |
| CSP `default-src 'self'` | Funciona se o CSS vier no bundle. Quebra se a biblioteca injetar `<style>` enquanto roda, o que exigiria `'unsafe-inline'` (conferir em cada uma) | Classes Tailwind compiladas e `style` aplicado pelo React (CSSOM), que a CSP permite |
| Licença | Intro.js é AGPL ou paga; as demais devem ser conferidas na versão escolhida | Sem questão de licença |

**Recomendação: componentes próprios.** O centro do pedido (avançar pela ação real, respeitar papéis e dados antigos) teria de ser escrito de qualquer forma. O que uma biblioteca resolveria (posicionar um balão) é pouco código, e ela pioraria o foco, o visual e a CSP.

---

## 6. Acessibilidade e responsividade

**Foco e teclado**
- **Boas-vindas:** modal com foco preso (padrão do `ConfirmDialog`). Esc vale como "Skip for now", e o foco volta para onde estava.
- **Balões não prendem o foco (D-02)**, porque o usuário precisa usar o controle real:
  - cada balão é `role="dialog"` com `aria-modal="false"`, `aria-labelledby` (título) e `aria-describedby` (texto);
  - o alvo recebe `aria-describedby` apontando para o texto do balão, e o leitor de tela lê a dica quando o controle recebe foco.
- **"Go to {control}" e Esc:**
  - cada balão tem o botão "Go to {control}", que põe o foco no alvo;
  - Esc fecha o balão (pausa o tour) e devolve o foco ao alvo;
  - dentro de gaveta ou modal, o Esc do balão usa `stopPropagation` para não fechar também o diálogo de baixo.
- **Quando o foco vai para o balão:**
  - quando o usuário o abriu ("Take the tour", "Show me", "Next", "Let's go");
  - quando o foco se perdeu (por exemplo, ficou no `body` depois de salvar e voltar).
  - Se o foco está num campo (como "Name", que abre com `autoFocus`), o balão não o tira dali; só a região viva anuncia.
- **Ordem de leitura:** a lista "Getting started" vem logo depois do `<h2>` do Dashboard. O balão fica no fim do `body` (ou do diálogo) e se liga ao alvo pelos atributos `aria-*` descritos acima.
- **Botão (?):**
  - é um `<button type="button">` com `aria-expanded`, `aria-controls` e nome próprio ("About the stages");
  - o texto aparece logo depois do botão no DOM;
  - Esc fecha e devolve o foco ao (?);
  - a área de toque tem pelo menos 24×24 px (WCAG 2.5.8).
- **Estado em texto:** cada item da lista diz o estado em texto ("Done", "Skipped", "Not available yet: …"), nunca só por ícone ou cor.
- **Região viva:** uma só, no `MainLayout` (`role="status"`, sem interromper), para os avisos "Done: … Next: …".

**Movimento**
- Nada é animado: balão e lista aparecem sem transição.
- A rolagem até o alvo usa sempre `scrollIntoView` com `behavior: "auto"`, sem rolagem suave.
- A regra global de `prefers-reduced-motion` em `index.css` já corta qualquer transição.

**Responsividade**
- **A partir de 768px:**
  - o balão fica perto do alvo (embaixo, ou em cima se faltar espaço);
  - largura máxima de `22rem` (em rem, para crescer com o "Text size");
  - a posição é recalculada no `resize` e no `scroll` (`ResizeObserver` e listener passivo);
  - fica sempre a 16px das bordas da tela.
- **Abaixo de 768px (onde existe a `MobileTabBar`):**
  - o balão fica fixo embaixo, com `inset-x-4`, logo acima da barra: `bottom: calc(52px + 0.25rem + env(safe-area-inset-bottom) + 0.5rem)`;
  - altura máxima de 45vh, com rolagem interna;
  - a página rola até o alvo ficar no terço de cima.
- **320px com "Extra large":**
  - os botões do balão, da lista e das boas-vindas quebram linha (`flex-wrap`, largura cheia abaixo de 640px);
  - as boas-vindas usam `max-h-[85vh]` com rolagem interna;
  - nenhum ícone novo entra no topo.
- **Claro/escuro e as 10 cores de destaque:**
  - só tokens: `bg-ui-surface`, `border-ui-border`, `text-ui-text-*` e `Button`;
  - o contorno do alvo usa `--color-ui-accent`, que já é ajustado para cada modo;
  - dentro do `.topbar-dark`, o contorno herda as variáveis escuras;
  - conferir contraste de pelo menos 3:1 do contorno nas 20 combinações (por exemplo, "Yellow" no modo claro).

---

## 7. Critérios de aceite

**M1 — Boas-vindas**
- Given um member novo (`status = new`) When ele entra pela 1ª vez Then vê "Welcome aboard, {first name}" com "6 steps", o foco fica no diálogo e Esc equivale a "Skip for now".
- Given um admin novo Then o texto diz "8 steps" e cita categorias, pessoas e owners.
- Given uma conta que já tem ideias pelo owner ligado When as boas-vindas abrem Then elas dizem quantos passos já estão feitos.
- Given o modal de sessão expirada aberto e o estado `new` Then as boas-vindas esperam o modal fechar.
- Given que a pessoa escolheu qualquer opção When ela entra em outro navegador Then as boas-vindas não aparecem.

**M2 — Tour**
- Given o T-01 ativo When o usuário salva uma ideia com nome Then o T-01 vira "Done", a região viva anuncia "Done: Capture your first idea. Next: Plan it, step by step." e aparece a ponte para o T-02.
- Given o T-02 ativo When o usuário cria o planning sem checklist Then o passo continua aberto e o balão leva ao "Add" no detalhe; When ele adiciona um item Then o passo conclui.
- Given o usuário em `/ideas/new` com foco em "Name" When o balão aparece Then o foco continua em "Name" e o leitor de tela lê a dica ao focar o campo.
- Given o T-05 ativo When a gaveta da ideia abre Then o balão fica dentro dela, Tab circula entre a gaveta e o balão, e Esc fecha só o balão.
- Given um member num sistema sem categorias Then o T-05 aparece como "Not available yet" e o total passa a ser 5.
- Given o modal "New Cycle" aberto Then nenhum balão aparece; When o modal fecha Then o balão volta.
- Given Esc em qualquer balão Then `status = paused` e nenhum balão reaparece até "Resume tour" ou "Show me".
- Given um admin When ele conclui o T-08 com "Got it" Then nenhuma conta é criada.

**M3 — Getting started**
- Given `status ≠ completed` e a lista não escondida Then o Dashboard mostra "Getting started · {k} of {N}" antes do funil.
- Given "Hide this list" Then a lista some em todos os navegadores e volta pelo menu do usuário → "Getting started".
- Given todos os passos resolvidos Then aparece "You're all set" até "Dismiss"; depois, `status = completed`.
- Given um passo pulado When o usuário aperta "Show me" Then o tour retoma naquele passo.

**M4 — Estados vazios**
- Given um member sem ideias When ele abre Ideas Then vê "No ideas yet" e "+ New idea", e não "No ideas found with the current filters.".
- Given só ideias inativas Then a tela mostra a frase que manda ligar "Show inactive".
- Given filtros ativos sem resultado Then a tela mantém o texto atual e acrescenta "Clear filters".

**M5 — Ajuda (?)**
- Given o foco no (?) da escala When o usuário aperta Enter Then o texto abre logo abaixo, com `aria-expanded="true"`; When ele aperta Esc Then o texto fecha e o foco fica no (?).
- Given um toque no celular Then o (?) abre e fecha sem depender de passar o mouse.
- Given um member Then não existe o (?) de "Show: Everyone / Only mine" (o seletor também não aparece para ele).

**Persistência**
- Given uma conta sem linha When ela chama `GET /auth/me/onboarding` Then recebe `status = "new"` e os fatos corretos.
- Given um `PUT` com `steps: {"T-99": "done"}` Then a resposta é 422.
- Given duas abas marcando passos diferentes Then as duas marcas ficam guardadas.
- Given uma conta anonimizada ou excluída Then a linha do tour some junto (cascata).
- Given um member Then os fatos nunca contam dados de outras pessoas (teste com ideia alheia).

**Acessibilidade e responsividade**
- A auditoria de responsividade, incluindo os estados do tour (balão, lista, boas-vindas e (?)), dá 0 rolagem lateral de 320 a 1920px, nos modos claro e escuro e com "Extra large".
- Não há nenhuma animação contínua; com `prefers-reduced-motion`, não há transição.
- O contorno do alvo tem contraste de pelo menos 3:1 nas 20 combinações de tema e modo.

---

## 8. Decisões em aberto

| # | Pergunta | Opções | Recomendação |
|---|---|---|---|
| D-01 | O tour é obrigatório? | (a) Opcional: "Take the tour" / "Skip for now" + lista.<br>(b) Obrigatório no 1º acesso.<br>(c) Sem boas-vindas, só a lista. | (a) |
| D-02 | O foco fica preso no balão (pedido em `TOUR_PLANEJAMENTO.md`)? | (a) Preso só nas boas-vindas; os balões não prendem e têm "Go to …".<br>(b) Preso em todos os balões. | (a). Com o foco preso no balão, o usuário não alcança o controle real que o passo pede |
| D-03 | Onde reabrir o tour? | (a) Menu do usuário: "Getting started" e "Restart tour".<br>(b) Um (?) novo no topo.<br>(c) Uma aba "Help" em Settings. | (a). Existe em todos os tamanhos de tela e não aperta o topo em 320px |
| D-04 | Quantos passos? | (a) 6 para member e 8 para admin.<br>(b) Um núcleo de 4 (ideia, planning, ciclo, Dashboard) e o resto só na lista.<br>(c) Mais passos (calendário, filtros). | (a) |
| D-05 | A lista continua depois de "Skip for now"? | (a) Sim, até concluir ou até "Hide this list".<br>(b) "Skip for now" esconde tudo. | (a) |
| D-06 | Onde fica o estado do tour? | (a) Tabela `user_onboarding` + `GET/PUT /auth/me/onboarding`.<br>(b) Coluna JSONB em `app_user`.<br>(c) Campo no `/auth/me`. | (a) |
| D-07 | Se não houver categorias, o T-06 vem primeiro para o admin? | (a) Sim, a ordem muda conforme os dados.<br>(b) Ordem fixa. | (a). O member não consegue criar categoria |
| D-08 | Os passos de leitura (T-04, T-09) e o convite (T-08) concluem com "Done" / "Got it"? | (a) Sim.<br>(b) Exigir uma ação. | (a). Evita criar contas ou dados só para o tour |
| D-09 | O que fazer com contas que já existem no lançamento? | (a) Boas-vindas uma vez, com os passos já feitos marcados.<br>(b) A migração marca `completed` para quem já entrou. | (a) |
| D-10 | Idioma? | (a) Inglês.<br>(b) Tradução (i18n). | (a) |
| D-11 | Os estados vazios e os (?) entram junto com o tour? | (a) Sim, na mesma entrega, mostrando ao dono antes.<br>(b) Separar. | (a) |

---

## 9. Impacto

### 9.1 Dependência do login
- **O tour depende do código das fases 1B/1C:** `AuthContext`, `UserMenu`, `ScopeToggle`, `visibility.py`, rotas `/auth/*` e os painéis de Settings. Esse código está só no working tree da `arch/v3` (não commitado), e a `arch/v3-tour` (`3e61126`) ainda não o tem.
- **Antes de implementar:**
  1. O dono valida a 1B/1C e pede o commit na `arch/v3`.
  2. Trazer esse commit para a `arch/v3-tour` (`git merge arch/v3`, só com pedido).
  3. Conferir que `alembic heads` = `0004_auth`; a migração nova será a `0005_onboarding`.
  4. Rodar a linha de base: backend com 154 testes passando, frontend com build ok e 19/19.
- **Ambiente:**
  - o `docker-compose.yml` fixa os nomes dos containers (`bank_ideas_db`, `bank_ideas_api`, `bank_ideas_frontend`) e as portas 5432, 8000 e 5173;
  - subir o compose na pasta `-tour` com a pasta principal ligada dá conflito, e o banco seria outro volume, vazio;
  - opções: testar uma pasta por vez, ou usar nomes e portas próprios num override. Perguntar ao dono antes.

### 9.2 Backend
- **Arquivos novos:** `models/onboarding.py`, `schemas/onboarding.py`, `services/onboarding_service.py`, `migrations/versions/0005_onboarding.py`, `tests/test_onboarding.py`.
- **Arquivos alterados:**
  - `models/__init__.py`: registrar o modelo;
  - `routes/auth.py`: as 2 rotas novas.
- `services/visibility.py` só é reaproveitado, sem mudança.

### 9.3 Frontend
- **Arquivos novos:** os da §5.1.
- **Arquivos alterados** (para receber atributo `data-tour`, botão (?), estado vazio ou ponto de montagem):
  - `layouts/MainLayout.jsx` (provider, controlador e região viva), `services/api.js` (aviso de mudança bem-sucedida), `components/auth/UserMenu.jsx` (2 itens), `components/auth/ScopeToggle.jsx` ((?)), `components/ui/index.js`, `index.css` (regra do contorno);
  - `components/Topbar.jsx`; `pages/Dashboard.jsx`, `Dashboard/StageFunnelCard.jsx`, `CategoryBalanceCard.jsx`, `NextDaysCard.jsx`;
  - `pages/Ideas.jsx`, `Ideas/IdeaCard.jsx` (aceitar `data-tour`), `Ideas/IdeaFormPanel.jsx`, `Ideas/IdeaDetailPanel.jsx`;
  - `pages/Planning.jsx`, `Planning/PlanningFormPanel.jsx`, `Planning/PlanningDetailPanel.jsx`;
  - `pages/Cycles.jsx`, `Cycle/CycleRow.jsx`, `Cycle/CycleDetailPage.jsx`;
  - `Settings/CategoriesPanel.jsx`, `ThemePanel.jsx`, `UsersPanel.jsx`, `OwnersPanel.jsx`.
- **Arquivos que não mudam:** `ThemeContext`, `ThemeModeSwitch`, `MobileTabBar`, `ConfirmDialog`, `useDialogFocus`.

### 9.4 Docs e verificação
- `docs/redesign/responsive-audit/{audit.js, extras.js, fixtures.js}`: incluir os estados do tour e uma fixture de `/auth/me/onboarding`.
- Rodar o `responsive-auditor` e o `coherence-auditor`. O progresso do tour é visível na lista, editável ("Show me", "Skip this step", "Restart tour") e removível (reinício, ou exclusão da conta).
- Atualizar o `HANDOFF.md` no fim, só com pedido.
