import { useRef } from "react";
import { useTheme } from "../context/ThemeContext";

// Interruptor claro/escuro de arrastar: o sol vai para a direita e vira lua
// (tema escuro); a lua volta para a esquerda e vira sol (tema claro).
// Durante o arraste só a variável CSS --p muda (0 = claro, 1 = escuro); ao
// soltar, vai para o lado mais próximo. Toque simples e teclado (Espaço/Enter)
// também alternam, para quem não consegue arrastar.
export default function ThemeModeSwitch() {
  const { mode, setMode } = useTheme();
  const dark = mode === "dark";
  const drag = useRef(null);
  const ref = useRef(null);

  const setP = (p) => ref.current?.style.setProperty("--p", String(p));

  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    const width = ref.current?.getBoundingClientRect().width ?? 64;
    drag.current = { x: e.clientX, p0: dark ? 1 : 0, p: dark ? 1 : 0, moved: false, range: Math.max(20, width - 30) };
    ref.current?.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 3 && !d.moved) {
      d.moved = true;
      ref.current?.classList.add("dragging");
    }
    d.p = Math.max(0, Math.min(1, d.p0 + dx / d.range));
    setP(d.p);
  };

  const finish = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    ref.current?.classList.remove("dragging");
    const nextDark = d.moved ? d.p > 0.5 : !dark;
    setP(nextDark ? 1 : 0);
    setMode(nextDark ? "dark" : "light");
  };

  // Teclado: o clique gerado por Espaço/Enter tem detail 0. O mouse e o toque
  // já foram tratados no pointerup.
  const onClick = (e) => {
    if (e.detail === 0) setMode(dark ? "light" : "dark");
  };

  return (
    <button
      ref={ref}
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      title="Drag the sun to the moon (or press Space)"
      className="mode-switch"
      style={{ "--p": dark ? 1 : 0 }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={finish}
      onClick={onClick}
    >
      <span className="mode-switch-thumb">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <defs>
            <mask id="mode-switch-moon">
              <rect width="24" height="24" fill="#fff" />
              <circle className="mode-switch-cut" cx="17" cy="8" r="6" fill="#000" />
            </mask>
          </defs>
          <g mask="url(#mode-switch-moon)">
            <circle cx="12" cy="12" r="6" fill="currentColor" />
          </g>
          <g className="mode-switch-rays" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M12 1.5v2.5M12 20v2.5M1.5 12H4M20 12h2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8" />
          </g>
        </svg>
      </span>
    </button>
  );
}
