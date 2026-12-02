# Plano — tour de boas-vindas, "Getting started" e ajuda

> Status: **2026-12-01 — o usuário pediu para executar ("pode executar… deixar numa branch separada") e apontar depois o que não concordar: valem as 7 recomendações da seção 4 (v1 menor). Implementação em andamento na `arch/v3-tour`.** Branch `arch/v3-tour` (worktree em `..\Bank_of_ideas-tour`), criada em 2026-12-01 a partir da `arch/v3` (`3e61126`).
> Base: `ESPECIFICACAO_TOUR.md` (escrita por um agente; 6 passos para member, 8 para admin, 11 decisões) e `REVISAO_TOUR.md` (revisor independente; 24 achados: 2 altos, 14 médios e 8 baixos).
> Interface em **inglês**, visual atual (componentes de `components/ui/`), sem animação contínua.

---

## 1. A ideia em uma frase
Quem entra pela primeira vez recebe as boas-vindas e uma lista curta de **primeiros passos que se marcam sozinhos quando a pessoa faz a coisa de verdade** (criar a ideia, o planning, o ciclo…). Cada item tem "Show me", que leva à tela certa e aponta o botão.

## 2. Recomendação: começar por uma v1 menor
O revisor mostrou que o pacote completo da especificação (balões dentro de gavetas e modais, ordem que muda conforme os dados, 3 tipos de conclusão, pontes em toda tela) dá de **1.200 a 2.000 linhas** e concentra os riscos mais sérios. A v1 abaixo entrega o essencial e **elimina os dois achados graves**.

| | **v1 (recomendada)** | v2 (depois, se a v1 agradar) |
|---|---|---|
| Boas-vindas no 1º acesso | ✅ "Take the tour" / "Skip for now" | — |
| Lista "Getting started" | ✅ no Dashboard, marcada pelo que já existe no banco | — |
| "Show me" | ✅ leva à tela e mostra **um** balão apontando um botão **da página** | balão dentro de gaveta/modal |
| Passos | ✅ member: ideia, planning, ciclo, ler o Dashboard, categoria numa ideia, aparência · admin: + criar categoria, convidar pessoa, owners | passos extras (calendário, filtros) |
| Estados vazios que ensinam | ✅ Ideas, Planning, Cycles e tela do ciclo | demais telas |
| Ajuda (?) | ✅ escala de maturidade, régua do ciclo, "Overdue" | plannings ocultos, "Only mine" |
| Progresso salvo por conta (backend) | ✅ tabela `user_onboarding` + `GET/PUT /auth/me/onboarding` | — |
| Reabrir | ✅ menu do usuário: "Getting started" e "Restart tour" | — |

## 3. Como a v1 resolve os achados graves e os principais médios
- **RT-01 (alto), foco preso:** o balão entraria na gaveta, mas o Tab sairia dela. A v1 **não desenha balão dentro de gaveta ou modal**. O passo "categoria numa ideia" diz na própria lista "Open an idea → Edit → Category".
- **RT-02 (alto), tour que nunca termina e itens que reabrem:**
  - um passo, quando visto feito, **fica feito**: o "Done" é gravado e não volta se a pessoa depois apagar o planning;
  - cada passo pode ser pulado sozinho ("Skip this step");
  - passo que depende de outro mostra o que falta ("Create an idea first") com link, em vez de travar;
  - o total é contado na hora, não fixo no texto.
- **RT-03, boas-vindas em 320px:** componente próprio de boas-vindas, com rolagem interna e botões que quebram linha. O `ConfirmDialog` não muda.
- **RT-04 a RT-07, Esc, teclado, camadas e contraste:**
  - o Esc fecha só o balão, não pausa o tour;
  - o balão fica abaixo do topo e dos menus;
  - o contorno usa `ui-accent-strong` e não briga com o foco do teclado.
- **RT-11, admin em "Only mine":** o tour usa sempre os dados **do próprio admin** ("Only mine"), com uma frase explicando.
- **RT-14, duas abas abertas:** a gravação no banco usa `INSERT … ON CONFLICT`, e a tela relê o progresso ao voltar a ficar visível.
- **Os demais achados** (textos, estados vazios que faltavam, detalhes de rota) são ajustes no próprio desenvolvimento. A especificação será atualizada com a tabela de rastreabilidade, como no login.

## 4. Decisões para você (recomendação primeiro)

| # | Pergunta | Recomendação |
|---|---|---|
| 1 (RT-16) | Escopo | **v1 menor** (seção 2) |
| 2 (D-01) | O tour é obrigatório? | **Opcional:** "Take the tour" / "Skip for now" |
| 3 (D-05) | Depois de "Skip for now", a lista continua no Dashboard? | **Sim**, até concluir ou "Hide this list" |
| 4 (D-03) | Onde reabrir? | **Menu do usuário** ("Getting started", "Restart tour") |
| 5 (D-09) | Quem já tem conta quando o tour for lançado | **Vê as boas-vindas uma vez**, com o que já fez marcado como feito |
| 6 (D-02) | Foco preso no balão? | **Não**: só nas boas-vindas. Preso no balão, a pessoa não alcança o botão que o passo pede |
| 7 | Como testar o tour no Docker sem atrapalhar a pasta principal | **Uma pasta por vez:** quando for testar o tour, desligo o app da pasta principal e ligo o da pasta `-tour`, com o **mesmo banco** (seus dados e contas). Alternativa: outro conjunto de containers com portas próprias e banco vazio |

