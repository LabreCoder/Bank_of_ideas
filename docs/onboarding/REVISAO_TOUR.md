# Revisão independente — `ESPECIFICACAO_TOUR.md`

> Data: 2026-12-01. Revisor independente; nada foi alterado fora deste arquivo.
> Base conferida (somente leitura): pasta `Bank_of_ideas` (branch `arch/v3`, com 1B/1C não commitadas): `frontend/src/` (pages, components, context, layouts, router, hooks, `index.css`, `theme-variables.css`), `backend/app/` (models, routes, services, `auth_deps.py`, migrations), `backend/tests/conftest.py`, `frontend/nginx.conf`, `docker-compose.yml`; pedido original em `TOUR_PLANEJAMENTO.md`; `HANDOFF.md` §1.
> Caminhos de código abaixo são relativos a `Bank_of_ideas/frontend/src` e `Bank_of_ideas/backend/app`.

**Resumo:** 24 achados — **2 altos, 14 médios, 8 baixos**. As afirmações da §0 sobre o código conferem quase todas (ver "O que está bom"). Os problemas se concentram em quatro pontos: o balão dentro de diálogos, as regras de conclusão e contagem, as camadas e o contraste, e um escopo grande para uma primeira versão.

---

## Achados

### RT-01 — Balão dentro da gaveta: o Tab sai do diálogo
- **Gravidade:** alta
- **Onde:** §0 item 7, §5.1 (`Coachmark`), §6 "Foco e teclado", T-05, critério M2 "Tab circula entre a gaveta e o balão", §9.3 ("`useDialogFocus` não muda").
- **Problema:** o controlador vive no `MainLayout`, então o balão só chega à gaveta por `createPortal`. No React, eventos de um portal sobem pela **árvore React** (portal → `TourController` → `MainLayout`), e não pela árvore do DOM. A gaveta prende o foco no próprio `onKeyDown` (`Ideas/IdeaDetailPanel.jsx:106-113`, que chama `trapTab` de `hooks/useDialogFocus.js`). O teclado usado dentro do balão nunca chega a esse handler. Resultado:
  - Shift+Tab no 1º campo da gaveta vai para o último botão do balão, porque o `querySelectorAll` enxerga o balão no DOM;
  - Tab no último botão do balão **sai da gaveta** (`aria-modal="true"`) e vai para a página por trás.

  O critério de aceite falha, e o app perde a garantia que tem hoje nos diálogos. Pelo mesmo motivo, o `stopPropagation` do Esc descrito na §6 não tem efeito: o Esc do balão nunca chegaria à gaveta.
- **Correção sugerida:** escolher e escrever uma das saídas e atualizar a §9.3:
  - (a) **Recomendada:** um "encaixe" (`<TourSlot />`) renderizado dentro da gaveta. O balão passa a ser filho React do `<aside>`, o `trapTab` funciona sem mudanças, e aí o `stopPropagation` do Esc passa a ser necessário e correto. Na v1 só o `IdeaDetailPanel` precisa do encaixe.
  - (b) O `Coachmark` trata o Tab sozinho quando está dentro de um diálogo, com um listener nativo no contêiner.
  - (c) O `useDialogFocus` passa a usar listener nativo.

  Também é preciso incluir `[role="alertdialog"]` (usado pelo `ConfirmDialog`) na detecção de "diálogo aberto", e criar um teste de teclado para o critério.

### RT-02 — Conclusão e contagem: passos bloqueados, fatos que voltam atrás e total errado
- **Gravidade:** alta
- **Onde:** §3.1 ("Pré-condição não cumprida… conta no total", "passo pulado conta como resolvido"), §2.1 (texto "6 steps"/"8 steps"), §4.1/§4.3, critério M2 "total passa a ser 5", critério M3 "You're all set".
- **Problema:**
  1. **O tour pode nunca terminar.** Se a pessoa pula o T-01, o T-02, o T-03 e o T-05 ficam em "Not available yet". Eles contam no total e não são "resolvidos", então "You're all set" e "Dismiss" nunca aparecem, e o único caminho é "Hide this list".
  2. **Os fatos voltam atrás.** Eles são recalculados a cada leitura, e o app permite desfazer o que os gerou:
     - "Delete planning" (`PlanningDetailPanel`);
     - excluir o único item do checklist;
     - "Unbind" do ciclo e excluir o ciclo;
     - voltar a ideia para "No category";
     - o member passar a ideia para outro owner (UC-15).

     Itens que estavam "Done" voltam a pendentes, o "{k} of {N}" diminui, "You're all set" pode sumir antes do "Dismiss" e balões podem voltar.
  3. **O total contradiz a §3.1.** O critério de aceite diz que o T-05 sem categorias aparece como "Not available yet" e que o total vira 5. Pela §3.1, porém, "Not available yet" **conta** no total, e o passo "que não vale" sai do total e mostra o motivo. As boas-vindas têm "6 steps" fixo, então mostrariam 6 quando o total é 5.
