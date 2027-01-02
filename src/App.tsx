import { RadioProvider } from "./Radio";
import {
  lazy,
  Suspense,
  useEffect,
  useState,
  useLayoutEffect,
  useRef,
} from "react";
import {
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigationType,
} from "react-router";
import {
  ArrowUpRight,
  ChevronDown,
  X,
  House,
  Briefcase,
  ShoppingBag,
  Workflow,
  UserRound,
} from "lucide-react";
import { divisions } from "./model";
import { Brand, Missing, icons } from "./ui";
import Home from "./pages/Home";
import { canonicalFor, titleFor } from "./metadata";
import { InstallAppButton, PwaStatusBars } from "./components/PwaChrome";
import { useStandaloneMode } from "./pwa";

const Services = lazy(() => import("./pages/Services")),
  Request = lazy(() => import("./pages/Request")),
  Beats = lazy(() => import("./pages/Beats")),
  Work = lazy(() => import("./pages/Work")),
  About = lazy(() => import("./pages/About")),
  Journal = lazy(() => import("./pages/Journal")),
  Academy = lazy(() => import("./pages/Academy")),
  Learning = lazy(() => import("./pages/Learning")),
  Careers = lazy(() => import("./pages/Careers")),
  Lab = lazy(() => import("./pages/Lab")),
  Field = lazy(() => import("./pages/Field")),
  Policy = lazy(() => import("./pages/Policy")),
  PackageBuilder = lazy(() => import("./pages/PackageBuilder")),
  Store = lazy(() => import("./pages/Store")),
  Booking = lazy(() => import("./pages/Booking")),
  PublicDestinations = lazy(() => import("./pages/PublicDestinations"));
const pages = {
  Work: "/work",
  Home: "/",
  Photography: "/photography",
  Catalog: "/catalog",
  Systems: "/systems",
  Account: "/account",
  "Work with us": "/work-with-us",
  About: "/about",
  Journal: "/journal",
  Academy: "/academy",
  Careers: "/careers",
  Lab: "/lab",
  "The Field": "/field",
  Contact: "/contact",
};
const mainLinks = [
  ["Work", "/work", "curated-s-jona-reina-violin"],
  ["Services", "/services", "session-detail"],
  ["Studio", "/about#founders", "curated-s-jona-reina-duo"],
  ["Systems", "/systems", "production-detail"],
  ["Catalog", "/catalog", "curated-s-manhattan-cover"],
  ["Journal", "/journal", "curated-s-night-life-art"],
] as const;
const moreLinks = [
  "Photography",
  "Academy",
  "Lab",
  "The Field",
  "About",
  "Work with us",
  "Careers",
  "Contact",
] as const;

