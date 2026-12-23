import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { navigation } from "./navigation";

export default function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 bg-ink text-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6">
          <Link
            to="/"
            onClick={closeMenu}
            className="text-lg font-bold tracking-tight"
          >
            QuantLab
          </Link>

          <nav aria-label="Main" className="hidden h-full gap-1 lg:flex">
            {navigation.map(({ name, path }) => (
              <NavLink
                key={path}
                to={path}
                className={({ isActive }) =>
                  `flex items-center border-b-2 px-3 pt-0.5 text-sm font-medium ${
                    isActive
                      ? "border-white text-white"
                      : "border-transparent text-white/70 hover:text-white"
                  }`
                }
              >
                {name}
              </NavLink>
            ))}
          </nav>

          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen(!menuOpen)}
            className="-mr-2 flex h-11 w-11 items-center justify-center lg:hidden"
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {menuOpen && (
          <nav
            id="mobile-menu"
            aria-label="Main"
            className="absolute inset-x-0 border-t border-white/15 bg-ink px-4 pb-4 shadow-lg lg:hidden"
          >
            {navigation.map(({ name, path }) => (
              <NavLink
                key={path}
                to={path}
                onClick={closeMenu}
                className={({ isActive }) =>
                  `flex h-12 items-center border-b border-white/10 text-base ${
                    isActive ? "font-semibold text-white" : "text-white/75"
                  }`
                }
              >
                {name}
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
        <Outlet />
      </main>
    </div>
  );
}