- **Correção sugerida:**
  - **Travar o "Done" dos fatos:** quando o cliente vê um fato verdadeiro, grava `steps: {"T-0x": "done"}`. Os fatos só fazem avançar, nunca voltar atrás, e o "Restart tour" continua limpando as marcas.
  - **Regra para bloqueados:** pular um pré-requisito marca os dependentes como pulados, ou passo bloqueado passa a contar como resolvido para fins de conclusão.
  - **Rótulo próprio para "não vale"**, por exemplo "Not needed: No categories yet. Only admins can add them." Corrigir o critério de aceite e calcular o N das boas-vindas com `computeSteps`.

### RT-03 — Boas-vindas com o `ConfirmDialog` atual: não cabe em 320px e contradiz a §9.3
- **Gravidade:** média
- **Onde:** §2.1 ("feito com o `ConfirmDialog` existente"), §6 (320px: `flex-wrap`, largura cheia, `max-h-[85vh]` com rolagem), §9.3 ("`ConfirmDialog` não muda").
- **Problema:** o rodapé do `ConfirmDialog` é `flex justify-end gap-2`, sem `flex-wrap` (`Default/ConfirmDialog.jsx:78`), e o cartão não tem altura máxima nem rolagem. A camada `fixed inset-0 flex items-center` centraliza, e um conteúdo mais alto que a tela é **cortado em cima e embaixo, sem rolagem**.
  - Em 320px sobram cerca de 240px de largura (cerca de 220px em "Extra large"). "Skip for now" e "Take the tour" (`px-4 text-sm`) espremem e quebram o texto dentro dos botões.
  - O texto do admin (≈330 caracteres, mais o rodapé) passa da altura útil de um celular pequeno.

  A §6 pede justamente o que o componente não faz, e a §9.3 proíbe mudá-lo. Há ainda dois detalhes: `role="alertdialog"` não é o papel certo para boas-vindas, e um clique no fundo equivale a "Skip for now" (`onMouseDown` no fundo), o que a especificação não diz.
- **Correção sugerida:**
  - Ou o `WelcomeDialog` é um componente próprio (`Card` + `useDialogFocus`, `role="dialog"`, `max-h-[85vh] overflow-y-auto`, botões com `flex-wrap`);
  - ou o `ConfirmDialog` ganha `flex-wrap` e altura máxima, e sai da lista de "não muda".

  Dizer o que acontece no clique fora.

### RT-04 — Esc: onde é ouvido e o que causa
- **Gravidade:** média
- **Onde:** §3.1 ("o ✕ e a tecla Esc equivalem a 'Pause tour'"), §6, critério M2 "Esc em qualquer balão".
- **Problema:**
  1. A especificação não diz se o Esc é ouvido só com o foco no balão ou no `document`. Se for no `document`, ele também pausa o tour quando a pessoa usa o Esc para outras coisas:
     - cancelar a edição inline de categoria (`Settings/CategoriesPanel.jsx:225`);
     - fechar o `UserMenu` (listener no `document`);
     - fechar um `<select>` nativo ou a gaveta.
  2. **Na gaveta**, o Esc é o gesto habitual de fechar. Com o foco no balão, ele "fecha só o balão" e **pausa o tour inteiro**. Retomar só é possível pelo Dashboard (não há "Resume tour" no menu). É um custo alto para uma tecla reflexa.
- **Correção sugerida:**
  - O Esc só vale com o foco dentro do balão.
  - O Esc **esconde o balão atual e devolve o foco ao alvo**, sem pausar; o tour continua no próximo passo ou por um "Show tip".
  - "Pause tour" fica só no botão e no ✕.
  - Considerar "Resume tour" também no menu do usuário quando `paused`.

### RT-05 — Teclado e leitor de tela além do Tab (decisão D-02 sólida, com condições)
- **Gravidade:** média
- **Onde:** §6 "Foco e teclado", "Ordem de leitura", "Região viva"; D-02.
- **Problema:** não prender o foco no balão é a decisão certa, porque o passo exige usar o controle real. Faltam, porém, quatro peças:
  1. **O balão está no fim do `body`.** Quem usa o teclado precisa percorrer a página inteira (por exemplo, todos os cards de Ideas) para chegar a "Skip this step" ou "Pause tour". Um `role="dialog"` não modal não aparece na lista de landmarks dos leitores de tela.
  2. **Foco encoberto (WCAG 2.4.11).** O balão fixo (perto do alvo no desktop; até 45vh no celular) pode cobrir o elemento que recebe o foco quando a pessoa navega com Tab.
  3. **Região viva fora do modal.** Quando o T-05 conclui dentro da gaveta (`aria-modal`), o aviso "Done: … Next: …" sai no `MainLayout`, e alguns leitores ignoram regiões vivas fora do diálogo modal aberto.
  4. Não há caminho de teclado do alvo até o balão; o `aria-describedby` só lê o texto.
