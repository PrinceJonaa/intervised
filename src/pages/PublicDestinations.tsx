import { RhythmCard, Studio, Guide } from "./RhythmCut";
import { MemberSession } from "./MemberSession";
import { Reviewer } from "../Reviewer";
import { Link, useLocation, useSearchParams } from "react-router";
import { ArrowUpRight } from "lucide-react";
import { Gallery } from "../Photos";
import { packs, productPath, facets, matches } from "../beat-pack";
import { Button, Kicker, Missing } from "../ui";

const systems = [
  {
    name: "Signal Room",
    description: "Build and play an eight-step rhythm using your device.",
    path: "/lab/signal-room",
    action: "Launch instrument",
  },
  {
    name: "Service finder",
    description: "Find the right service and scope for your project.",
    path: "/services",
    action: "Find a service",
  },
];

export default function PublicDestinations() {
  const { pathname, search } = useLocation();
  if (pathname === "/photography")
    return (
      <div className="wrap page">
        <Gallery editorial />
      </div>
    );
  if (pathname === "/catalog" || pathname === "/catalog/beats")
    return <Releases />;
  if (pathname === "/systems/rhythm-cut") return <Guide />;
  if (pathname === "/systems/rhythm-cut/workspace") return <Studio />;
  if (pathname === "/systems")
    return (
      <div className="wrap page">
        <Kicker>Functional tools</Kicker>
        <h1>Systems</h1>
        <p className="lead">Explore the applications you can use today.</p>
        <RhythmCard />
        <div className="destination-grid">
          {systems.map((tool) => (
            <article className="panel destination-panel" key={tool.path}>
              <h2>{tool.name}</h2>
              <p>{tool.description}</p>
              <Button to={tool.path}>{tool.action}</Button>
            </article>
          ))}
        </div>
      </div>
    );
  if (pathname === "/account" && new URLSearchParams(search).has("reviews"))
    return <Reviewer />;
  if (pathname === "/account")
    return (
      <div className="wrap page">
        <Kicker>Member access</Kicker>
        <h1>Account</h1>
        <MemberSession />
        <Button to="/contact?topic=Project%20support">
          Get project support
        </Button>
      </div>
    );
  return (
    <div className="wrap page">
      <Kicker>Intervised</Kicker>
      <h1>Work with us</h1>
      <p className="lead">
        Find the right way to create, collaborate or learn with Intervised.
      </p>
      <div className="destination-grid">
        {[
          [
            "Commission a project",
            "Recording, photography, film, websites and custom systems.",
            "/services",
          ],
          [
            "Collaborate",
            "Tell us about your creative or technical project.",
            "/request/custom",
          ],
          [
            "Learn and contribute",
            "Explore practical projects and learning with the Academy.",
            "/academy",
          ],
          [
            "Contribute work",
            "Share a sample and tell us what you would like to make. Public credit is optional.",
            "/contact?topic=Contribution",
          ],
          [
            "Independent partnership",
            "Discuss a partnership with the studio.",
            "/contact?topic=Partnership",
          ],
        ].map(([title, description, to]) => (
          <article className="panel destination-panel" key={title}>
            <h2>{title}</h2>
            <p>{description}</p>
            <Button to={to}>{title}</Button>
          </article>
        ))}
      </div>
    </div>
  );
}

function Releases() {
  const all = useLocation().pathname === "/catalog";
  const [params, set] = useSearchParams();
  function change(field: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(field, value);
    else next.delete(field);
    set(next, { replace: true });
  }
  const results = packs
    .map((pack) => ({
      pack,
      tracks: pack.tracks.filter((t) => matches(pack, t, params)),
    }))
    .filter((r) => r.tracks.length);
  if (!all && !packs.length) return <Missing />;
  return (
    <div className="wrap page">
      <Kicker>Intervised catalog</Kicker>
      <h1>{all ? "Catalog" : "Beat packs"}</h1>
      <p className="lead">
        Listen, download or ask about licensing. For custom work,{" "}
        <Link className="text-link" to="/services">
          explore services
        </Link>
        .
      </p>
      {all ? (
        packs.length > 0 && (
          <h2>
            <Link to="/catalog/beats">
              Beat packs <ArrowUpRight size={18} />
            </Link>
          </h2>
        )
      ) : (
        <Link className="text-link" to="/catalog">
          All catalog releases
        </Link>
      )}
      {packs.length > 0 && (
        <div className="release-tools">
          <label>
            Search music
            <input
              type="search"
              placeholder="Pack or track"
              value={params.get("q") || ""}
              onChange={(e) => change("q", e.target.value)}
            />
          </label>
          {facets.map((f) => {
            const options = [
              ...new Set(
                packs
                  .flatMap((p) => p.tracks.map((t) => t[f]))
                  .filter((v) => v !== undefined),
              ),
            ].sort((a, b) =>
              String(a).localeCompare(String(b), "en", { numeric: true }),
            );
            return (
              options.length > 0 && (
                <label key={f}>
                  {f === "bpm" ? "BPM" : f[0].toUpperCase() + f.slice(1)}
                  <select
                    value={params.get(f) || ""}
                    onChange={(e) => change(f, e.target.value)}
                  >
                    <option value="">All</option>
                    {options.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
              )
            );
          })}
          <button
            className="text-link"
            onClick={() => set({}, { replace: true })}
          >
            Clear filters
          </button>
        </div>
      )}
      <p role="status">
        {results.length
          ? results.length + " " + (results.length === 1 ? "pack" : "packs")
          : "No matching releases"}
      </p>
      <div className="destination-grid">
        {results.map(({ pack, tracks }) => (
          <Link
            key={pack.slug}
            className="destination-card"
            to={productPath(pack)}
          >
            <img loading="lazy" src={pack.artwork} alt="" />
            <div>
              <h3>{pack.name}</h3>
              <p>
                {tracks.length === pack.tracks.length
                  ? tracks.length + " instrumentals · MP3 pack"
                  : tracks.map((t) => t.title).join(" · ")}
              </p>
              <span className="text-link">
                Listen and explore <ArrowUpRight />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
