# Revisão — `docs/auth/CASOS_DE_USO.md`

> Revisão independente, 2026-11-30. Afirmações sobre o estado atual conferidas em `backend/app/{models,routes,services,schemas,main.py}`, `database/schema.sql`, `database/seeds.sql`, `backend/Dockerfile`, `docker-compose*.yml`, `frontend/nginx.conf`, `frontend/vite.config.js`, `frontend/src/services/api.js` e páginas do frontend.
> Gravidade: **alta** = bloqueia o funcionamento ou quebra privacidade/regra de coerência; **média** = precisa ser decidido antes de planejar; **baixa** = ajuste de texto, detalhe ou melhoria.

---

## Achados

### Fidelidade ao código

**R-01 — alta — UC-01 (setup code), seção 0 "Produção"**
O setup code "vale até ser usado ou a API reiniciar" e é gerado "ao subir". Em produção o uvicorn roda com `--workers 2` (Dockerfile/`docker-compose.prod.yml`): cada processo executa o startup e gera **seu próprio** código em memória; o log mostra dois códigos e cada requisição cai num worker aleatório, então o código certo é recusado ~50% das vezes (e o limite de 10 tentativas/15 min do setup acaba sendo consumido). Em dev, `--reload` gera código novo a cada arquivo salvo.
**Correção:** guardar o código no banco (hash em `auth_token`, purpose `setup`, criado uma vez com `INSERT … ON CONFLICT DO NOTHING`/advisory lock) ou eliminar o fluxo web e usar só a CLI `create-admin` (ver R-27).

**R-02 — alta — Seção 0 "Ciclos", seção 5 (Cycle), D-04, UC-16**
O documento trata o caso "ciclo de outra pessoa com planning meu", mas não o inverso: **ciclo meu contendo planning que eu não vejo**. Isso acontece por caminhos que o próprio documento permite: admin "vincula qualquer planning a qualquer ciclo" (UC-16), troca de owner de uma ideia (D-01 b, UC-15) ou o admin reatribui o owner. No código atual:
- `CycleResponse.plannings` embute `PlanningResponse` completo (detalhes, checklist, `idea.owner`) → vazamento direto;
- `_compute_progress`/`_compute_cycle_status` contam todos os plannings;
- `find_planning_conflicts` (editar datas do ciclo) devolve `idea_name` de plannings alheios no 409;
- `delete_cycle` e `unbind_planning_from_cycle` desvinculam planning alheio sem aviso.
**Correção:** definir um invariante explícito ("um ciclo só contém plannings visíveis ao dono do ciclo" — e o que acontece quando deixa de valer) ou serializar/filtrar ciclos sempre pelo `visible_plannings(user)` e listar os conflitos invisíveis como "1 planning you can't see". Escrever o UC correspondente e um critério de aceite.

**R-03 — média — UC-12 "Excluir", visibilidade (Owner), D-08**
`idea.created_by` é FK para `owner` (schema.sql linha 39, sem `ON DELETE`). Depois que o owner de uma ideia muda, o owner antigo continua referenciado por `created_by`, e `delete_owner` responde 409 "still linked to one or more ideas" mesmo sem nenhuma ideia visível com aquele owner. O documento mantém a coluna "sem uso" até D-08 e promete que, ao excluir uma conta, "o owner … pode ser removido na aba Owners" — nem sempre vai poder.
**Correção:** na `0004_auth`, tornar a FK `ON DELETE SET NULL` (ou zerar `created_by` antes de excluir o owner); a condição "owner sem ideias" do UC-12 deve considerar `owner_id` **e** `created_by`.

**R-04 — média — SEC-05 (CSRF), seção 9**
"Origin precisa bater com o host ou com `CORS_ORIGINS`": o host quase nunca bate. O nginx envia `Host $host` (sem porta) enquanto o `Origin` é `http://localhost:8080`; o Vite usa `changeOrigin: true` e reescreve o Host para `api:8000`. Na prática tudo depende de `CORS_ORIGINS`, cujo padrão em produção é `http://localhost:8080,http://127.0.0.1:8080`: atrás de um proxy TLS com domínio próprio, **todo POST/PUT/DELETE (inclusive login) dá 403** até alguém lembrar de mudar a variável, e a tentação será pôr um valor frouxo.
**Correção:** uma variável explícita (`APP_ORIGIN`/`TRUSTED_ORIGINS`), usada para o check de Origin e para montar links; incluí-la na lista da seção 9 e no aviso do compose; critério de aceite "POST com Origin estranho → 403".