- **Correção sugerida:**
  - Pôr o balão no DOM logo depois da seção do alvo (o `position: fixed` continua valendo, pois não há ancestral com `transform`), ou dar a ele um landmark (`role="region" aria-label="Tour"`).
  - Aplicar `scroll-padding-bottom` igual à altura do balão enquanto ele estiver aberto (celular) e reposicionar no `focusin`.
  - Ter uma região viva dentro do diálogo aberto, ou adiar o aviso até ele fechar.

### RT-06 — Camadas: `z-[35]` fica **acima** dos menus do topo, não abaixo
- **Gravidade:** média
- **Onde:** §5.1 (`Coachmark`: "acima do topo e da barra de baixo (z-30) e abaixo da gaveta, dos menus (z-40)").
- **Problema:**
  - O topo é `sticky z-30` com `backdrop-blur` (`Topbar.jsx:13`), o que cria um contexto de empilhamento próprio. O menu do usuário (`UserMenu.jsx:71`, z-40) e o painel de som (`SoundToggle.jsx:91`, z-50) ficam **dentro** dele e, na página, valem como z-30. Um balão com `z-[35]` é desenhado por cima deles.
  - O alvo do T-01(a) é "+ New idea", vizinho do avatar. O balão logo abaixo dele cobre justamente o menu onde ficam "Getting started", "Restart tour" e "Sign out".
  - O `CycleFilterPopover` (z-20, `Cycle/Filters/CycleFilterPopover.jsx:39`) também fica por baixo do balão.
  - No desktop, quando o alvo rola para baixo do topo fixo, o balão (z-35) passa a ser desenhado por cima do topo.
- **Correção sugerida:**
  - Usar `z-[25]` para o balão. Ele não se sobrepõe à barra de baixo, porque fica acima dela, e o balão do T-01(a) nasce abaixo do topo.
  - Ou esconder o balão enquanto houver menu ou popover com `aria-expanded="true"`.
  - Em ambos os casos, esconder ou fixar o balão quando o alvo sai da tela (`IntersectionObserver`), e corrigir o texto da §5.1.

### RT-07 — Contorno do alvo: contraste insuficiente em 2 das 20 combinações e conflito com o foco
- **Gravidade:** média
- **Onde:** §5.1 ("Destaque do alvo"), §6 "Claro/escuro", critério "contraste de pelo menos 3:1 nas 20 combinações".
- **Problema:**
  - **Contraste.** No modo claro, `--color-ui-accent` = accent-600 (`theme-variables.css:94`). Pelo meu cálculo (WCAG), o contorno fica abaixo de 3:1 em duas combinações; o critério de aceite da própria especificação falha nelas, e no escuro (accent-400) todas passam.

    | Tema (modo claro) | Sobre o fundo da página (240 240 236) | Sobre a superfície (250 250 248) |
    |---|---|---|
    | Yellow (202 138 4) | ≈2,6:1 | ≈2,8:1 |
    | Green (22 163 74) | ≈2,9:1 | — |

  - **Conflito com o foco.** O elemento tem um só `outline`. O `:focus-visible` global (`index.css:33-35`, accent-500 com offset de 2px) e `[data-tour-active]` disputam a mesma propriedade. Com "Go to {control}", o foco no alvo fica indistinguível do destaque, ou um dos dois some.
- **Correção sugerida:**
  - Usar `--color-ui-accent-strong`: accent-700 no claro (Yellow ≈4,3:1, Green ≈4,4:1 sobre a página) e accent-300 no escuro.
  - Usar `[data-tour-active]:not(:focus-visible)` para o anel de foco sempre vencer.
  - **Fora do escopo, mas vale avisar o dono:** o anel de foco atual (accent-500) no Yellow claro fica em ≈1,7:1. O tour vai mover o foco com frequência.

### RT-08 — Ordem dinâmica (D-07) renumera os passos no meio do tour
- **Gravidade:** média
- **Onde:** §3.1 "Sequências", D-07.
- **Problema:** se a ordem sai de `categories_exist` a cada leitura, ela muda no meio do caminho.
  - Quando o admin cria a 1ª categoria no T-06 (1º lugar), `categories_exist` vira verdadeiro e a ordem volta à fixa: o T-06 salta para o 5º lugar, e o T-01 passa de "Step 2 of 8" para "Step 1 of 8".
  - Se as categorias forem excluídas depois, a ordem vira de novo.
  - A justificativa ("O member não consegue criar categoria") não explica a ordem do admin. A razão real é o campo "Category" no formulário da ideia.
