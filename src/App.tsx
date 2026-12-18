import { lazy, Suspense, useEffect, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation } from "react-router";
import { ArrowUpRight, ChevronDown, X } from "lucide-react";
import { divisions } from "./model";
import { Brand, Missing, icons } from "./ui";
import Home from "./pages/Home";
import { titleFor } from "./metadata";

const Services = lazy(() => import("./pages/Services")),
  Request = lazy(() => import("./pages/Request")),
  Beats = lazy(() => import("./pages/Beats")),
  Work = lazy(() => import("./pages/Work")),
  About = lazy(() => import("./pages/About")),
  Journal = lazy(() => import("./pages/Journal")),
  Academy = lazy(() => import("./pages/Academy")),
  Careers = lazy(() => import("./pages/Careers")),
  Lab = lazy(() => import("./pages/Lab")),
  Field = lazy(() => import("./pages/Field")),
  Policy = lazy(() => import("./pages/Policy"));
const pages = {
  Work: "/work",
  Beats: "/beats",
  About: "/about",
  Journal: "/journal",
  Academy: "/academy",
  Careers: "/careers",
  Lab: "/lab",
  "The Field": "/field",
  Contact: "/contact",
};
function Header() {
  const [menu, toggle] = useState("");
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        toggle("");
        document.getElementById(menu)?.focus();
      }
    }
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [menu]);
  return (
    <>
      <header
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) toggle("");
        }}
        onClick={(e) => {
          if ((e.target as Element).closest("a")) toggle("");
        }}
      >
        <div className="wrap row">
          <Brand />
          <nav className="nav" aria-label="Primary">
            <NavLink to="/work">Work</NavLink>
            <div className="nav-services">
              <NavLink to="/services">Services</NavLink>
              <button
                aria-label="Service divisions"
                id="divisions"
                aria-expanded={menu === "divisions"}
                onClick={() => toggle(menu === "divisions" ? "" : "divisions")}
              >
                <ChevronDown size={15} />
              </button>
              {menu === "divisions" && (
                <div className="popup divisions">
                  {divisions.map((d) => {
                    const Icon = icons[d];
                    return (
                      <Link key={d} to={"/services/" + d.toLowerCase()}>
                        <Icon />
                        {d}
                      </Link>
                    );
                  })}
                  <Link to="/services">
                    All services <ArrowUpRight />
                  </Link>
                </div>
              )}
            </div>
            <NavLink to="/beats">Beats</NavLink>
            <NavLink to="/about">About</NavLink>
          </nav>
          <div className="tools">
            <Link className="contact" to="/request/custom">
              Start a project <ArrowUpRight />
            </Link>
            <button
              className="menu"
              id="menu"
              aria-label={menu === "menu" ? "Close menu" : "Open menu"}
              aria-expanded={menu === "menu"}
              onClick={() => toggle(menu === "menu" ? "" : "menu")}
            >
              {menu === "menu" ? (
                <X />
              ) : (
                <svg
                  width="26"
                  height="22"
                  viewBox="0 0 26 22"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                >
                  <path d="M1 7h24M1 15h24" />
                </svg>
              )}
            </button>
            {menu === "menu" && (
              <nav className="popup" aria-label="Explore">
                <Link to="/request/custom">
                  Start a project <ArrowUpRight />
                </Link>
                <Link to="/work">
                  Work <ArrowUpRight />
                </Link>
                <Link to="/services">
                  Services <ArrowUpRight />
                </Link>
                <Link to="/beats">
                  Beats <ArrowUpRight />
                </Link>
                <Link to="/about">
                  About <ArrowUpRight />
                </Link>
                <div className="menu-secondary">
                  {Object.entries(pages)
                    .filter(
                      ([label]) =>
                        label !== "Work" &&
                        label !== "About" &&
                        label !== "Beats",
                    )
                    .map(([name, to]) => (
                      <Link key={to} to={to}>
                        {name}
                      </Link>
                    ))}
                </div>
              </nav>
            )}
          </div>
        </div>
      </header>
      {menu && <div className="dismiss" onClick={() => toggle("")} />}
    </>
  );
}
function Footer() {
  return (
    <footer>
      <div className="wrap">
        <div className="footer-grid">
          <div>
            <Brand />
            <p>
              New York City & remote
              <br />
              By request, subject to availability.
            </p>
          </div>
          <nav aria-label="Footer">
            <Link to="/services">Services</Link>
            {Object.entries(pages).map(([name, to]) => (
              <Link key={name} to={to}>
                {name}
              </Link>
            ))}
          </nav>
          <Link to="/contact" className="text-link">
            Get in touch <ArrowUpRight />
          </Link>
        </div>
        <div className="row legal">
          <span>© {new Date().getFullYear()} Intervised</span>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/field">
            <em>Mutually Envisioned</em>
          </Link>
        </div>
      </div>
    </footer>
  );
}
function useReflections() {
  useEffect(() => {
    const motion = matchMedia(
      "(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)",
    );
    function follow(e: PointerEvent) {
      if (!motion.matches || !(e.target instanceof Element)) return;
      const surface = e.target.closest<HTMLElement>(
        ".media-dock, .button, .contact, .menu, .nav, .tabs > *, .card, .frame",
      );
      if (!surface) return;
      const rect = surface.getBoundingClientRect();
      surface.style.setProperty("--glint-x", e.clientX - rect.left + "px");
      surface.style.setProperty("--glint-y", e.clientY - rect.top + "px");
    }
    document.addEventListener("pointermove", follow, { passive: true });
    return () => document.removeEventListener("pointermove", follow);
  }, []);
}

export default function App() {
  useReflections();
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = titleFor(pathname);
    const canonical = document.querySelector("link[rel=canonical]");
    canonical?.setAttribute("href", "https://www.intervised.com" + pathname);
    if (location.hash === "#founders")
      document.getElementById("founders")?.scrollIntoView();
    else window.scrollTo(0, 0);
    document.querySelector("main")?.focus({ preventScroll: true });
  }, [pathname]);
  return (
    <div className={pathname === "/" ? "home" : ""}>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <Header key={pathname} />
      <main id="content" tabIndex={-1}>
        <Suspense
          fallback={
            <p className="wrap page" role="status">
              Loading…
            </p>
          }
        >
          <Routes>
            <Route index element={<Home />} />
            <Route path="services/:slug?" element={<Services />} />
            <Route path="request/:slug" element={<Request key={pathname} />} />
            <Route path="contact" element={<Request key="contact" />} />
            <Route path="beats" element={<Beats />} />
            <Route path="work/:slug?" element={<Work />} />
            <Route path="about" element={<About />} />
            <Route path="journal/:slug?" element={<Journal />} />
            <Route path="academy" element={<Academy />} />
            <Route path="careers" element={<Careers />} />
            <Route path="lab/:slug?" element={<Lab />} />
            <Route path="field/:slug?" element={<Field />} />
            <Route path="terms" element={<Policy />} />
            <Route path="privacy" element={<Policy />} />
            <Route path="*" element={<Missing />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
