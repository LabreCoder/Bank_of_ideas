# Etapa 2 — Proposta de nova direção visual

> Status: **proposta para análise do usuário — nada aprovado, nada implementado.**
> Autor: sessão do VS Code, 2026-11-24. Complementa o "Banco de ideias de design" (HANDOFF §4.3, sessão do Claude Desktop).

---

## 1. A tese: uma ideia é algo que amadurece

O Bank of Ideas é um funil: **ideia → planning → ciclo → entrega**. Hoje a interface não mostra isso. Ela mostra listas de cards parecidos, com cores para tudo:
- 6 cores de status de planning;
- 2 cores de status de ideia;
- cores de categoria;
- 10 temas de destaque.

Cor virou ruído.

A proposta é **uma linguagem visual única para o estágio de maturidade**, usada em todo lugar (card, detalhe, dashboard, calendário, ciclo). As 11 ideias da outra sessão funcionam melhor como aplicações dessa linguagem do que como recursos soltos.

### Escala de maturidade (derivada dos dados que já existem, sem backend)

| Estágio | Regra (dados atuais) | Forma visual |
|---|---|---|
| **Rascunho** | ideia `Free` (sem planning) | contorno tracejado, fundo vazio |
| **Em forma** | planning `Not Started` / `Under Review` | contorno sólido fino |
| **Em execução** | planning `Started` / `In Development` | fundo suave na cor do tema + contorno |
| **Entregue** | planning `Completed` | preenchido + ✓ |
| *Arquivada* | planning `Cancelled` ou ideia inativa | esmaecida, sem destaque |

O estágio é comunicado por **forma + rótulo + ícone**, nunca só por cor (WCAG 1.4.1). Por isso funciona igual nos 10 temas e nos modos claro e escuro.

### Papéis de cor (regra para o design system)
- **Cor do tema (accent):** só ação principal, seleção e estágio "em execução".
- **Cor da categoria:** só um ponto ou etiqueta pequena, nunca o fundo do card.
- **Cores semânticas:** só alertas. Vermelho para atrasado, âmbar para "vence em breve".
- Os 6 badges coloridos de status de planning dão lugar ao **indicador de estágio**, com o status exato em texto.

---

## 2. Fundação visual: três variações da mesma tese

Todas mantêm a arquitetura de tokens atual (`theme-variables.css`, temas em runtime) e os componentes de `components/ui/`. A diferença está em tipografia, superfícies e densidade.

| | A. Caderno de trabalho *(recomendada)* | B. Painel calmo | C. Papel |
|---|---|---|---|
| Sensação | Ferramenta pessoal, organizada, com personalidade discreta | Neutra, densa, "Linear/Notion" | Quente, editorial, "caderno de ideias" |
| Tipografia | Sans legível no corpo; números/datas em mono | Uma sans só, títulos pequenos | Serifa só nos títulos de página |
| Superfícies | Bordas finas, quase sem sombra, cantos 8px | Sem sombra, divisórias em vez de cards | Fundo off-white/grafite, sombra de papel |
| Densidade | Média | Alta | Baixa |
| Risco | Pouco | Ficar genérico | Lembrar o UX01 (serifa) — usar com muita moderação |

Princípios comuns, aprendidos com a rejeição do UX01: **sem brilhos, sem gradiente em texto, sem botões-pílula com glow, sem animação contínua, títulos de página contidos.**

Fontes self-hosted (sem Google Fonts em runtime).

---

## 3. Elementos-assinatura: curadoria das 11 ideias