**R-05 — baixa — SEC-08, `frontend/nginx.conf`**
A afirmação sobre `FORWARDED_ALLOW_IPS` (padrão 127.0.0.1) está correta. Faltam dois detalhes: (a) a rede do compose não tem sub-rede fixa — o uvicorn 0.47 aceita CIDR, mas é preciso fixar `ipam.subnet` no compose ou usar `*` (seguro em produção porque a API não publica porta); (b) o nginx sobrescreve `X-Forwarded-Proto $scheme` com `http` quando o TLS termina num proxy externo, então a API nunca vê `https` (importa para montar links ou para qualquer lógica baseada em `request.url`). Usar o IP mais à direita confiável, nunca o primeiro do `X-Forwarded-For`.

**R-06 — baixa — Seção 0 "Autenticação", seção 6 "Rotas novas"**
Faltam no inventário: as rotas antigas `GET /ideas/list`, `/owner/owners`, `/planning/plannings` (aliases deprecated — o filtro precisa estar no service, não só na rota), `GET /` e, principalmente, `/docs`, `/redoc` e `/openapi.json` do FastAPI, que continuariam públicos.
**Correção:** listar explicitamente; desligar docs em produção (`docs_url=None`) ou exigir sessão. Aplicar a dependência de auth no nível do router/app, com lista de exceções.

**R-07 — baixa — UC-15, US-14**
O detalhe de ideia/planning/ciclo **não** chama `GET /ideas/{id}`: as páginas carregam a lista e fazem `ideas.find(...)` (`pages/Ideas.jsx:52`, `Cycles.jsx:93`); o item alheio simplesmente não está na lista e cai no `NotFoundMessage` atual ("Idea not found", "Planning not found"). O texto novo proposto ("We couldn't find this item…") diverge do existente. Também: as rotas reais são `/cycle/:cycleId`, não `/cycles`.
**Correção:** decidir se o 404 genérico substitui os `NotFoundMessage` existentes; o critério de US-14 continua válido para a API.

**R-08 — baixa — Seção 9 (seeds)**
`database/seeds.sql` não está montado em nenhum compose (linha comentada) e é SQL puro: uma conta de teste exige colar um hash Argon2 literal. Uma senha conhecida em arquivo versionado é risco se alguém carregar o seed numa instância real (o HANDOFF registra que já foi carregado à mão no banco local).
**Correção:** em dev, usar a CLI `create-admin` num script de bootstrap; se ficar no seed, cabeçalho "DEV ONLY" e conta com e-mail `@example.test`.

### Completude

**R-09 — alta — UC-18 passo 5, seção 5 (Cycle)**
Na migração, **todos** os ciclos existentes vão para o primeiro admin. Resultado para cada member no primeiro login: todos os ciclos em que trabalhava viram "de outra pessoa", só leitura; ele não consegue mais renomear, mudar datas, vincular ou desvincular; e como as regras de data continuam valendo, mudanças de `due_date` dos próprios plannings podem ser bloqueadas por um ciclo que ele não pode editar. Isso quebra a regra de coerência para quase todos os dados de ciclos.
**Correção:** atribuir cada ciclo antigo ao usuário dono da maioria dos plannings vinculados (empate/sem conta → admin), oferecer ao admin uma tela de atribuição em lote ("Cycle owner" na lista, não só no detalhe) e mostrar ao member um aviso explicando por que um ciclo está só leitura e a quem pedir.

**R-10 — média — Seção 5 (Cycle, leitura de ciclo alheio)**
Mesmo fora da migração, um member com planning dentro de ciclo alheio fica preso: não pode desvincular o próprio planning, e o ciclo pode bloquear a data dele (409). Se o dono do ciclo for desativado (UC-12), ninguém além do admin destrava.
**Correção:** permitir ao member "Remove my planning from this cycle" (unbind do próprio planning) em ciclo alheio, com confirmação; o 409 do planning deve citar o ciclo e oferecer essa ação.

