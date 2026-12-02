import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { onboardingApi } from "../services/onboarding";
import { setMutationListener } from "../services/api";
import { useTheme } from "./ThemeContext";
import { BLOCKER, STEP_META, routeMatches } from "../components/onboarding/steps";

// Tour de boas-vindas (v1, docs/onboarding/PLANO_TOUR.md).
//
// O backend guarda o progresso da conta e diz o estado de cada passo
// (done / skipped / todo / blocked / not_applicable). Aqui fica:
// - quando reler: ao trocar de tela (inclusive ?tab=), ao voltar para a aba e
//   depois de qualquer criação/edição bem-sucedida no app (o passo avança sem
//   precisar trocar de página);
// - qual passo o balão mostra: em "running", o primeiro pendente; com "Show me",
//   o passo pedido (mesmo com o tour pausado);
// - as ações dos botões (boas-vindas, lista, balão, menu do usuário).
// Montado por conta (key = user.id no MainLayout): outra conta, outro estado.

const OnboardingContext = createContext(null);

export function OnboardingProvider({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, mode, textSize } = useTheme();
  const [data, setData] = useState(null);
  const [focusStepId, setFocusStepId] = useState(null);
  // Balão fechado com Esc/✕: some só aquele balão (não pausa o tour — RT-04).
  const [hiddenStepId, setHiddenStepId] = useState(null);
  const [announcement, setAnnouncement] = useState("");
  const previousStates = useRef({});
  // Respostas fora de ordem: só vale a resposta da requisição mais nova.
  const requestSeq = useRef(0);
  const appliedSeq = useRef(0);

  const apply = useCallback((next, seq) => {
    if (!next || seq < appliedSeq.current) return;
    appliedSeq.current = seq;
    // Região viva: anuncia passos que acabaram de ficar feitos (leitor de tela).
    const justDone = next.steps.filter(
      (s) => s.state === "done" && previousStates.current[s.id] && previousStates.current[s.id] !== "done"
    );
    if (justDone.length) setAnnouncement(`Done: ${justDone.map((s) => STEP_META[s.id]?.title).join(", ")}.`);
    previousStates.current = Object.fromEntries(next.steps.map((s) => [s.id, s.state]));
    setData(next);
  }, []);

  const refresh = useCallback(async () => {
    const seq = ++requestSeq.current;
    try {
      apply(await onboardingApi.get(), seq);
    } catch {
      // Sem tour nesta leitura; o app segue normal (§4.7).
    }
  }, [apply]);

  const update = useCallback(
    async (patch) => {
      const seq = ++requestSeq.current;
      try {
        apply(await onboardingApi.update(patch), seq);
      } catch {
        // Falhou: tenta de novo na próxima ação; nada trava o uso.
      }
    },
    [apply]
  );

  useEffect(() => {
    refresh();
  }, [location.pathname, location.search, refresh]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refresh]);

  // Criou/editou algo no app → relê (com um pequeno atraso para juntar várias chamadas).
  useEffect(() => {
    let timer = null;
    setMutationListener(() => {
      clearTimeout(timer);
      timer = setTimeout(refresh, 300);
    });
    return () => {
      clearTimeout(timer);
      setMutationListener(null);
    };
  }, [refresh]);

  const stepById = useMemo(() => Object.fromEntries((data?.steps || []).map((s) => [s.id, s])), [data]);

  // Passo do balão.
  const currentStep = useMemo(() => {
    if (!data || data.status === "completed") return null;
    let step = null;
    if (focusStepId) {
      const s = stepById[focusStepId];
      step = s && (s.state === "todo" || s.state === "skipped") ? s : null;
    } else if (data.status === "running") {
      step = data.steps.find((s) => s.state === "todo") || null;
    }
    return step && step.id === hiddenStepId ? null : step;
  }, [data, focusStepId, hiddenStepId, stepById]);

  // "Show me" de um passo feito some sozinho quando ele fica pronto.
  useEffect(() => {
    if (focusStepId && stepById[focusStepId]?.state === "done") setFocusStepId(null);
  }, [focusStepId, stepById]);

  // T-07: mudar a cor, o claro/escuro ou o tamanho do texto conclui o passo.
  const themeAtStart = useRef(null);
  useEffect(() => {
    if (currentStep?.id !== "T-07") {
      themeAtStart.current = null;
      return;
    }
    const now = `${theme}|${mode}|${textSize}`;
    if (themeAtStart.current === null) {
      themeAtStart.current = now;
    } else if (themeAtStart.current !== now) {
      themeAtStart.current = null;
      update({ steps: { "T-07": "done" } });
    }
  }, [currentStep, theme, mode, textSize, update]);

  const goTo = useCallback((stepId) => navigate(STEP_META[stepId].route), [navigate]);

  // Passo bloqueado: segue a cadeia até o primeiro passo que falta (T-03 → T-02 → T-01).
  const resolveBlocker = useCallback(
    (stepId) => {
      let id = stepId;
      const seen = new Set();
      while (stepById[id]?.state === "blocked" && BLOCKER[id] && !seen.has(id)) {
        seen.add(id);
        id = BLOCKER[id];
      }
      return id;
    },
    [stepById]
  );

  const showStep = useCallback(
    (stepId) => {
      const target = resolveBlocker(stepId);
      setHiddenStepId(null);
      setFocusStepId(target);
      goTo(target);
    },
    [goTo, resolveBlocker]
  );

  const value = useMemo(
    () => ({
      data,
      currentStep,
      announcement,
      onCurrentRoute: currentStep ? routeMatches(STEP_META[currentStep.id].route, location) : false,
      refresh,
      showStep,
      goToCurrent: () => currentStep && goTo(currentStep.id),
      // Esc / ✕ no balão: fecha só este balão. "Show me" ou o próximo passo o trazem de volta.
      hideBalloon: (stepId) => {
        setHiddenStepId(stepId);
        if (focusStepId === stepId) setFocusStepId(null);
      },
      takeTour: async () => {
        setHiddenStepId(null);
        setFocusStepId(null);
        await update({ welcome_seen: true, status: "running" });
      },
      skipWelcome: () => update({ welcome_seen: true, status: "paused" }),
      pause: () => {
        setFocusStepId(null);
        return update({ status: "paused" });
      },
      resume: () => {
        setHiddenStepId(null);
        setFocusStepId(null);
        return update({ status: "running" });
      },
      skipStep: (stepId) => {
        if (focusStepId === stepId) setFocusStepId(null);
        return update({ steps: { [stepId]: "skipped" } });
      },
      confirmStep: (stepId) => {
        if (focusStepId === stepId) setFocusStepId(null);
        return update({ steps: { [stepId]: "done" } });
      },
      hideList: () => update({ checklist_hidden: true }),
      // Menu do usuário → "Getting started": a lista volta mesmo depois de "Dismiss"
      // (o progresso continua visível — regra de coerência, RT-09).
      showList: async () => {
        const patch = { checklist_hidden: false };
        if (data?.status === "completed") patch.status = "paused";
        await update(patch);
        navigate("/dashboard");
      },
      finish: () => update({ status: "completed", checklist_hidden: true }),
      restart: async () => {
        setHiddenStepId(null);
        setFocusStepId(null);
        await update({ restart: true });
        navigate("/dashboard");
      },
    }),
    [data, currentStep, announcement, location, refresh, showStep, goTo, update, focusStepId, navigate]
  );

  return (
    <OnboardingContext.Provider value={value}>
      {children}
      <div className="sr-only" role="status" aria-live="polite">
        {announcement}
      </div>
    </OnboardingContext.Provider>
  );
}

export function useOnboarding() {
  return useContext(OnboardingContext);
}