- **Correção sugerida:** ordem fixa para o admin com o T-06 primeiro (mais simples), ou ordem decidida uma vez no início do tour e guardada.

### RT-09 — Máquina de estados incompleta (reabrir depois de concluído, "Show me", precedências)
- **Gravidade:** média
- **Onde:** §2 (tabela M1–M3), §2.3, §3.1, §4.1/§4.4; regra de coerência.
- **Problema:**
  - **Depois de "Dismiss"** (`status = completed`), o menu "Getting started" deveria "mostrar de novo", mas a lista só aparece com `status ≠ completed`. A pessoa deixa de **ver** o próprio progresso, o que fere a regra de coerência.
  - **"Show me" num passo pulado:** não está dito se a marca vira `todo`. O "passo atual" também não é guardado (é sempre o 1º pendente), então depois de um F5 o tour volta a outro passo.
  - **`status = new`:** com as boas-vindas esperando um modal, a lista aparece sem "Resume" nem "Pause".
  - **"Hide this list" com o tour rodando:** não está dito se os balões continuam.
  - **Precedência:** passo pulado que depois fica feito pelos dados vira o quê?
  - **Transições do `PUT`:** quais o servidor aceita (`status = new` vindo do cliente? `completed` com passos pendentes?).
- **Correção sugerida:** uma tabela de estados × ações × o que aparece na tela, incluindo:
  - "Getting started" depois de concluído (lista só leitura com "You're all set" e "Restart tour");
  - "Show me" grava `todo` e define o passo atual (em memória, documentando o efeito do F5);
  - precedência "fato feito > marca";
  - transições permitidas no servidor (422 nas demais).

### RT-10 — Conclusão por evento (T-06, T-07, T-08) com regras diferentes
- **Gravidade:** média
- **Onde:** T-06, T-07, T-08; §5.1 (gancho no `api.js`, observar o `ThemeContext`).
- **Problema:**
  - O T-07 só conclui "depois de o passo começar"; para o T-06 e o T-08 não se diz se um `POST` feito fora do passo, com o tour pausado ou em outra aba, conta.
  - Feito em outra aba, o evento só vale para a aba que o viu.
  - **Admin de instância antiga:** as categorias já estão configuradas, mas o T-06 fica pendente, porque `category` não tem autor (`models/category.py`) e o fato não pode ser derivado. Isso também reduz o "{k} already done" das boas-vindas.
- **Correção sugerida:**
  - Regra única: **qualquer sucesso registra a marca, com o passo ativo ou não**, enquanto `status ≠ completed`.
  - No T-06, quando já existem categorias, oferecer "Keep as is" (como no T-07).
  - Para o T-07, aceitar mudanças feitas antes do passo, ou só "Keep as is", e descartar a observação do `ThemeContext` se isso simplificar.

### RT-11 — Admin com "Everyone": T-02 e T-03 podem não concluir sem nenhum aviso
- **Gravidade:** média
- **Onde:** T-02, T-03; §4.3 (fatos só do que é meu).
- **Problema:**
  - **T-02:** para o admin no "Everyone", o seletor "Idea" lista ideias livres de **todos** (`pages/Planning.jsx:160-163`). Planejar a ideia de outra pessoa não liga `has_planning`, e o passo continua aberto sem explicação. `planning` não tem autor, então o fato não tem como contar isso.
  - **T-03:** para o admin, `cycle_editable` é verdadeiro em **todo** ciclo (`services/visibility.py:70-71`).
    - O ciclo alheio tem seletor e "Add to cycle", e adicionar ali não conclui o passo.
    - O texto alternativo "This cycle belongs to someone else", que se baseia em só leitura, nunca aparece para o admin.
    - "A 1ª linha de ciclo próprio" não pode usar `can_edit`; precisa comparar `owner_user_id === user.id`.
- **Correção sugerida:**
  - No balão do admin, dizer "Pick one of your ideas" ou sugerir "Only mine" durante o T-02 e o T-03.
  - No T-03, usar o texto alternativo quando `owner_user_id ≠ user.id`, mesmo em ciclo editável.
  - Escrever a regra de "ciclo próprio".

### RT-12 — Texto de "Overdue" não segue o código
- **Gravidade:** média
- **Onde:** §0 item 10; §2.5, ponto "Overdue".
- **Problema:** o código faz `is_overdue = due_date < hoje e status ≠ "Finished"` (`services/cycle_service.py:112`), com o status calculado **só sobre os plannings visíveis** (`cycle_view`). O ciclo sem plannings é "Waiting Start" (`:44-45`), não "Finished". Consequências:
  - um ciclo vazio com a data final passada **é** "Overdue";
  - "remove them from the cycle" (todos) **não** tira o "Overdue";
  - o selo pode diferir entre pessoas;
  - para quem vê o ciclo em modo só leitura, "move the end date" é impossível.