### Entram na Etapa 2 (só frontend, reaproveitam peças existentes)
| # | Ideia | Como encaixa | Peça existente |
|---|---|---|---|
| 1 | Ideias que amadurecem | É a própria escala de maturidade aplicada ao card | `IdeaCard`, `PlanningCard` |
| — | **Indicador de estágio** *(novo)* | Um componente `StageIndicator` em `ui/` (4 segmentos + rótulo), o mesmo no card, no cabeçalho do detalhe e no funil do Dashboard | `StageFunnelCard` |
| 5 | Mosaico de energia | "Where your energy goes": 1 quadradinho por ideia, cor da categoria e **forma do estágio**. Com tabela alternativa para leitor de tela | `CategoryBalanceCard` |
| 6 | Calendário de intensidade | Generaliza o que o mês já faz (`bg-accent-200` para 1 entrega) numa escala de 4 tons `accent-*` | `CalendarMonthView` |
| 10 | Anel do ciclo na topbar | "Q4 Sprint · 65% · 6 dias", clicável, oculto no celular | `CycleProgressRing` |
| 11 | Vazio que convida | Estados vazios com 2–3 sugestões clicáveis | telas de lista |
| 2 | Linha do tempo (versão parcial) | No detalhe: criada → planning criado → início → entrega. Sem a data de entrada no ciclo, que não existe no banco | `IdeaDetailPanel` |

### Ficam para uma Etapa 3 (são funcionalidades e precisam de backend ou de decisão de produto)
| # | Ideia | Por quê |
|---|---|---|
| 3 | Ideias esquecidas | O banco não tem `updated_at` ou registro de atividade. "Parada há 41 dias" seria um número inventado |
| 9 | Revisão semanal | Precisa de histórico de mudança de status ("2 avançaram") |
| 4 | Captura em um gesto | `owner_id` é obrigatório no backend. Exige um dono padrão (o último usado, por exemplo). Dá para fazer, mas é recurso, não visual |
| 7 | Modo foco | Recurso de fluxo, ótimo, mas independente do visual |
| 8 | Constelação | Precisa de tabela de relação entre ideias |

---

## 4. Como montar: sequência de entregas

Cada passo é pequeno, validado por você nas telas, com a auditoria de responsividade (`docs/redesign/responsive-audit/`), build e testes. Commit só quando você pedir.

1. **2.0 Protótipo estático:** Dashboard e lista de Ideas em HTML, nos modos claro e escuro, com a escala de maturidade aplicada nas variações A/B/C. Você escolhe uma variação, ou uma mistura explícita. **Nada no código do app muda aqui.**
2. **2.1 Tokens:**
   - escala tipográfica;
   - fontes self-hosted;
   - superfícies, raio e sombra;
   - tokens de estágio (`--stage-*`);
   - curadoria dos 10 temas, já que amarelo e stone são os mais frágeis em contraste.
3. **2.2 Componentes:**
   - `StageIndicator`;
   - variantes de estágio no `Card`;
   - substituição dos badges de status;
   - correção do rodapé do `PlanningCard` (pendência do HANDOFF §4.1);
   - decisão sobre os alvos de toque de 44px.
4. **2.3 Páginas, nesta ordem:**
   1. Ideas;
   2. Planning;
   3. Dashboard (funil, mosaico, calendário de intensidade);
   4. Cycles;
   5. Settings;
   6. estados vazios.
5. **2.4 Topbar:** anel do ciclo ativo; decisão sobre a animação `fade-in`.
6. **2.5 Revisão final:**
   - contraste nas 20 combinações tema × modo;
   - teclado;
   - leitor de tela no mosaico e no calendário;
   - auditoria completa de 320 a 1920px.

**Etapa 3 (depois):** `updated_at` e registro de atividade no backend, que destravam as ideias esquecidas e a revisão semanal; captura rápida; modo foco; relações entre ideias.

---

## 5. Decisões que preciso de você

1. A tese da **escala de maturidade** faz sentido como eixo da Etapa 2?
2. Variação **A, B ou C** (ou ver o protótipo 2.0 antes de decidir)?
3. Concorda em mover as ideias #3, #4, #7, #8 e #9 para uma Etapa 3?
4. Os nomes dos estágios ficam em inglês na interface (Draft / Shaping / In progress / Shipped), como o resto do app?
