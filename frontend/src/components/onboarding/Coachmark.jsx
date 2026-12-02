import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useOnboarding } from "../../context/OnboardingContext";
import { Button } from "../ui";
import { STEP_META } from "./steps";

const GAP = 10;
const MARGIN = 16;
const MOBILE_MAX = 767;
const FIND_TIMEOUT_MS = 3000;

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

// M2 — balão do passo atual (v1: só alvos de página, nunca dentro de gaveta/modal — RT-01).
// - Na tela do passo: aponta o elemento `data-tour` (contorno via classe .tour-target).
// - Fora dela: uma "ponte" fixa com "Let's go" (o tour só troca de tela com um clique).
// - Não prende o foco (D-02): a pessoa precisa alcançar o botão real. Esc / ✕ = pausar
//   o tour, ou fechar o "Show me" (RT-04: só o balão, nunca o tour inteiro por engano).
// - Fica abaixo do topo e dos menus (z-[25] < z-30, RT-06); no celular, acima da barra de baixo.
export default function Coachmark() {
  const { sessionExpired } = useAuth();
  const onboarding = useOnboarding();
  const step = onboarding?.currentStep;
  const welcomeOpen = onboarding?.data && onboarding.data.status === "new" && !onboarding.data.welcome_seen;
  if (!step || sessionExpired || welcomeOpen) return null;
  return createPortal(<CoachmarkBody key={step.id} step={step} onboarding={onboarding} />, document.body);
}

function CoachmarkBody({ step, onboarding }) {
  const meta = STEP_META[step.id];
  const location = useLocation();
  const titleId = useId();
  const balloonRef = useRef(null);
  const [target, setTarget] = useState(null);
  const [searching, setSearching] = useState(true);
  const [pos, setPos] = useState(null);
  const [isMobile, setIsMobile] = useState(() => window.innerWidth <= MOBILE_MAX);
  const steps = onboarding.data.steps.filter((s) => s.state !== "not_applicable");
  const index = steps.findIndex((s) => s.id === step.id);
  const onRoute = onboarding.onCurrentRoute;

  // Procura o alvo na tela (a página pode ainda estar carregando).
  useEffect(() => {
    if (!onRoute) {
      setTarget(null);
      return undefined;
    }
    setSearching(true);
    const targets = Array.isArray(meta.target) ? meta.target : [meta.target];
    const find = () => targets.map((t) => document.querySelector(`[data-tour="${t}"]`)).find(Boolean);
    let found = find();
    if (found) {
      setTarget(found);
      setSearching(false);
      return undefined;
    }
    const observer = new MutationObserver(() => {
      found = find();
      if (found) {
        setTarget(found);
        setSearching(false);
        observer.disconnect();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    const timer = setTimeout(() => {
      observer.disconnect();
      setSearching(false);
    }, FIND_TIMEOUT_MS);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [onRoute, meta.target, location.pathname]);

  // Destaca o alvo e o traz para a tela.
  useEffect(() => {
    if (!target) return undefined;
    target.classList.add("tour-target");
    target.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    return () => target.classList.remove("tour-target");
  }, [target]);

  // Posição: abaixo do alvo, ou acima se não couber; no celular, fixo embaixo.
  useLayoutEffect(() => {
    const place = () => {
      const mobile = window.innerWidth <= MOBILE_MAX;
      setIsMobile(mobile);
      if (!target || mobile || !balloonRef.current || !document.contains(target)) {
        setPos(null);
        return;
      }
      const r = target.getBoundingClientRect();
      const b = balloonRef.current.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let top = r.bottom + GAP;
      if (top + b.height > vh - MARGIN && r.top - GAP - b.height > MARGIN) top = r.top - GAP - b.height;
      top = Math.max(MARGIN, Math.min(top, vh - b.height - MARGIN));
      const left = Math.max(MARGIN, Math.min(r.left, vw - b.width - MARGIN));
      setPos({ top, left });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    const interval = setInterval(place, 500);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      clearInterval(interval);
    };
  }, [target]);

  // Esc / ✕: fecha só este balão (não pausa o tour) e devolve o foco ao alvo (RT-04).
  const close = () => {
    onboarding.hideBalloon(step.id);
    if (target && document.contains(target)) {
      if (!target.hasAttribute("tabindex") && !target.matches("a, button, input, select, textarea")) {
        target.setAttribute("tabindex", "-1");
      }
      target.focus({ preventScroll: true });
    }
  };

  // Celular: o balão fica fixo embaixo; reserva espaço no fim da página para ele não
  // cobrir para sempre o "Save" / "Create" do passo (achado 6 da revisão).
  useEffect(() => {
    if (!isMobile) return undefined;
    document.body.classList.add("tour-balloon-open");
    return () => document.body.classList.remove("tour-balloon-open");
  }, [isMobile]);

  const onKeyDown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };

  const bridge = !onRoute;
  const floating = bridge || isMobile || (!target && !searching) || !pos;
  const style = floating
    ? undefined
    : { position: "fixed", top: pos.top, left: pos.left };
  const floatingClass = isMobile
    ? "fixed inset-x-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] max-h-[40vh] overflow-y-auto"
    : "fixed bottom-6 right-6 w-[min(22rem,calc(100vw-2rem))]";

  return (
    <div
      ref={balloonRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      onKeyDown={onKeyDown}
      style={style}
      className={`z-[25] min-w-0 rounded-lg border border-ui-border bg-ui-surface p-4 text-ui-text-primary shadow-lg ${
        floating ? floatingClass : "w-[min(22rem,calc(100vw-2rem))]"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-ui-text-muted">
            Step {index + 1} of {steps.length}
          </p>
          <h2 id={titleId} className="mt-0.5 text-sm font-semibold [overflow-wrap:anywhere]">
            {meta.title}
          </h2>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="Close this tip"
          className="shrink-0 rounded p-1 text-ui-text-muted hover:text-ui-text-primary"
        >
          <span aria-hidden="true">✕</span>
        </button>
      </div>

      {bridge ? (
        <>
          <p className="mt-2 text-sm text-ui-text-secondary">Next in the tour.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => onboarding.goToCurrent()}>
              Let's go
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => (onboarding.data.status === "running" ? onboarding.pause() : close())}
            >
              {onboarding.data.status === "running" ? "Pause tour" : "Close"}
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-2 text-sm text-ui-text-secondary">{meta.text}</p>
          {!target && !searching && (
            <p className="mt-2 text-xs text-ui-text-muted">
              Can't spot it on this screen? Scroll a little — it may still be loading.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {meta.confirmLabel && (
              <Button size="sm" onClick={() => onboarding.confirmStep(step.id)}>
                {meta.confirmLabel}
              </Button>
            )}
            {step.id === "T-07" && (
              <Button size="sm" variant="secondary" onClick={() => onboarding.confirmStep(step.id)}>
                Keep as is
              </Button>
            )}
            {step.state !== "skipped" && (
              <Button size="sm" variant="ghost" onClick={() => onboarding.skipStep(step.id)}>
                Skip this step
              </Button>
            )}
            {onboarding.data.status === "running" && (
              <Button size="sm" variant="ghost" onClick={() => onboarding.pause()}>
                Pause tour
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