- **Correção sugerida:** texto próximo de "The end date has passed and not every planning in this cycle is completed or cancelled (an empty cycle counts too). Complete or cancel them, or move the end date.":
  - sem "move the end date" para quem só lê;
  - com "Counts only the plannings you can see." quando `hidden_plannings > 0`.

### RT-13 — Celular: teclado virtual e ponte que fica na tela
- **Gravidade:** média
- **Onde:** §3.1 "Ponte" e "Celular", §6 "Abaixo de 768px"; T-01(b), T-02(b), T-05(c).
- **Problema:**
  - **Teclado.** O campo "Name" abre com `autoFocus` (`Ideas/IdeaFormPanel.jsx:88`). Com o teclado virtual aberto, um balão `fixed` embaixo (relativo à *layout viewport*) pode cobrir o campo ou ficar escondido atrás do teclado, conforme o navegador. Nenhum cenário trata isso.
  - **Ponte.** Ela aparece em toda tela fora da rota, enquanto `running`, e ocupa até 45vh acima da barra. O `main` só reserva `pb-24` para a barra (`layouts/MainLayout.jsx:34`), então os últimos itens das listas podem ficar inalcançáveis sob o balão.
  - **Número fixo.** O `52px` da fórmula repete um valor interno da `MobileTabBar`.
- **Correção sugerida:**
  - Abaixo de 768px, recolher o balão para uma faixa de uma linha ("Show tip") enquanto houver campo de texto com foco, ou usar `visualViewport`.
  - Acrescentar espaço embaixo da página igual à altura do balão (ResizeObserver).
  - Pôr a altura da barra numa variável CSS compartilhada.
  - Testar num celular ou emulador real.

### RT-14 — Persistência: corrida no 1º `PUT`, mesclagem não atômica e aba desatualizada
- **Gravidade:** média
- **Onde:** §4.2, §4.4 ("mescla por chave"), §4.7; critério "duas abas".
- **Problema:**
  - "A linha é criada no primeiro `PUT`": duas abas no 1º acesso geram dois `INSERT`, e um deles cai em violação de PK (500).
  - Mesclar em Python (ler, mudar, gravar) perde marcas sob concorrência. O critério de aceite passa em sequência, mas não em paralelo.
  - A aba A não fica sabendo do que a aba B fez: mostra balões de passos já feitos, ou um tour que B pausou.
  - Os testes criam o banco com `Base.metadata.create_all` (`tests/conftest.py:81-82`), não com o Alembic. Se o `ondelete="CASCADE"` e o `CHECK` estiverem só na migração, o teste da cascata passa em produção e falha nos testes, ou o contrário.
  - `anonymize` e `delete_user` usam `db.delete(user)` (`services/user_service.py:380, 405`). Um `relationship` sem `passive_deletes=True` faria o ORM tentar anular a FK, que aqui é a PK.
- **Correção sugerida:**
  - `INSERT … ON CONFLICT (user_id) DO UPDATE`, com mesclagem no SQL: `steps = (steps || :set) - :unset`.
  - Reler o estado em `visibilitychange`/`focus`.
  - FK, `CHECK` e padrões iguais no modelo e na migração; sem `relationship`, ou com `passive_deletes=True`.
  - `updated_at` gravado no service.

### RT-15 — Critérios de aceite: contradições e lacunas
- **Gravidade:** média
- **Onde:** §7.
- **Problema:**
  - **Três critérios não podem passar como estão:** T-05 / total 5 (RT-02), "Tab circula" (RT-01) e contraste 3:1 com o token escolhido (RT-07).
  - **Faltam critérios para:**
    - conclusão do T-03 e textos alternativos;
    - T-06 (`POST` e `PUT`), T-07 ("Keep as is" e mudança de tema), T-09;
    - "Restart tour" (limpa as marcas; os fatos continuam "Done");
    - "Hide this list" e o menu depois de "Dismiss";
    - mudança de papel; fatos que voltam atrás;
    - o balão no celular acima da barra, sem cobrir o campo com foco;
    - `PUT` que falha e é reenviado; `GET` que falha (o app segue sem tour);
    - sessão expirando com balão aberto; escopo do Esc.
  - "Duas abas" precisa virar um teste concreto: dois `PUT` simultâneos e as duas marcas guardadas.
- **Correção sugerida:** acrescentar esses critérios em Given/When/Then e ajustar os três contraditórios depois de decidir RT-01, RT-02 e RT-07.

