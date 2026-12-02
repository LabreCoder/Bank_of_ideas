// Passos do tour v1 (docs/onboarding/ESPECIFICACAO_TOUR.md §3 e PLANO_TOUR.md §2).
// O backend decide quais passos valem para cada papel e o estado de cada um;
// aqui ficam só os textos, a tela (route) e o alvo (data-tour) de cada passo.
//
// kind: "do"      → conclui sozinho quando a pessoa faz a ação (o backend vê nos dados)
//       "read"    → conclui com "Got it"
//       "confirm" → conclui com o botão do passo (ou pelos dados, no convite)
export const STEP_META = {
  "T-01": {
    title: "Capture your first idea",
    route: "/ideas/new",
    target: "idea-name",
    text: "Give it a short name — category and description can wait. Then press Save. Ideas can be deactivated later but not deleted, so use a real one.",
  },
  "T-02": {
    title: "Plan it, step by step",
    route: "/planning/new",
    target: "planning-checklist",
    text: "Pick your idea, then break it into steps — add at least one, like “Write the outline”. Dates and status can wait. Then create the planning.",
  },
  "T-03": {
    title: "Group plannings in a cycle",
    route: "/cycle",
    // Na lista aponta "+ New Cycle"; dentro de um ciclo, o "Add to cycle".
    target: ["new-cycle", "cycle-add-planning"],
    text: "A cycle is a stretch of time — a sprint, a month — for the plannings you want to ship together. Create one, open it and press Add to cycle with one of your plannings.",
  },
  "T-04": {
    title: "Read your Dashboard",
    route: "/dashboard",
    target: "stage-funnel",
    text: "From draft to shipped: each active idea sits in one stage, which follows its planning. Below, Where your energy goes shows one square per idea in its category's color, and Next deliveries shows the next 7 days and anything late.",
    confirmLabel: "Got it",
  },
  "T-05": {
    title: "Give an idea a category",
    route: "/ideas",
    target: "idea-card",
    text: "Open an idea, press Edit and pick a Category. Categories are shared by everyone, and their colors show on the Dashboard.",
  },
  "T-06": {
    title: "Create a category and pick its color",
    route: "/settings?tab=categories",
    target: "category-add",
    text: "Categories group ideas for everyone, and only admins manage them. Add one and pick its color — or keep Automatic. The color shows on cards and on the Dashboard.",
  },
  "T-07": {
    title: "Make it yours",
    route: "/settings?tab=appearance",
    target: "appearance",
    text: "Pick an accent color and a text size. For light or dark, use the sun/moon switch at the top. These choices are saved on this device only.",
    confirmLabel: "Done",
  },
  "T-08": {
    title: "Invite a person",
    route: "/settings?tab=users",
    target: "invite-user",
    text: "Accounts are created by invitation. Invite someone and you get a link to send them — it's shown only once and expires in 3 days.",
    confirmLabel: "Got it",
  },
  "T-09": {
    title: "Owners and accounts",
    route: "/settings?tab=owners",
    target: "owners",
    text: "Owners are the people ideas belong to. Every account is an owner, and people without an account can own ideas too. Invite as user gives an owner an account. Members don't see this tab.",
    confirmLabel: "Got it",
  },
};

// Passo que destrava um passo bloqueado (para "Show me" levar ao que falta).
export const BLOCKER = { "T-02": "T-01", "T-03": "T-02", "T-05": "T-01" };

export function routeMatches(route, location) {
  const [path, query] = route.split("?");
  // Também vale nas telas "filhas" (ex.: /cycle/3 para o passo de /cycle).
  if (location.pathname !== path && !location.pathname.startsWith(`${path}/`)) return false;
  if (!query) return true;
  const want = new URLSearchParams(query);
  const have = new URLSearchParams(location.search);
  return [...want.entries()].every(([k, v]) => have.get(k) === v);
}
