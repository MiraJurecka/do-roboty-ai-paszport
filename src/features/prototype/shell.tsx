import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import {
  Menu,
  ArrowUpRight,
  Cookie,
  X,
  BriefcaseBusiness,
  UserRound,
  Bookmark,
  FileText,
  Users,
  Building2,
  Settings,
  LayoutDashboard,
} from "lucide-react";
import { BrandMark } from "@/features/public/brand-mark";
import { Button, buttonVariants } from "@/components/ui/button";
import { currentPerson } from "./model";
import { usePrototype } from "./store";
import { cn } from "@/lib/utils";
import posthog from "posthog-js";
import { getAnalyticsConsent, setAnalyticsConsent, isPublicAnalyticsEnvironment } from "@/lib/analytics";
const publicRoleEntries = [
  { role: "candidate", label: "Strefa kandydata", workspace: "/app" },
  { role: "employer", label: "Strefa pracodawcy", workspace: "/app/oferty" },
] as const;
const activeRoleText = "rounded-[10px] bg-[var(--gui-color-1)] px-2 text-foreground";

export function Notice({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="prototype-notice">
      {children}
    </div>
  );
}
export function PageTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="page-heading">
      <h1>{children}</h1>
      {action}
    </div>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="prototype-panel">{children}</div>;
}
export function NotFound() {
  return (
    <section className="prototype-section">
      <h1>Nie znaleziono strony</h1>
      <p className="my-5">Ten adres nie prowadzi do dostępnej oferty lub aplikacji.</p>
      <Link className={buttonVariants()} to="/oferty">
        Wróć do ofert
      </Link>
    </section>
  );
}
const candidateNav = [
  ["/app", "Przegląd", LayoutDashboard],
  ["/app/profil", "Profil", UserRound],
  ["/app/zapisane", "Zapisane oferty", Bookmark],
  ["/app/aplikacje", "Moje aplikacje", FileText],
  ["/app/paszport", "Paszport", FileText],
] as const;
const employerNav = [
  ["/app", "Przegląd", LayoutDashboard],
  ["/app/oferty", "Moje oferty", BriefcaseBusiness],
  ["/app/kandydaci", "Kandydaci", Users],
  ["/app/porownanie", "Porównaj zgłoszenia", Users],
  ["/app/organizacja", "Organizacja", Building2],
] as const;
export function Shell() {
  const { state, issue, error, clearError } = usePrototype();
  const person = currentPerson(state);
  const { pathname, search } = useLocation();
  const audience = pathname.startsWith("/auth/")
    ? new URLSearchParams(search).get("audience")
    : null;
  const workspace = pathname.startsWith("/app") && person;
  const [menuAt, setMenuAt] = useState<string | null>(null);
  const [analyticsConsent, setConsent] = useState(getAnalyticsConsent());
  const posthogToken = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  function chooseAnalyticsConsent(next: "accepted" | "declined") {
    setAnalyticsConsent(next);
    setConsent(next);
    if (!posthogToken) return;
    if (next === "accepted") posthog.opt_in_capturing();
    else posthog.opt_out_capturing();
  }
  const main = useRef<HTMLElement>(null);
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (lastPath.current !== pathname) {
      clearError();
      main.current?.focus();
      window.scrollTo(0, 0);
      lastPath.current = pathname;
    }
  }, [pathname, clearError]);
  const nav =
    person?.role === "employer"
      ? employerNav
      : person?.role === "operator"
        ? ([
            ["/app/eksperyment-ab", "Symulacja testu A/B", LayoutDashboard],
            ["/app/case", "Materiały case study", FileText],
            ["/app/wyniki-paszportu", "Wyniki Paszportu", LayoutDashboard],
          ] as const)
        : candidateNav;
  const content = (
    <>
      <div className={workspace ? undefined : "mx-auto max-w-[1280px] px-5 pt-4 lg:px-8"}>
        <aside aria-label="Informacja o prototypie" className="prototype-notice">
          Konto demonstracyjne. Wpisuj wyłącznie fikcyjne dane — bez prawdziwych danych osobowych
          i poufnych informacji. Widoczność i przełączanie kont służą do demonstracji, nie stanowią
          zabezpieczenia produkcyjnego. Scenariusz jest zapisany w tej przeglądarce.
        </aside>
      </div>
      <>
        {issue && (
          <Notice>
            {issue}{" "}
            <Link className="underline" to="/app/settings">
              Ustawienia danych
            </Link>
          </Notice>
        )}
      </>
      {error && (
        <p className="prototype-error" role="alert">
          {error}
        </p>
      )}
      <div key={`${state.activePersonId}:${pathname}`}>
        <Outlet />
      </div>
      {posthogToken &&
        isPublicAnalyticsEnvironment() &&
        analyticsConsent === null && (
          <aside
            role="dialog"
            aria-label="Zgoda na analitykę"
            className="analytics-consent"
          >
            <div className="analytics-consent-copy">
              <span className="analytics-consent-icon" aria-hidden="true">
                <Cookie />
              </span>
              <div>
                <p className="analytics-consent-kicker">Małe ciasteczko, większa troska o UX</p>
                <h2>Daj nam szansę zrobić stronę lepszą dla Ciebie.</h2>
                <p>
                  Zbieramy lekką, anonimową analitykę — które ekrany działają i gdzie użytkownicy się
                    zatrzymują. Bez nagrywania ekranu, treści aplikacji i identyfikatorów osób.
                </p>
              </div>
            </div>
            <div className="analytics-consent-actions">
              <Link to="/polityka-prywatnosci" className="analytics-consent-details">
                Jak to działa
              </Link>
              <Button variant="outline" onClick={() => chooseAnalyticsConsent("declined")}>
                Nie teraz
              </Button>
              <Button onClick={() => chooseAnalyticsConsent("accepted")}>
                Jasne, pomogę
              </Button>
            </div>
          </aside>
        )}
    </>
  );
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <a
        href="#main"
        className="skip-link"
        onClick={(e) => {
          e.preventDefault();
          main.current?.focus();
        }}
      >
        Przejdź do treści
      </a>
      {workspace ? (
        <div className="app-frame">
          <div className="mobile-header">
            <Link to="/" className="brand">
              <BrandMark />
              DoRoboty.ai
            </Link>
            <Button
              aria-label={menuAt === pathname ? "Zamknij menu" : "Otwórz menu"}
              aria-expanded={menuAt === pathname}
              aria-controls="workspace-nav"
              variant="ghost"
              size="icon"
              onClick={() => setMenuAt(menuAt === pathname ? null : pathname)}
            >
              {menuAt === pathname ? <X /> : <Menu />}
            </Button>
          </div>
          <aside
            className={`sidebar ${menuAt === pathname ? "sidebar-open" : ""}`}
            onKeyDown={(e) => {
              if (e.key === "Escape") setMenuAt(null);
            }}
          >
            <Link className="brand" to="/">
              <BrandMark />
              DoRoboty.ai
            </Link>
            <div className="workspace-label">
              <span className="workspace-avatar">{person.name[0]}</span>
              <div>
                <strong>{person.name}</strong>
                <span>{person.headline}</span>
              </div>
            </div>
            <nav id="workspace-nav" aria-label="Panel użytkownika">
              {nav.map(([to, label, Icon]) => (
                <NavLink
                  end={to === "/app"}
                  key={to}
                  to={to}
                  onClick={() => setMenuAt(null)}
                  className={({ isActive }) => `nav-link ${isActive ? "nav-active" : ""}`}
                >
                  <Icon className="size-4" />
                  {label}
                </NavLink>
              ))}
              <NavLink
                to="/app/settings"
                onClick={() => setMenuAt(null)}
                className={({ isActive }) => `nav-link ${isActive ? "nav-active" : ""}`}
              >
                <Settings className="size-4" />
                Ustawienia
              </NavLink>
              <Link className="nav-link" to="/oferty">
                Wszystkie oferty
              </Link>
              <Link className="nav-link" to="/auth/sign-in">
                Zmień konto
              </Link>
            </nav>
          </aside>
          <div className="workspace">
            <div className="topbar">
              <span className={person.role !== "operator" ? activeRoleText : undefined}>
                {person.role === "candidate"
                  ? "Strefa kandydata"
                  : person.role === "employer"
                    ? "Strefa pracodawcy"
                    : "Case study"}
              </span>
              <Link to="/auth/sign-in">
                <span>{person.name}</span>
                <span className="text-muted-foreground"> · Zmień konto</span>
              </Link>
            </div>
            <main id="main" ref={main} tabIndex={-1} className="main-content outline-none">
              {content}
            </main>
          </div>
        </div>
      ) : (
        <>
          <header className="bg-background/95 shadow-[var(--gui-divider-bottom-shadow)] backdrop-blur supports-[backdrop-filter]:bg-background/80">
            <div className="mx-auto flex max-w-[1360px] flex-col items-center justify-center gap-3 px-5 py-3 md:flex-row md:justify-between lg:px-8">
              <Link
                className="flex items-center gap-2.5 text-base font-semibold tracking-[var(--gui-tracking-s)]"
                to="/"
                aria-label="DoRoboty.ai — strona główna"
              >
                <BrandMark />
                <span>DoRoboty.ai</span>
              </Link>
              <nav aria-label="Główna nawigacja" className="flex flex-wrap justify-center gap-x-4">
                {publicRoleEntries.map(({ role, label, workspace }) => (
                  <Link
                    key={role}
                    to={person?.role === role ? workspace : `/auth/sign-in?audience=${role}`}
                    aria-current={audience === role ? "true" : undefined}
                    className={cn(
                      "inline-flex min-h-9 items-center text-sm font-semibold underline-offset-4 [--control-hover-bg:transparent] focus-visible:underline",
                      audience === role
                        ? `${activeRoleText} [--control-hover-bg:var(--gui-color-1)] [--control-hover-text:var(--foreground)]`
                        : "text-foreground [--control-hover-text:var(--foreground)]",
                    )}
                  >
                    {label}
                  </Link>
                ))}
              </nav>
            </div>
          </header>
          <main id="main" ref={main} tabIndex={-1} className="outline-none">
            {content}
          </main>
          <footer className="bg-muted/40 text-foreground shadow-[var(--gui-divider-top-shadow)]">
            <div className="mx-auto grid max-w-[1360px] gap-10 px-5 py-12 sm:grid-cols-2 lg:px-8">
              <div>
                <p className="text-base font-semibold">DoRoboty.ai</p>
                <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground">
                  Praca dla ludzi, którzy potrafią z AI zbudować coś wartościowego — nie tylko
                  wpisać je do CV.
                </p>
              </div>
              <nav
                aria-label="Stopka"
                className="flex flex-wrap content-start gap-x-6 gap-y-3 text-sm text-muted-foreground sm:justify-end"
              >
                <Link to="/oferty">Oferty</Link>
                <Link to="/metodologia">Metodologia</Link>
                <Link to="/polityka-prywatnosci">Prywatność</Link>
                <Link className="inline-flex items-center gap-1" to="/auth/sign-in">
                  Strefa case <ArrowUpRight className="size-4" />
                </Link>
              </nav>
            </div>
            <div className="px-5 py-4 text-xs text-muted-foreground shadow-[var(--gui-divider-top-shadow)] lg:px-8">
              <div className="mx-auto max-w-[1360px]">
                © {new Date().getFullYear()} DoRoboty.ai — od Superhero.tech
              </div>
            </div>
          </footer>
        </>
      )}
    </div>
  );
}