### RT-16 — Escopo grande para um app pequeno; a estimativa está baixa
- **Gravidade:** média
- **Onde:** §5.1 ("500 a 700 linhas"), §5.2, D-04, D-11.
- **Problema:** o pacote soma muitas peças:
  - 9 passos, com 1 a 3 balões e textos alternativos cada;
  - pontes em toda tela e balão desenhado dentro de diálogos;
  - ordem dinâmica e 3 tipos de conclusão (fato, evento de API, evento de tema);
  - gancho no `api.js`, posicionamento próprio (virar para cima, bordas, resize, scroll, modo celular) e `MutationObserver` com espera de 5 s;
  - 8 estados vazios, 5 (?), `data-tour` em cerca de 20 arquivos e fixtures de auditoria.

  Um número realista fica entre 1.200 e 2.000 linhas de frontend, mais testes. A comparação com bibliotecas está correta (componentes próprios continuam a escolha certa por causa da CSP, do foco e do visual), mas "posicionar um balão é pouco código" subestima o RT-01, o RT-06 e o RT-13, que valem para a solução própria também. `tour_version` e `welcome_seen_at` não são necessários agora: `status ≠ new` já indica boas-vindas vistas.
- **Correção sugerida — uma v1 menor:**
  - **Fica na v1:**
    - backend (tabela + `GET/PUT`, que são baratos e se justificam pelo computador compartilhado);
    - boas-vindas;
    - lista "Getting started" movida pelos fatos (com a trava do RT-02);
    - "Show me" que leva à rota e mostra **um** balão em alvos de página, sem balão dentro de diálogos (o T-05 diz "Open an idea → Edit → Category" na própria lista);
    - estados vazios de Ideas, Planning, Cycles e da tela do ciclo;
    - (?) só na escala, na régua e em "Overdue".
  - **Fica para a v2:** balão em diálogo, T-04 com 3 balões, ordem dinâmica, conclusão por evento de tema, pontes automáticas em toda tela, (?) de plannings ocultos e do "Only mine", `tour_version`.

  É a opção (b) do D-04, ampliada.

### RT-17 — `HelpTip` "logo abaixo do botão no DOM" não cabe nos lugares escolhidos
- **Gravidade:** baixa
- **Onde:** §2.5, §6 "Botão (?)".
- **Problema:** os pontos escolhidos não comportam um texto logo depois do botão:
  - **escala:** o título "From draft to shipped" é um `h3.panel-title` com `display:flex` e um link no fim (`Dashboard/StageFunnelCard.jsx:7-11`, `index.css:172`);
  - **"Overdue":** o selo fica dentro de um `<p>` flex (`Cycle/CycleDetailPage.jsx:337-346`);
  - **`ScopeToggle`:** é uma linha flex.

  Pôr o texto logo depois do botão deixaria um `<div>` dentro de `<h3>`/`<p>` (HTML inválido), ou o texto entraria no nome acessível do título; também empurraria linhas flex em 320px.
- **Correção sugerida:** `HelpTip` em duas partes — o gatilho no título e o painel como irmão logo depois do título ou da linha (`aria-controls`) — ou um painel posicionado não modal com a mesma semântica de *disclosure*. Conferir em 320px.

### RT-18 — Textos que repetem o que já está na tela
- **Gravidade:** baixa
- **Onde:** §2.5 "{n} planning(s) you can't see"; §2.4 Categories (member) e tela do ciclo.
- **Problema:**
  - **Plannings ocultos.** O (?) repete o texto já visível sob o bloco tracejado (`CycleDetailPage.jsx:462-466`), a nota do cabeçalho "Counts only the plannings you can see." e o "They are not deleted: their owners keep them." do diálogo de remoção.
  - **Categories (member).** O acréscimo "Only admins can add them." repete a nota que já fica no topo do painel (`CategoriesPanel.jsx:34, 138-142`).
  - **Seletor vazio do ciclo.** "Completed or cancelled plannings can't join a cycle." fica logo acima de "Shipped and archived plannings can't be added to a cycle." (`CycleDetailPage.jsx:554-556`): a mesma regra com outro vocabulário.
- **Correção sugerida:** tirar o (?) de plannings ocultos e o acréscimo do member; no ciclo, usar o vocabulário de estágios (Shipped/Archived) e não repetir a regra.