function Directory({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { pathname, hash } = useLocation();
  const [index, select] = useState(
    Math.max(
      0,
      mainLinks.findIndex(
        ([, url]) => url === pathname + hash || pathname.startsWith(url + "/"),
      ),
    ),
  );
  const [name, , frame] = mainLinks[index];
  const photo = "/photos/" + frame + "-small.webp";
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    node.querySelector("button")?.focus({ preventScroll: true });
    return () => node.close();
  }, []);
  return (
    <dialog
      className="directory"
      ref={dialog}
      id="expanded-menu"
      aria-label="Site menu"
      onCancel={close}
      onClick={(e) => {
        if (
          (e.target as Element).closest("a") &&
          !e.metaKey &&
          !e.ctrlKey &&
          !e.shiftKey
        )
          close();
      }}
    >
      <div className="directory-head">
        <Brand />
        <NavLink to="/" end>
          Home
        </NavLink>
        <NavLink to="/account">Account</NavLink>
        <button type="button" aria-label="Close menu" onClick={close}>
          <X aria-hidden="true" />
        </button>
      </div>
      <nav aria-label="Explore">
        <div className="directory-list">
          {mainLinks.map(([label, to], i) => (
            <NavLink
              key={to}
              to={to}
              onFocus={() => select(i)}
              onMouseEnter={() => select(i)}
              aria-current={
                label === "Studio" && hash !== "#founders" ? false : "page"
              }
            >
              <small aria-hidden="true">0{i + 1}</small>
              {label}
              <ArrowUpRight aria-hidden="true" />
            </NavLink>
          ))}
        </div>
        <div className="directory-side">
          <div className="directory-image" aria-hidden="true">
            <img src={photo} key={photo} alt="" />
            <span>
              {name === "Catalog" && photo.includes("manhattan")
                ? "Manhattan · Cover artwork"
                : name === "Studio"
                  ? "Studio"
                  : name}
            </span>
          </div>
          <div className="directory-more">
            {moreLinks.map((label) => (
              <NavLink
                key={label}
                to={pages[label]}
                aria-current={
                  label === "About" && hash === "#founders" ? false : "page"
                }
              >
                {label}
              </NavLink>
            ))}
          </div>
          <Link className="directory-start" to="/request/custom">
            Start a project <ArrowUpRight aria-hidden="true" />
          </Link>
        </div>
      </nav>
    </dialog>
  );
}
function MobileNav() {
  const { pathname, search } = useLocation();
  const standalone = useStandaloneMode();
  const items =
    pathname === "/academy/workspace"
      ? ["Home", "Learn", "Projects", "Lab", "Account"].map((label, i) => ({
          label,
          Icon: [House, Briefcase, ShoppingBag, Workflow, UserRound][i],
          to: i === 4 ? "/account" : pathname + "?view=" + label,
        }))
      : standalone
        ? [
            { label: "Home", to: "/", Icon: House },
            { label: "Explore", to: "/work", Icon: Briefcase },
            { label: "Projects", to: "/packages", Icon: ShoppingBag },
            { label: "Account", to: "/account", Icon: UserRound },
          ]
        : [
            { label: "Home", to: "/", Icon: House },
            { label: "Work", to: "/work", Icon: Briefcase },
            { label: "Catalog", to: "/catalog", Icon: ShoppingBag },
            { label: "Systems", to: "/systems", Icon: Workflow },
            { label: "Account", to: "/account", Icon: UserRound },
          ];
  return (
    <nav className="mobile-nav" aria-label="Mobile primary">
      {items.map(({ label, to, Icon }) => {
        const current =
          pathname === "/academy/workspace"
            ? label === (new URLSearchParams(search).get("view") || "Home")
            : pathname === to ||
              (to !== "/" && pathname.startsWith(to + "/")) ||
              (to === "/work" && pathname === "/photography") ||
              (to === "/catalog" && pathname === "/beats");
        return (
          <Link key={to} to={to} aria-current={current ? "page" : undefined}>
            <Icon size={19} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
function Header() {
  const [menu, toggle] = useState("");
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (menu === "divisions" && e.key === "Escape") {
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
          if (
            menu === "divisions" &&
            !e.currentTarget.contains(e.relatedTarget)
          )
            toggle("");
        }}
        onClick={(e) => {
          if ((e.target as Element).closest("a")) toggle("");
        }}
      >
        <div className="wrap row">
          <Brand />
          <nav className="nav" aria-label="Primary">
            <NavLink to="/" end>
              Home
            </NavLink>
            <NavLink to="/work">Work</NavLink>
            <div className="nav-services">
              <NavLink to="/services">Services</NavLink>
              <button
                aria-label="Service divisions"
                id="divisions"
                aria-expanded={menu === "divisions"}
                aria-controls={
                  menu === "divisions" ? "division-popup" : undefined
                }
                onClick={() => toggle(menu === "divisions" ? "" : "divisions")}
              >
                <ChevronDown size={15} />
              </button>
              {menu === "divisions" && (
                <div className="popup divisions" id="division-popup">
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
                    All services <ArrowUpRight aria-hidden="true" />
                  </Link>
                  <Link to="/availability">Availability</Link>
                  <Link to="/booking">
                    Book a session <ArrowUpRight aria-hidden="true" />
                  </Link>
                </div>
              )}
            </div>
            <NavLink to="/catalog">Catalog</NavLink>
            <NavLink to="/about">About</NavLink>
          </nav>
          <div className="tools">
            <Link className="contact" to="/request/custom">
              Start a project <ArrowUpRight />
            </Link>
            <button
              className="menu"
              id="menu"
              aria-haspopup="dialog"
              aria-label="Open menu"
              aria-expanded={menu === "menu"}
              aria-controls={menu === "menu" ? "expanded-menu" : undefined}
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
          </div>
        </div>
      </header>
      {menu === "menu" && <Directory close={() => toggle("")} />}
      {menu === "divisions" && (
        <div
          className="dismiss"
          onClick={() => {
            document.getElementById(menu)?.focus();
            toggle("");
          }}
        />
      )}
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
          <span>Copyright {new Date().getFullYear()} Intervised</span>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <InstallAppButton compact />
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

function InstalledHomeStrip() {
  return (
    <section className="pwa-home-strip" aria-label="Studio quick launch">
      <div className="wrap">
        <div className="pwa-home-head">
          <div>
            <p className="eyebrow">Your Workspace</p>
            <h2>Create without limits</h2>
          </div>
          <Link className="text-link" to="/account">
            Open account <ArrowUpRight />
          </Link>
        </div>
        <div className="pwa-home-grid">
          <Link className="pwa-home-card" to="/booking">
            <strong>Book a session</strong>
            <span>NYC recording sessions</span>
          </Link>
          <Link className="pwa-home-card" to="/account">
            <strong>Your projects</strong>
            <span>Files, progress &amp; deliveries</span>
          </Link>
          <Link className="pwa-home-card" to="/systems">
            <strong>Soundcraft &amp; Systems</strong>
            <span>Creative toolkit &amp; apps</span>
          </Link>
          <Link className="pwa-home-card" to="/academy">
            <strong>Academy</strong>
            <span>Learn, create &amp; develop</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

export default function App() {
  useReflections();
  const standalone = useStandaloneMode();
  const { pathname,search } = useLocation();
  const bookingQuery=new URLSearchParams(search);
  const session=bookingQuery.get("session")||"recording-2h";
  bookingQuery.delete("session");bookingQuery.set("item",session);
  const travel = useNavigationType();
  const studio = pathname === "/systems/rhythm-cut/workspace";
  return (
    <RadioProvider>
      <div
        className={pathname === "/" ? "home" : ""}
        data-standalone={standalone ? "true" : undefined}
      >
        <a className="skip" href="#content">
          Skip to content
        </a>
        <PwaStatusBars />
        {!studio && <Header key={pathname} />}
        {standalone && pathname === "/" && <InstalledHomeStrip />}
        <main
          data-travel={travel}
          key={"page:" + pathname}
          id="content"
          tabIndex={-1}
        >
          <Suspense
            fallback={
              <p className="wrap page" role="status">
                Loading…
              </p>
            }
          >
            <RouteFocus />
            <Routes>
              <Route index element={<Home />} />
              <Route path="services/:slug?" element={<Services />} />
              <Route path="packages" element={<PackageBuilder />} />
              <Route path="booking" element={bookingQuery.has("request")?<Booking/>:!search?<Services recording/>:<Navigate replace to={"/services/recording-session?"+bookingQuery}/>} />
              {["prices","availability","orders"].map(path=><Route key={path} path={path} element={path==="prices"&&!search?<Services/>:<Store />} />)}
              <Route
                path="request/:slug"
                element={<Request key={pathname} />}
              />
              <Route path="contact" element={<Request key="contact" />} />
              <Route
                path="beats"
                element={<Navigate replace to="/catalog/product/step-dad" />}
              />
              <Route path="catalog/product/:slug" element={<Beats />} />
              {[
                "catalog",
                "catalog/beats",
                "photography",
                "systems",
                "systems/rhythm-cut",
                "systems/rhythm-cut/workspace",
                "account",
                "work-with-us",
              ].map((path) => (
                <Route
                  key={path}
                  path={path}
                  element={<PublicDestinations />}
                />
              ))}
              <Route path="work/:slug?" element={<Work />} />
              <Route path="about" element={<About />} />
              <Route path="about-me" element={<Navigate replace to="/about#founders" />} />
              <Route path="journal/:slug?" element={<Journal />} />
              <Route path="academy" element={<Academy />} />
              <Route path="academy/workspace" element={<Learning />} />
              <Route path="careers" element={<Careers />} />
              <Route path="lab/:slug?" element={<Lab />} />
              <Route path="field/:slug?" element={<Field />} />
              <Route path="terms" element={<Policy />} />
              <Route path="privacy" element={<Policy />} />
              <Route path="*" element={<Missing />} />
            </Routes>
          </Suspense>
        </main>
        {!studio && (
          <>
            <Footer />
            <MobileNav />
          </>
        )}
      </div>
    </RadioProvider>
  );
}

const returns = new Map<
  string,
  { directory: boolean; y: number; href: string; index: number }
>();
function RouteFocus() {
  const { pathname, search, hash, key } = useLocation();
  const action = useNavigationType();
  const identity =
    pathname +
    (pathname === "/about"
      ? new URLSearchParams(search).get("profile") || ""
      : "") +
    hash;
  useEffect(() => {
    function remember(e: MouseEvent) {
      const link = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
      if (
        !link ||
        link.origin !== location.origin ||
        link.hasAttribute("download")
      )
        return;
      const peers = Array.from(document.links).filter(
        (a) => a.href === link.href,
      );
      if (returns.size >= 60) returns.delete(returns.keys().next().value!);
      returns.set(key, {
        directory: !!link.closest("#expanded-menu"),
        y: scrollY,
        href: link.href,
        index: peers.indexOf(link),
      });
    }
    document.addEventListener("click", remember, true);
    return () => document.removeEventListener("click", remember, true);
  }, [key]);
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      pathname !== "/account" &&
      hash.includes("type=recovery") &&
      (hash.includes("access_token=") || hash.includes("error="))
    ) {
      window.location.replace("/account" + hash);
      return;
    }
    document.title = titleFor(pathname);
    document
      .querySelector("link[rel=canonical]")
      ?.setAttribute(
        "href",
        "https://www.intervised.com" + canonicalFor(pathname),
      );
    const saved = action === "POP" ? returns.get(key) : undefined;
    // Hydration can finish after a visitor has already opened the menu.
    if (
      action === "POP" &&
      !saved &&
      !hash &&
      document.activeElement !== document.body &&
      document.activeElement?.closest("header")
    )
      return;
    const target = hash && document.getElementById(hash.slice(1));
    const back =
      saved &&
      Array.from(document.links).filter((a) => a.href === saved.href)[
        saved.index
      ];
    const main = document.querySelector("main");
    if (target) target.tabIndex = -1;
    if (saved) window.scrollTo(0, saved.y);
    else if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
    if (!document.querySelector("dialog[open]"))
      (
        (saved?.directory && document.getElementById("menu")) ||
        back ||
        target ||
        main
      )?.focus({ preventScroll: true });
    // Filter edits replace history entries without moving the cursor.
  }, [identity]);
  return null;
}
