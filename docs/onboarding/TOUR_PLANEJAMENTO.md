# Boas-vindas, tour e ajuda — registro para o futuro

> Status: **ideia registrada, nada planejado em detalhe, nada implementado.**
> Origem: pedido do usuário em 2026-11-30 (sessão do Claude Desktop).
> Depende do login (ver `docs/auth/`): o tour precisa saber quem é o usuário e se é o primeiro acesso dele.
> Toda a interface em **inglês**, como o resto da plataforma.

## Problema
A plataforma está completa, mas não recebe o usuário: não há boas-vindas, nem dicas, nem explicação de como as peças se ligam (ideia → planning → ciclo → dashboard).

## O que o usuário pediu
1. **Boas-vindas no primeiro acesso.**
2. **Tour guiado** ensinando a:
   - criar a primeira ideia;
   - criar o primeiro planning (e o checklist);
   - criar o primeiro ciclo e vincular um planning;
   - ler o Dashboard (escala de maturidade, energia por categoria, próximos dias);
   - configurar categorias (inclusive a cor);
   - mudar a aparência (cor de destaque, claro/escuro, tamanho do texto).
3. **Dicas e ajuda** espalhadas, para o usuário se sentir confortável.

## Primeiras ideias de desenho (a discutir)
- **Tour por etapas, opcional:** "Take the tour" / "Skip for now", com progresso (1 of 6) e retomada depois em Settings ou num menu de ajuda.
- **Aprender fazendo:** cada etapa pede a ação real (ex.: "Create your first idea") e avança quando ela acontece, em vez de só mostrar balões.
- **Lista de primeiros passos** no Dashboard enquanto o tour não termina ("Getting started · 2 of 6"), que some ao concluir e pode ser reaberta.
- **Estados vazios que ensinam:** combina com a ideia #11 do banco de ideias de design ("Vazio que convida").
- **Ícone de ajuda (?)** em pontos-chave (escala de maturidade, régua do ciclo, "Overdue") com uma frase curta.
- **Progresso salvo por usuário** (no backend, ligado à conta), para não repetir o tour em outro navegador.

## Cuidados
- Acessível: navegação por teclado, Esc fecha, foco preso no balão, respeita `prefers-reduced-motion`, funciona no celular (barra de baixo) e em "Extra large".
- Sem animações contínuas nem brilhos (lições do UX01).
- O master pode ter um tour próprio sobre gestão de usuários (depende do desenho do login).

## Pré-requisitos
- Login e perfil de usuário (para guardar "tour concluído" e "primeiro acesso").
- Decidir se o tour usa uma biblioteca (ex.: avaliar peso e acessibilidade) ou componentes próprios em `frontend/src/components/ui/`.