### RT-19 — Pequenas imprecisões nos textos e na §4.7
- **Gravidade:** baixa
- **Onde:** T-04(a), §2.5 (escala e "Only mine"), T-03(c), "Alvo ausente" do T-03, §4.7.
- **Problema:**
  - **Funil.** Ele exclui ideias com planning cancelado, que viram "Archived" (`utils/dashboardMetrics.js:84`). "each active idea sits in one stage" não é exato, e o (?) da escala omite "Archived", que aparece nas abas de Ideas e Planning.
  - **"Only mine … and your cycles".** O `cycle_clause` também inclui ciclos alheios que contêm plannings seus (`visibility.py:80-85`).
  - **T-03(c).** "you can use the cycle's end date" só vale quando o ciclo tem data final, que é opcional.
  - **"o próprio formulário já explica".** O `CycleFormModal` não marca nome e início como obrigatórios; o erro só aparece depois de enviar.
  - **§4.7.** Ao entrar com outra conta, o `SessionExpiredModal` já recarrega a página (`window.location.assign("/dashboard")`, `:50-52`). Já a mesma conta, entrando de novo depois de um 401 no `GET` do tour, não relê o estado (a limitação conhecida da 1C).
- **Correção sugerida:**
  - acrescentar "Archived: the planning was cancelled; it leaves the funnel";
  - "cycles you own or that include your plannings";
  - condicionar o texto do T-03(c) à data final;
  - ajustar a frase do formulário;
  - reler o tour quando `sessionExpired` passa de verdadeiro para falso.

### RT-20 — `aria-describedby` no alvo apaga dicas existentes e não vale em contêineres
- **Gravidade:** baixa
- **Onde:** §6 ("o alvo recebe `aria-describedby`"), §3.1 ("Go to {control}").
- **Problema:**
  - Para o member, os seletores "Category" e "Owner" já têm `aria-describedby` com as frases de trava (`IdeaFormPanel.jsx:124,143`; `IdeaDetailPanel.jsx:301,320`). Substituir o atributo apaga essas explicações.
  - Vários alvos são contêineres não focáveis — `stage-funnel`, `energy`, `next-deliveries`, `appearance`, `owners`, `planning-checklist` —, onde o atributo não é lido e "Go to" não consegue pôr o foco.
- **Correção sugerida:**
  - Acrescentar o id ao valor existente e restaurar o valor original ao sair.
  - Em contêiner, apontar "Go to" para o 1º controle (por exemplo, o 1º rádio de "Accent color") ou usar `tabindex="-1"` temporário.

### RT-21 — Estados vazios: casos que faltam
- **Gravidade:** baixa
- **Onde:** §2.4; T-05 "Alvo ausente".
- **Problema:**
  - **Admin em "Only mine"** sem ideias próprias vê "No ideas yet" mesmo havendo ideias de outros. O mesmo vale para Planning e Cycles.
  - **Aba de estágio diferente de "All"** (Ideas): ela não conta em `activeCount`, e "Clear filters" (`resetFilters`) não volta a aba.
  - **"Só ideias inativas".** O filtro padrão `active = "true"` não conta como filtro. A detecção precisa ser explícita (`ideas.length > 0 && ideas.every(i => !i.is_active)`), e "Clear filters to see your ideas" (T-05) não resolveria esse caso.
- **Correção sugerida:**
  - variante "You have no ideas yet. Switch Show to Everyone to see everyone's." no "Only mine";
  - "No ideas in this stage" + voltar para "All";
  - escrever a regra de detecção;
  - no T-05, usar o texto de "Show inactive".

### RT-22 — Situações de conta não cobertas
- **Gravidade:** baixa
- **Onde:** §3.3 (mudança de papel), §4.6, §4.7.
- **Problema:**
  - **Promoção de member a admin.** Com `completed`, os passos T-06, T-08 e T-09 nunca aparecem; sem `completed`, aparecem como pendentes. Não está decidido.
  - **Papel desatualizado no frontend.** O papel só se atualiza com o `/auth/me` (carregar a página), então o frontend pode mostrar passos de admin a quem virou member.
  - **Desativado e reativado:** não está dito que o progresso fica guardado.
  - **Member com ideias antigas** (`legacy_ideas_pending`, UC-15): o T-01 pede a "first idea" enquanto as ideias antigas aguardam atribuição.
  - **Admin de instância antiga:** ciclos "Unassigned" deixam `owns_cycle` falso (tudo bem, "Assign old cycles" é não-objetivo, mas vale dizer).
- **Correção sugerida:**
  - Decidir a promoção (sugestão: não reabre; "Restart tour" resolve).
  - Devolver `role` no `GET /auth/me/onboarding` ou calcular os passos no servidor.
  - Uma frase para desativação e reativação.
  - Uma linha no T-01 quando `legacy_ideas_pending` for verdadeiro.
- **Conferido e correto:** conta anonimizada ou excluída apaga a linha por cascata (`db.delete(user)` nas duas rotas).

