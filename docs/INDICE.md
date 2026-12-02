# Índice da documentação — Bank of Ideas

> Onde ler cada coisa: casos de uso, histórias de usuário, requisitos funcionais e não funcionais, planos, revisões e o registro de cada sessão.
> Atualizado em 2026-12-01 (sessão do Claude Desktop). Todos os caminhos são relativos à raiz do repositório.
> Esta é a versão da branch `arch/v3-tour` (pasta `Bank_of_ideas-tour`), a única que tem todos os documentos. A `arch/v3` (pasta `Bank_of_ideas`) não tem a parte do tour.

---

## 1. Por onde começar
| Se você quer… | Leia |
|---|---|
| Saber o estado atual, as regras e o que vem depois | `docs/redesign/HANDOFF.md` (seções 1, 2 e 4.4; registro de sessões na seção 6) |
| Entender o login inteiro em 10 minutos | `docs/auth/PLANO_AUTH.md` (decisões na §2; fases na §4) |
| Entender o tour de boas-vindas | `docs/onboarding/PLANO_TOUR.md` |

## 2. Contas, login e perfis (branch `arch/v3`, fases 1A, 1B e 1C feitas)
| Documento | O que tem | Onde está cada tipo de requisito |
|---|---|---|
| `docs/auth/CASOS_DE_USO.md` | Especificação completa do login | **Casos de uso:** §3, UC-01 a UC-21, cada um com fase, fluxo, erros e regras.<br>**Histórias de usuário:** §4, US-01 a US-21, com critérios Given/When/Then.<br>**Requisitos funcionais:** §5, a tabela de quem vê/cria/edita/exclui o quê por papel, e os fluxos dos UCs.<br>**Requisitos não funcionais (segurança):** §6, SEC-01 a SEC-12 (hash, senha, sessão, CSRF, limites, tokens, IP, log, superfície).<br>**Decisões:** §7. **Fora de escopo:** §8. **Rastreabilidade da revisão:** §10. |
| `docs/auth/REVISAO_CASOS_DE_USO.md` | Revisão independente da especificação | 32 achados (R-01 a R-32), cada um com gravidade e correção |
| `docs/auth/PLANO_AUTH.md` | Plano em fases e as 10 decisões aceitas | §2 decisões; §3 correções obrigatórias; §4 fases, com o registro da 1A (arquivos, testes, desvios) |
| `docs/auth/PROXIMO_PASSO_1B_1C.md` | Roteiro e execução das fases 1B e 1C | §3 backend; §4 frontend (telas e textos); §8 o que foi feito, como foi verificado e o que ficou de fora |

## 3. Tour de boas-vindas, "Getting started" e ajuda (branch `arch/v3-tour`, v1 feita)
| Documento | O que tem | Onde está cada tipo de requisito |
|---|---|---|
| `docs/onboarding/TOUR_PLANEJAMENTO.md` | O pedido original | Objetivos em linguagem simples |
| `docs/onboarding/ESPECIFICACAO_TOUR.md` | Especificação completa, com tudo o que a v2 pode trazer | **Requisitos funcionais:** §2, os 5 momentos de ajuda; §3, os passos T-01 a T-09 com alvos, textos e conclusão; §4, persistência e rotas.<br>**Requisitos não funcionais:** §5, componentes próprios e o porquê (peso, CSP); §6, acessibilidade (foco, teclado, leitor de tela, movimento reduzido) e responsividade (320px, "Extra large", celular).<br>**Critérios de aceite (histórias):** §7, em Given/When/Then.<br>**Decisões:** §8. **Impacto:** §9. |
| `docs/onboarding/REVISAO_TOUR.md` | Revisão independente | 24 achados (RT-01 a RT-24); proposta da v1 no RT-16 |
| `docs/onboarding/PLANO_TOUR.md` | Plano da v1 e as 7 decisões | §2 v1 × v2; §3 como a v1 resolve a revisão; §4 decisões; §5 ordem; §6 arquivos tocados; §7 execução e verificação |
| `docs/onboarding/preview-tour.ps1` | Script que liga a prévia do tour em http://localhost:5174 | Instruções no próprio arquivo |

## 4. Redesign visual (branch `design/v2`, concluído e no `main`)
| Documento | O que tem |
|---|---|
| `docs/redesign/PLANO_REDESIGN.md` | Plano do redesign e o que a Etapa 1 fez (componentes base, acessibilidade) |
| `docs/redesign/ETAPA2_PROPOSTA.md` | Proposta da Etapa 2: escala de maturidade e as variações visuais |
| `docs/redesign/prototype/etapa2-prototipo.html` | Protótipo navegável da Etapa 2 |
| `docs/redesign/responsive-audit/` | Ferramenta de auditoria de responsividade (Playwright em Docker) |
| `.claude/agents/coherence-auditor.md`, `responsive-auditor.md` | Agentes de auditoria usados depois de cada etapa |

## 5. Resumo dos requisitos não funcionais que valem para todo o app
- **Idioma:** toda a interface em inglês.
- **Visual:** nada de estilo novo sem pedido. Usar os componentes de `frontend/src/components/ui/` e os tokens de cor.
- **Responsividade:** nenhuma página rola para o lado de 320px a 1920px, nos modos claro, escuro e com texto "Extra large" (auditoria em `docs/redesign/responsive-audit/`).
- **Acessibilidade:**
  - foco visível;
  - teclado completo (Esc fecha diálogos);
  - `prefers-reduced-motion`;
  - nomes acessíveis em botões de ícone;
  - contraste nos 10 temas × 2 modos.
- **Coerência de dados:** tudo o que o usuário escreve pode ser visto, editado e removido depois, salvo travas intencionais explicadas na tela.
- **Segurança:** SEC-01 a SEC-12 em `docs/auth/CASOS_DE_USO.md` §6.
- **Git:**
  - nunca commitar com e-mail `@biosys.com.br`;
  - nenhuma menção ao Claude como coautor;
  - commit e push só com pedido. As regras completas estão em `docs/redesign/HANDOFF.md` §1.
