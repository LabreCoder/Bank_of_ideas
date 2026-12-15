// Guided tour texts (pt-BR). Same keys as i18n/en/tours.js (see the conventions there).
// - **bold** = a label on screen: write it exactly as the Portuguese screen does
//   (utils/tourLabels.test.js, risk R-2). Glossary: docs/translation/01-analysis-plan-and-execution.md §6.
// - {areas} and {settingsTabs} (single braces) are filled in by context/OnboardingContext.jsx.
// - Keep each step text short (~220 characters): it must fit the mobile sheet.
export default {
  // Last joint of a list ("A, B e C"): utils/tours.js boldList.
  list: { and: "e" },
  platform: {
    title: "Tour da plataforma",
    description: "Para que serve o Bank of Ideas e como uma ideia vira um planejamento entregue em um ciclo.",
  },
  ideas: {
    title: "Ideias",
    description: "O que é uma ideia, como encontrar uma e como registrar uma nova.",
  },
  planning: {
    title: "Planejamento",
    description: "Transforme uma ideia em passos com datas e acompanhe o status dela.",
  },
  cycles: {
    title: "Ciclos",
    description: "Agrupe os planejamentos que você quer entregar no mesmo período.",
  },
  dashboard: {
    title: "Dashboard",
    description: "Leia seu panorama: etapas, energia, entregas e prazos.",
  },
  settings: {
    title: "Configurações",
    description: "Seu perfil, as categorias, a aparência e os tours.",
  },
  steps: {
    // Tour da plataforma
    "P-01": {
      title: "Boas-vindas ao Bank of Ideas",
      page: "Dashboard",
      text: "É aqui que ideias viram trabalho entregue. São cinco áreas: {areas}. Os próximos passos acompanham uma ideia por elas.",
    },
    "P-02": {
      title: "Registre uma ideia",
      page: "Ideias",
      text: "Tudo começa como uma ideia. **+ Nova ideia**, aqui em **Ideias**, abre o formulário; um nome curto basta. Suas ideias ficam listadas nesta página.",
    },
    "P-03": {
      title: "Planeje",
      page: "Planejamento",
      text: "Um planejamento transforma uma ideia em trabalho: datas, um checklist e um **status**. Conforme o status muda, a **etapa** da ideia muda junto: Em formação, Em andamento, Entregue.",
    },
    "P-04": {
      title: "Entregue em um ciclo",
      page: "Ciclos",
      text: "Um ciclo é um período, como uma sprint ou um mês, com os planejamentos que você quer entregar nele. O anel mostra quanto já foi feito.",
    },
    "P-05": {
      title: "Acompanhe no Dashboard",
      page: "Dashboard",
      text: "O Dashboard mostra onde cada ideia está, de **Rascunho** (sem plano ainda) a **Entregue**, e o que vence em seguida. É o melhor lugar para começar o dia.",
    },
    "P-06": {
      title: "Todos ou só os meus",
      page: "Dashboard",
      text: "Como administrador, você vê o trabalho de todos. Mude para **Só os meus** para ver apenas o seu; a escolha vale para Dashboard, Ideias, Planejamento e Ciclos.",
    },
    "P-07": {
      title: "Configurações",
      page: "Configurações",
      text: "Sua conta e a configuração compartilhada ficam em **Configurações**, uma aba para cada: {settingsTabs}.",
    },
    "P-08": {
      title: "A ajuda está sempre aqui",
      text: "O menu da sua conta tem todos os tours: **Tour desta página** ou qualquer tour da lista. O **(?)** ao lado de um título explica aquela parte da tela.",
    },
    // Ideias
    "I-01": {
      title: "Sobre as ideias",
      page: "Ideias",
      text: "Uma ideia é qualquer coisa que valha a pena fazer: um vídeo, um recurso, uma melhoria. Registre aqui primeiro. Cada ideia tem uma **etapa**, de Rascunho a Entregue.",
      adminText: "Uma ideia é qualquer coisa que valha a pena fazer: um vídeo, um recurso, uma melhoria. Cada uma tem uma **etapa**, de Rascunho a Entregue. **Todos / Só os meus** muda de quem são as ideias que você vê.",
    },
    "I-02": {
      title: "Encontre uma ideia",
      page: "Ideias",
      text: "Filtre por etapa, busque pelo nome ou restrinja por categoria e responsável. **Mostrar arquivadas** traz de volta as ideias que você arquivou.",
    },
    "I-03": {
      title: "Abra uma ideia",
      page: "Ideias",
      text: "Clique em um card para ver a ideia. De lá você a edita, cria o planejamento dela ou a arquiva. Ideias são arquivadas, nunca excluídas, então nada se perde.",
    },
    "I-04": {
      title: "Registre uma nova ideia",
      page: "Ideias",
      text: "**+ Nova ideia** abre o formulário para registrar uma.",
      doText: "**Sua vez:** clique em **+ Nova ideia**.",
    },
    "I-05": {
      title: "Dê um nome",
      page: "Nova ideia",
      text: "Só o nome é obrigatório: algo curto que você vá reconhecer depois. Adicione uma descrição quando a ideia precisar de mais contexto.",
      doText: "**Sua vez:** digite um nome curto e pressione **Próximo**. A descrição é opcional.",
    },
    "I-06": {
      title: "Organize",
      page: "Nova ideia",
      text: "A **categoria** agrupa ideias para todos e dá a elas uma cor no Dashboard. O **responsável** é a pessoa a quem a ideia pertence.",
    },
    "I-07": {
      title: "Salve",
      page: "Nova ideia",
      text: "**Salvar** adiciona a ideia à lista como **Rascunho**. Depois vem o planejamento dela, no tour de Planejamento.",
      doText: "**Sua vez:** pressione **Salvar**. A ideia é real: você pode editá-la ou arquivá-la depois.",
    },
    // Planejamento
    "L-01": {
      title: "Sobre o planejamento",
      page: "Planejamento",
      text: "Um planejamento é o plano de uma ideia: datas de início e de prazo, um checklist de passos e um **status**. Cada ideia tem no máximo um planejamento.",
    },
    "L-02": {
      title: "Filtre por etapa",
      page: "Planejamento",
      text: "**Em formação**: ainda não começou. **Em andamento**: em produção. **Entregue**: concluído. **Cancelada**: não vai mais acontecer. Os números mostram quantos há em cada uma.",
    },
    "L-03": {
      title: "Abra um planejamento",
      page: "Planejamento",
      text: "Clique em um planejamento para marcar o checklist, mudar o status e as datas, e ver em qual ciclo ele está.",
    },
    "L-04": {
      title: "Comece um planejamento",
      page: "Planejamento",
      text: "**+ Novo planejamento** começa um. Você também pode começar por uma ideia, com **+ Criar planejamento**.",
      doText: "**Sua vez:** clique em **+ Novo planejamento**.",
    },
    "L-05": {
      title: "Escolha a ideia",
      page: "Novo planejamento",
      text: "Escolha a ideia deste planejamento (só aparecem ideias ativas sem planejamento) e descreva o que será feito.",
      doText: "**Sua vez:** escolha a ideia, descreva o trabalho e pressione **Próximo**.",
    },
    "L-06": {
      title: "Datas e status",
      page: "Novo planejamento",
      text: "As datas alimentam o Dashboard e o calendário. O status move a ideia: **Não iniciado** a mantém Em formação, **Iniciado** a deixa Em andamento, **Concluído** a deixa Entregue.",
    },
    "L-07": {
      title: "Divida em passos",
      page: "Novo planejamento",
      text: "Adicione os passos, como “Escrever o roteiro”, cada um com uma data opcional. Você os marca conforme o trabalho avança.",
    },
    "L-08": {
      title: "Crie",
      page: "Novo planejamento",
      text: "**+ Criar planejamento** salva. Depois, coloque-o em um ciclo, no tour de Ciclos.",
      doText: "**Sua vez:** pressione **+ Criar planejamento**. O planejamento é real: você pode editá-lo ou excluí-lo depois.",
    },
    // Ciclos
    "C-01": {
      title: "Sobre os ciclos",
      page: "Ciclos",
      text: "Um ciclo é um período, como uma sprint, um mês ou um trimestre, com os planejamentos que você quer entregar nele. O anel mostra quanto já foi feito.",
    },
    "C-02": {
      title: "Seus ciclos",
      page: "Ciclos",
      text: "**Ativos** lista os ciclos ainda não concluídos; **Anteriores**, os concluídos. **Atrasado** quer dizer que a data de término passou antes de o ciclo ser concluído.",
    },
    "C-03": {
      title: "Encontre um ciclo",
      page: "Ciclos",
      text: "Quando tiver alguns ciclos, busque-os pelo nome e filtre por prazo, período ou pelas ideias que estão neles.",
    },
    "C-04": {
      title: "Crie um ciclo",
      page: "Ciclos",
      text: "**+ Novo ciclo** pede um nome, uma data de início e uma data de término.",
      doText: "**Sua vez:** clique em **+ Novo ciclo**, preencha o nome e as datas e crie o ciclo.",
    },
    "C-05": {
      title: "Dentro de um ciclo",
      page: "um ciclo",
      text: "Cada ciclo tem sua própria tela. A régua vai do início ao fim dele, e cada marcador é o prazo de um planejamento.",
      fallbackText: "Quando tiver um ciclo, abra-o nesta lista: a tela dele mostra uma linha do tempo com o prazo de cada planejamento.",
    },
    "C-06": {
      title: "Adicione planejamentos",
      page: "um ciclo",
      text: "**Adicionar ao ciclo** traz um planejamento; **Desvincular** tira um. O progresso do ciclo acompanha os checklists dos planejamentos dele.",
      fallbackText: "Dentro de um ciclo, **Adicionar ao ciclo** traz um planejamento e **Desvincular** tira um.",
    },
    // Dashboard
    "D-01": {
      title: "Sobre o Dashboard",
      page: "Dashboard",
      text: "O Dashboard responde a três perguntas: onde estão minhas ideias, o que vence em breve e para onde vai meu tempo. Clique em qualquer item para agir sobre ele.",
    },
    "D-02": {
      title: "Filtre o Dashboard",
      page: "Dashboard",
      text: "Veja um ciclo, os planejamentos sem ciclo ou todos eles. Tudo abaixo segue essa escolha.",
      adminText: "Veja um ciclo, os planejamentos sem ciclo ou todos eles, e o trabalho de todos ou só o seu. Tudo abaixo segue essas escolhas.",
    },
    "D-03": {
      title: "Do rascunho à entrega",
      page: "Dashboard",
      text: "Cada ideia ativa está em uma etapa. **Rascunho**: sem plano ainda. **Em formação**: planejada, não iniciada. **Em andamento**: em produção. **Entregue**: pronta.",
    },
    "D-04": {
      title: "Para onde vai sua energia",
      page: "Dashboard",
      text: "Um quadrado por ideia, na cor da categoria dela: um jeito rápido de ver quais temas recebem mais da sua atenção.",
    },
    "D-05": {
      title: "Próximas entregas",
      page: "Dashboard",
      text: "Os próximos 7 dias e o que estiver atrasado. Escolha um dia para ver o que vence, ou abra um planejamento direto daqui.",
    },
    "D-06": {
      title: "Intensidade de entregas",
      page: "Dashboard",
      text: "O quanto as próximas semanas estão cheias. Uma semana tranquila ganha uma sugestão para começar algo novo.",
    },
    "D-07": {
      title: "Planejamentos que precisam de você",
      page: "Dashboard",
      text: "Planejamentos abertos, prazos mais próximos primeiro, com o próximo passo de cada um. Mais abaixo, **Calendário completo** mostra o mês, a semana ou o dia.",
    },
    // Configurações
    "S-01": {
      title: "Sobre as Configurações",
      page: "Configurações",
      text: "Sua conta e a configuração compartilhada ficam aqui, uma aba para cada: {settingsTabs}.",
    },
    "S-02": {
      title: "Seu perfil",
      page: "Configurações · Perfil",
      text: "Mude seu nome, e-mail e senha. Conectado em outro lugar? Saia de todos os lugares por aqui.",
    },
    "S-03": {
      title: "Categorias",
      page: "Configurações · Categorias",
      text: "As categorias agrupam ideias para todos, e as cores delas aparecem nos cards e no Dashboard. Só administradores as adicionam ou alteram.",
      adminText: "As categorias agrupam ideias para todos. Adicione uma e escolha a cor dela, ou mantenha **Automática**. A cor aparece nos cards e no Dashboard.",
    },
    "S-04": {
      title: "Deixe do seu jeito",
      page: "Configurações · Aparência",
      text: "Escolha claro ou escuro, uma cor de destaque e um tamanho de texto. Idioma e som ambiente ficam em **Preferências**, no topo. Salvo só neste dispositivo.",
    },
    "S-05": {
      title: "Convide pessoas",
      page: "Configurações · Pessoas",
      text: "As contas são criadas por convite. Convide alguém e você recebe um link para enviar; ele aparece só uma vez e expira em alguns dias.",
    },
    "S-06": {
      title: "Responsáveis e contas",
      page: "Configurações · Pessoas",
      text: "Responsáveis são as pessoas a quem as ideias pertencem. Toda conta é um responsável, e pessoas sem conta também podem ter ideias. **Convidar como usuário** dá uma conta a um responsável.",
    },
    "S-07": {
      title: "Todos os tours",
      page: "Configurações · Tours",
      text: "Todos os tours estão listados aqui com o status. **Atualizado** quer dizer que o conteúdo mudou desde que você o fez. Ative **Aprender fazendo** para fazer cada passo você mesmo.",
    },
  },
};