### RT-23 — Rotas e gancho do `api.js`: detalhes de implementação
- **Gravidade:** baixa
- **Onde:** §4.4 ("router `/auth` atual, que já exige sessão"), §5.1 (`OnboardingContext`), §9.3 (`services/api.js`).
- **Problema:**
  - **Sessão.** O router `/auth` só tem `csrf_protect` (`routes/auth.py:31`), que nem age em `GET` (`auth_deps.py:57`). A sessão é exigida rota a rota (`Depends(current_user)`). Esquecer isso deixa o `GET` aberto.
  - **Gancho sem filtro.** Ele causaria laço no próprio `PUT` do tour e releituras em `/auth/*`, e dispararia a cada campo salvo sozinho na gaveta e a cada marcação do checklist.
- **Correção sugerida:**
  - `Depends(current_user)` explícito nas duas rotas, com teste de 401.
  - O gancho ignora `GET`, `/auth/*` e `/auth/me/onboarding`, junta chamadas próximas (*debounce*) e para quando `status = completed`.
  - Registrar que um 401 nessa rota abre o modal de sessão, o que é o comportamento desejado.

### RT-24 — Visual novo sem prévia e ícones contra a CSP
- **Gravidade:** baixa
- **Onde:** D-11, §5.1 ("um ícone" por item da lista), §0 item 11; `HANDOFF.md` §1.4.
- **Problema:**
  - **Prévia.** O D-11 mostra ao dono só os estados vazios e os (?). O balão, o contorno do alvo e o painel "Getting started" também são visual novo (regra §1.4).
  - **CSP.** Se os ícones forem arquivos `.svg` importados, o Vite embute os menores de 4 KB como `data:` URI, e isso será bloqueado pelo `default-src 'self'` da fase 1D.
- **Correção sugerida:** incluir balão, contorno e lista na prévia ao dono (por exemplo, como estados na auditoria de responsividade) e usar SVG inline em JSX, como já fazem `navigationItems.js` e a `MobileTabBar`.

---

## O que está bom
- **A §0 confere com o código:**
  - `last_login_at` gravado no login e no convite (`auth_service.py:455, 522`);
  - criar ideia ou planning chama `goBack()`, e criar ciclo mantém a lista;
  - os textos vazios atuais estão corretos;
  - camadas z-40, z-50, z-60 e z-70; `CycleRow` como `<Link>`; `UserMenu` no topo em todos os tamanhos;
  - CSP ainda inativa no `nginx.conf`; 4 dependências; 154 testes e 19/19 na 1B/1C.
- **O tour nunca cria dados:**
  - pede uma ideia real (ideias não se excluem);
  - "Got it" no convite, para não criar conta só para o tour;
  - nenhum passo induz dado de teste.
- **Os fatos são derivados com `mine_idea_clause`, mesmo para o admin.** Não há rota para ler o tour de outra pessoa, nada vaza entre usuários (`categories_exist` é público para todos), e a cascata cobre exclusão e anonimização (conferido).
- **O progresso fica no backend por conta.** O argumento do computador compartilhado e do modo privado é correto, e a aparência continua por dispositivo, como manda o `CASOS_DE_USO.md`.
- **D-02 (não prender o foco no balão) é sólida:** o passo exige o controle real. Fica condicionada ao RT-01, RT-04 e RT-05.
- **Movimento e CSP:** sem animação nem escurecimento; `scrollIntoView` com `behavior: "auto"`, que respeita a regra global de `prefers-reduced-motion`; largura em `rem`, que cresce com "Extra large"; estilos por CSSOM e classes compiladas, compatíveis com a CSP.
- **Escolhas de lugar e de mecanismo:**
  - o (?) fora do `CycleRow` (botão dentro de link);
  - o tour reaberto pelo menu do usuário, sem novo ícone no topo de 320px;
  - pontes em vez de navegação automática;
  - componentes próprios em vez de biblioteca.
- **Testes:** `computeSteps` como função pura testável com o `node --test` que o projeto já usa.
- **Pré-requisitos e ambiente:** dependência da 1B/1C, `alembic heads` e conflito de containers e portas bem levantados na §9.1.

## Recomendação final
**Precisa de ajustes antes de planejar.**
1. Resolver os dois achados altos:
   - como o balão entra num diálogo (RT-01; recomendo o encaixe `<TourSlot />`);
   - as regras de conclusão e contagem (RT-02).
2. Fechar a máquina de estados e a conclusão por evento (RT-08, RT-09, RT-10).
3. Corrigir o desenho de camadas, contraste, Esc e teclado (RT-04 a RT-07) e as boas-vindas (RT-03).
4. **Escolher o escopo da v1 (RT-16).** Com a v1 menor, boa parte dos riscos (RT-01, RT-08, RT-10, RT-13) sai do caminho.

Os demais achados (textos, estados vazios, detalhes de rota e de persistência) podem ser resolvidos no próprio plano de implementação.