**R-11 — média — UC-11 (último admin)**
A trava "There must be at least one active admin" está descrita, mas sem concorrência: dois admins rebaixando/desativando um ao outro ao mesmo tempo zeram os admins. Além disso, o UC só proíbe mudar o próprio **papel**; não diz se o admin pode desativar/excluir a si mesmo (não sendo o último).
**Correção:** checagem dentro da transação com `SELECT … FOR UPDATE` nos admins ativos; regra explícita para auto-desativação/auto-exclusão (bloquear pela lista, como o papel); critério de aceite para a corrida.

**R-12 — média — UC-14, UC-17**
Qualquer pessoa que alcance o login pode travar o admin por 15 min, indefinidamente (5 tentativas a cada 15 min). Com um admin só, ele não pode clicar "Unlock" em si mesmo, e a CLI só tem `create-admin` e `reset-link` (o reset também desbloqueia, mas força troca de senha).
**Correção:** adicionar `cli unlock --email` e documentar; considerar não travar o login vindo de um navegador com sessão recente válida (opcional).

**R-13 — média — Seção 5 (Owner), D-01, telas**
A aba Settings → "Owners" existe hoje e permite criar, renomear e excluir qualquer owner. O documento diz que member "vê nomes" e "edita só o próprio nome via Profile", mas não diz: se a aba some para member, se ele pode criar um owner sem conta para uma ideia (D-01 b sugere que sim, a tabela sugere que não), nem o que acontece com owners que ele mesmo criou e agora não pode editar/remover.
**Correção:** decidir e escrever a trava com texto ("Owners are managed by admins. Ask an admin to add or rename a person.") e listar a aba na seção de telas.

**R-14 — média — UC-10, UC-12, seção 8 (apagar os próprios dados)**
Na fase 1 nenhuma conta com dados pode ser excluída (transferência é D-07, fase 1.1) e o member não exclui a própria conta. Nome e e-mail de quem saiu ficam para sempre; `auth_event` guarda IP/user-agent por 365 dias. Para uma empresa brasileira, pedido de eliminação (LGPD) não tem caminho.
**Correção:** opção barata de "Anonymize" no admin (renomeia o owner para "Former user #id", apaga `app_user`, sessões e tokens, mantém as ideias) ou declarar explicitamente que fica para a 1.1 com a justificativa. Exportar os próprios dados pode ficar fora, mas deve aparecer na seção 8.

**R-15 — média — UC-18 "Alternativos", UC-15**
Ideias antigas cujo owner não tem conta ficam visíveis só para admins. Antes todos viam tudo; no primeiro login um member pode encontrar listas quase vazias sem nenhuma explicação (o selo "No account" só aparece para admin).
**Correção:** estado vazio/aviso para member ("You see ideas you created or own. Ideas from before accounts existed are visible to admins until they're assigned to you."), e critério de aceite.

**R-16 — baixa — UC-02/UC-11 (convites)**
Faltam: status "Invitation expired" na lista (hoje fica "Invited" para sempre); "Create reset link" para conta só convidada (deveria virar "Create new invitation link"); convite para e-mail de conta **desativada** (orientar "Reactivate" em vez de "already exists"); aceitar convite com outra conta já logada no mesmo navegador (encerrar a sessão atual antes).

**R-17 — baixa — UC-10/UC-11 (troca de e-mail)**
Troca de e-mail pelo admin não pede senha nem avisa o usuário; nenhuma troca (pelo próprio ou pelo admin) invalida tokens de reset pendentes. Sugestão: trocar e-mail revoga tokens pendentes e grava evento específico (`email_changed`, com antes/depois mascarado).

**R-18 — baixa — UC-01 passo 4**
"Which owner are you?" lista todos os owners. A ordem precisa garantir que a lista só é carregada **depois** de o setup code ser validado; senão a tela pública expõe os nomes. Também excluir owners já vinculados.

### Coerência interna e critérios de aceite