## 5. Ordem de trabalho
0. **Pré-requisito, só com o seu pedido:**
   - você valida e manda commitar o login (1B + 1C) na `arch/v3`;
   - eu trago esse commit para a `arch/v3-tour` (merge local).

   Sem isso, o tour não tem o `AuthContext`, o menu do usuário nem as rotas `/auth/*`.
1. **Backend:**
   - migração `0005_onboarding` (tabela `user_onboarding`, uma linha por conta, apagada junto com a conta);
   - `GET/PUT /auth/me/onboarding`, com os "fatos" calculados a partir dos dados visíveis da própria pessoa;
   - testes.
2. **Frontend base:** `OnboardingContext`, boas-vindas, lista "Getting started", balão de página e (?).
3. **Passos, estados vazios e (?)** nas telas (atributos `data-tour` e botões).
4. **Verificação:**
   - build e testes;
   - auditoria de responsividade com os estados do tour;
   - `coherence-auditor`, porque o progresso precisa poder ser visto, refeito e zerado;
   - revisão independente;
   - teste prático no navegador com você.

## 6. Arquivos existentes que a v1 toca (aviso antes)
- **Backend:** `models/__init__.py` e `routes/auth.py` (2 rotas novas).
- **Frontend:**
  - `layouts/MainLayout.jsx`, `components/auth/UserMenu.jsx` (2 itens) e `components/ui/index.js`;
  - `pages/Dashboard.jsx`, `Ideas.jsx`, `Planning.jsx` e `Cycles.jsx` (lista, estados vazios, `data-tour`);
  - `Dashboard/StageFunnelCard.jsx` e `Cycle/CycleDetailPage.jsx` (os (?));
  - `Settings/ThemePanel.jsx`, `CategoriesPanel.jsx`, `UsersPanel.jsx` e `OwnersPanel.jsx` (só `data-tour`).
- **Ferramenta:** `docs/redesign/responsive-audit/*`.

Nada fora dessa lista sem avisar.

## 7. Execução da v1 (2026-12-01, sessão do Claude Desktop)

**Pré-requisito:** o login 1B + 1C foi commitado na `arch/v3` (`8edd5c2` backend, `603d8da` frontend) e trazido para a `arch/v3-tour` por fast-forward.

**Backend:**
- `models/onboarding.py` e migração `0005_onboarding` (tabela `user_onboarding`, apagada junto com a conta);
- `services/onboarding_service.py`, com os fatos calculados só sobre os dados da própria pessoa e o "done" fixo quando o fato é visto;
- `schemas/onboarding.py`;
- `GET/PUT /auth/me/onboarding` em `routes/auth.py`;
- `tests/test_onboarding.py`: 14 testes, incluindo passos que não reabrem, isolamento entre contas, cascata e duas abas ao mesmo tempo. **168 testes passando.**

**Frontend:**
- `context/OnboardingContext.jsx` e `services/onboarding.js`;
- `components/onboarding/`: `steps.js` (textos, telas e alvos), `WelcomeDialog`, `GettingStarted`, `Coachmark` (balão e ponte) e `HelpTip`;
- menu do usuário com "Getting started" e "Restart tour";
- `api.js` avisa o tour depois de cada criação ou edição;
- alvos `data-tour`, estados vazios (Ideas, Planning, Cycles, ciclo) e 3 (?) (estágios, régua do ciclo, "Overdue").

**Verificação:**
- **Teste prático na prévia (http://localhost:5174, banco próprio):**
  - as boas-vindas reconhecem 3 passos já feitos por um owner com dados;
  - a ponte "Let's go" leva à tela do passo e o balão aponta o alvo;
  - o passo do ciclo conclui sozinho;
  - "Got it" avança;
  - trocar a cor de destaque conclui o passo de aparência;
  - "Pause tour" e "Restart tour" funcionam.
- **Revisão independente do código:** 1 achado alto, 6 médios e 6 baixos. Corrigidos:
  - passo bloqueado pode ser pulado na lista (o tour sempre termina);
  - "Getting started" funciona depois de "Dismiss";
  - Esc e ✕ fecham só o balão e devolvem o foco;
  - o tour relê ao trocar de `?tab=` e depois de cada criação ou edição;
  - o passo do ciclo vale dentro de `/cycle/:id` ("Add to cycle");
  - celular: balão com altura máxima e espaço reservado no fim da página;
  - leitura travada recarrega a linha (`populate_existing`);
  - cadeia de passos bloqueados;
  - respostas fora de ordem são descartadas;
  - o (?) fica dentro da tela e abre para cima perto do pé;
  - o texto de "Overdue" muda para quem só lê o ciclo;
  - frase para o admin: "The tour counts your own work…".
- **Não corrigido (baixo):**
  - o (?) dentro do título entra no nome acessível da seção;
  - a busca do alvo desiste em 3 s em página muito lenta (mostra uma dica);
  - se gravar o passo T-07 falhar, a troca de tema não é reenviada.
- **Ficaram para a v2 (seção 2):** balão dentro de gaveta/modal, ordem dinâmica dos passos, demais estados vazios e (?).
