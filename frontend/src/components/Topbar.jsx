import { Link, NavLink } from "react-router-dom";
import { NAV_ITEMS } from "../router/navigationItems";
import SoundToggle from "./SoundToggle";
import ThemeModeSwitch from "./ThemeModeSwitch";
import ActiveCycleBadge from "./ActiveCycleBadge";
import UserMenu from "./auth/UserMenu";

// Topo (Etapa 2). No celular a navegação vai para a barra de baixo
// (MobileTabBar); aqui ficam o nome do app, o anel do ciclo, o som e o
// interruptor claro/escuro.
export default function Topbar() {
  return (
    <header className="topbar-dark sticky top-0 z-30 border-b border-ui-border bg-ui-page/95 backdrop-blur">
      {/* Login (1C): o avatar do menu do usuário entrou no topo; até sm e em md o espaço
          é apertado, então paddings e gaps encolhem um pouco só nesses tamanhos. */}
      <div className="mx-auto flex w-full max-w-[1700px] items-center gap-1.5 px-3 py-2.5 sm:gap-3 sm:px-6 lg:px-8">
        {/* min-w-0 + truncate: em 320px com texto "Extra large" o nome encolhe em vez de empurrar o topo. */}
        <Link to="/dashboard" className="mr-auto min-w-0 md:mr-4 md:shrink-0">
          <h1 className="truncate text-[15px] font-semibold text-ui-text-primary">Bank of Ideas</h1>
        </Link>

        <nav aria-label="Main" className="mr-auto hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `rounded-md px-2 py-1.5 text-sm font-medium transition-colors lg:px-3 ${
                  isActive
                    ? "bg-ui-surface-2 text-ui-text-primary"
                    : "text-ui-text-secondary hover:bg-ui-surface-2 hover:text-ui-text-primary"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex min-w-0 items-center gap-1 sm:gap-2">
          <ActiveCycleBadge />
          <SoundToggle />
          <ThemeModeSwitch />
          {/* Como no protótipo: criar ideia fica sempre à mão, no topo. */}
          <Link
            to="/ideas/new"
            className="inline-flex shrink-0 items-center rounded-md bg-accent-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-accent-700"
          >
            <span aria-hidden="true">+</span>
            {/* Texto só a partir de lg: em 768px o topo não comporta nav + anel + som + interruptor + texto. */}
            <span className="sr-only lg:not-sr-only lg:ml-1">New idea</span>
          </Link>
          {/* Login (1C): nome, "Profile" e "Sign out". */}
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