**R-19 — média — Seção 4 (critérios)**
Vários requisitos de segurança e fluxos alternativos não têm critério testável: CSRF (POST com Origin estranho/sem header → 403), cookie reaproveitado após "Sign out" → 401 (US-06 só cobre "all devices"), limite por IP → 429, token de reset usado duas vezes em paralelo → só um vence, desativação revogando tokens pendentes, setup code inválido após uso/reinício, e-mail duplicado no Profile, trava do último admin em corrida (R-11), regra de ciclo (R-02/R-10).
**Correção:** acrescentar um critério Given/When/Then por item; são os testes que fixam o desenho.

**R-20 — baixa — US-05, SEC-04**
"When I close the browser, Then I must sign in again" não é testável de forma confiável: Chrome/Edge com "continuar de onde parou" restauram cookies de sessão. E a sessão não persistente tem só timeout ocioso (12 h), sem absoluto — com uso diário nunca expira.
**Correção:** critério em termos do servidor ("após 12 h sem uso, a próxima requisição dá 401") e limite absoluto também para a sessão comum (ex.: 24 h).

**R-21 — baixa — UC-03 × UC-08**
UC-08 não inicia sessão "para evitar que um link vazado vire acesso direto", mas UC-03 inicia sessão ao aceitar o convite, que é igualmente um link. A justificativa não se sustenta para os dois; escolher um comportamento ou justificar a diferença.

**R-22 — baixa — UC-06 (modal de sessão expirada)**
Nada impede entrar no modal com **outra** conta; o formulário aberto e os IDs carregados seriam do usuário anterior. Se o `user.id` mudar após o login no modal, recarregar o app. Também: o modal pré-preenche o e-mail — dizer de onde vem (cache do `/auth/me`).

**R-23 — baixa — SEC-02**
Cita o NIST SP 800-63B mas adota mínimo de 12; a revisão 4 do NIST pede 15 para senha como fator único. Ou citar OWASP como base do 12, ou subir para 15. Falta a mensagem do limite máximo ("Use at most 128 characters.").

### Segurança

**R-24 — média — SEC-03 (cabeçalhos), `frontend/nginx.conf`**
Os cabeçalhos propostos são certos, mas no nginx atual `location /` e `location /assets/` já têm `add_header`; diretivas `add_header` no nível `server` **não são herdadas** por blocos que definem as próprias — os cabeçalhos sumiriam justamente no `index.html`. Falta também CSP: httpOnly impede ler o cookie, mas um XSS ainda age como o usuário (o `api.js` injeta o header anti-CSRF). O frontend não carrega nada externo, então `Content-Security-Policy: default-src 'self'; frame-ancestors 'none'` é barato. Respostas de `/auth/*` com `Cache-Control: no-store`.
**Correção:** incluir os cabeçalhos via `include` em cada `location` (ou repetir), adicionar CSP e `no-store`; HSTS no proxy TLS.

**R-25 — média — SEC-06, SEC-08**
Se o IP real não estiver configurado (padrão hoje: a API vê o IP do nginx), o limite "30 falhas/15 min por IP" vira **um limite global**: 30 senhas erradas de qualquer pessoa bloqueiam o login de todos. O mesmo ocorre numa empresa atrás de NAT.
**Correção:** detectar e registrar em log no startup quando todos os IPs são privados/iguais ao do proxy; tornar o limite por IP mais alto ou um atraso progressivo em vez de bloqueio; documentar como pré-requisito de produção.

**R-26 — baixa — SEC-07, UC-08, UC-09**
Bem desenhado (256 bits, só SHA-256 no banco, uso único, fragmento + POST). Faltam: consumo atômico (`UPDATE … SET used_at = now() WHERE used_at IS NULL AND expires_at > now() RETURNING`), `token/check` nunca consumir, trocar a senha (UC-09) invalidar resets pendentes, e o frontend remover o fragmento da barra (`history.replaceState`) logo após ler o token.

**R-27 — baixa — UC-13 (link de reset pelo admin)**
Um admin pode gerar um link de reset e usá-lo ele mesmo, tomando a conta de qualquer pessoa (inclusive outro admin) — na prática um "entrar como", que o documento diz estar fora de escopo. Aceitável num app interno, mas deve ser declarado como risco aceito, e o usuário deveria ver no próximo login "Your password was reset on {date}." (evento já existe).

**R-28 — baixa — SEC-01**
Argon2id com os padrões do argon2-cffi (t=3, m=64 MiB, p=4) está correto. Mas 64 MiB × hashes simultâneos (2 workers × threadpool do Starlette, + hash falso para e-mail inexistente) permite esgotar RAM com uma rajada de logins. Limitar hashes concorrentes por processo (semáforo de 2–4). `argon2-cffi` ainda não está em `requirements.txt` (lembrar no impacto).

**R-29 — baixa — Seção 2 (modelo)**
Detalhes para o planejamento: índice único em `lower(email)` (ou `citext`), `CHECK` em `role`/`purpose`, índice único parcial "um token ativo por usuário e propósito", retenção/limpeza de `login_attempt` e `user_session` expiradas (não há agendador no app — dizer quando roda), e `identifier_key` como HMAC (SHA-256 puro de e-mail é revertível por dicionário). Bloquear no servidor (não só na lista) a escolha de owner de conta desativada para ideia nova.

### Textos da interface

**R-30 — baixa — UC-12, seção 5**
- "…or transfer their data first." promete uma ação que não existe na fase 1 (D-07 é 1.1). Remover até existir.
- "{name} (inactive)" nas ideias × status "Deactivated" na lista de usuários: usar um termo só ("Deactivated").
- "This owner is linked to {email}'s account." não diz o que fazer; acrescentar "Delete that account first, or rename the owner instead."
- "Too many failed attempts. Try again in 15 minutes…" é fixo mesmo quando faltam 2 minutos; "Try again later" ou o tempo real.
- O restante está consistente (Sign in/Sign out, Deactivate/Reactivate, "Incorrect email or password.") e não revela existência de conta.

### Escopo

**R-31 — baixa — UC-01 × UC-17**
Dois caminhos para criar o primeiro admin (setup code na web e CLI). A CLI já resolve, é exigida de qualquer forma para recuperação e não tem o problema do R-01. Sugestão: fase 1 só com CLI (`create-admin`) e uma tela "No admin yet. Run `docker compose exec api python -m cli create-admin`." O vínculo com owner existente vira pergunta interativa da CLI ou a aba Owners depois.

**R-32 — baixa — UC-16, SEC-06, UC-06**
Candidatos a simplificar sem perda real: seletor "Show: … / {person}" (basta "Everyone / Only mine"; filtro por pessoa já existe nas listas via owner); quatro limites distintos (login por e-mail + por IP bastam na fase 1; forgot-password só existe com SMTP, 1.1); visão "só leitura" de ciclo alheio (se R-10 permitir desvincular, a visão pode ser mínima). O modal de sessão expirada vale a pena, mas fica mais barato com sessões longas + o `useUnsavedChangesGuard` que já existe.

---

## O que está bom

- Seção 0 é, no geral, fiel: owner só `id`+`name` sem unicidade, `created_by` copiando `owner_id`, ideias sem exclusão, planning 1:1, ciclos globais com status/progresso/conflitos sobre todos os plannings, dashboard calculado no navegador a partir das quatro listas, `--workers 2 --proxy-headers`, nginx removendo `/api`, `allow_credentials=True`, Appearance/Sound em `localStorage`, 79 testes.
- Escolhas de segurança centrais corretas para o contexto: cookie httpOnly + sessão no banco (revogável), só hashes de tokens no banco, tokens no fragmento, Argon2id, política de senha sem regras de composição, mensagens genéricas com hash falso para igualar tempo, 404 para item alheio, limites no PostgreSQL por causa dos 2 workers, nenhuma senha visível para o admin, CLI sem senha em argumento.
- Funcionar sem SMTP (link do admin + CLI) é o desenho certo para self-hosted.
- Visibilidade concentrada em `visible_*(user)` no backend prepara bem os grupos sem criar tabelas agora.
- Travas marcadas com texto de tela, seguindo a regra de coerência; desativar em vez de excluir conta preserva os dados.
- Decisões em aberto bem delimitadas, com recomendação e custo.

## Recomendação final

**Precisa de ajustes antes de planejar.** Resolver primeiro os três altos — R-01 (setup code com 2 workers; ou adotar R-31), R-02 e R-09 (regra de ciclos: planning invisível em ciclo próprio e migração dos ciclos antigos) — junto com R-10, R-04 e R-19 (critérios de aceite de segurança). Os demais são ajustes que cabem no próprio plano de implementação.
