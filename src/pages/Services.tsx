import { DivisionArt } from "../DivisionArt";
import { serviceCovers } from "../serviceCovers";
import { Link, useParams, useSearchParams } from "react-router";
import { ArrowRight, Search, MapPin, Clock, X } from "lucide-react";
import { divisions } from "../model";
import { serviceProof } from "../proof";
import { ProofViewer } from "../ProofViewer";
import {
  Back,
  Button,
  Cards,
  Kicker,
  catalog,
  Missing,
  useInteractive,
  ServiceArtwork,
} from "../ui";
const introductions = {
  Audio: "Record a vocal, refine your mix or prepare a release.",
  Web: "Fix an issue, launch a page or build a home for your work.",
  Visuals: "From portraits on location to the final cut of your video.",
  Systems:
    "Connect your tools, simplify a repetitive task or solve a technical problem.",
};
export default function Services() {
  const interactive = useInteractive();
  const { slug } = useParams(),
    [params, setParams] = useSearchParams();
  const search = params.get("q") || "",
    division = divisions.find((d) => d.toLowerCase() === slug),
    s = catalog.find((item) => item.slug === slug);
  const filtered = catalog.filter(
    (s) =>
      (!division || s.division === division) &&
      [s.name, s.summary, s.division, s.location, s.deliverable]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
  );
  if (s)
    return (
      <div className="wrap page" data-division={s.division}>
        <Back to={"/services/" + s.division.toLowerCase()}>
          {s.division} services
        </Back>
        <div className="split">
          <div className="detail">
            <Kicker>{s.division}</Kicker>
            <h1>{s.name}</h1>
            <p className="lead">{s.summary}</p>
            <div className="meta">
              <span>
                <MapPin />
                {s.location}
              </span>
              <span>
                <Clock />
                {s.timing}
              </span>
            </div>
            <Button to={"/request/" + s.slug}>
              {s.model === "session" ? "Request a session" : "Request service"}
            </Button>
            <p className="fine">Pricing by request. {s.terms}</p>
          </div>
          <div className="scope">
            {serviceProof[s.slug] ? (
              <ProofViewer
                proof={serviceProof[s.slug]}
                cover={serviceCovers[s.slug]}
              />
            ) : (
              <ServiceArtwork service={s} />
            )}
            {s.slug === "portrait-photography" && (
              <Link
                className="text-link"
                to="/photography?photo=curated-s-genesis-flowers"
              >
                View a portrait session
              </Link>
            )}
            {s.slug === "short-form-video-editing" && (
              <Link className="text-link" to="/work/studio-signal">
                Watch a studio edit
              </Link>
            )}
            {s.slug === "mixing-and-mastering" && (
              <p className="fine">
                Ask for a listening sample. No public before-and-after mix is
                available here yet.
              </p>
            )}
            <h2>What’s included</h2>
            <p>{s.deliverable}</p>
            <h3>What we’ll need</h3>
            <p>{s.needs}</p>
            <h3>Outside this scope</h3>
            <p>{s.excluded}</p>
          </div>
        </div>
        <section className="rule">
          <h2>Explore other services</h2>
          <Cards
            items={catalog
              .filter((i) => i !== s)
              .sort(
                (a, b) =>
                  Number(b.division === s.division) -
                  Number(a.division === s.division),
              )
              .slice(0, 4)}
          />
        </section>
      </div>
    );
  if (slug && !division) return <Missing />;
  return (
    <div className="wrap page" data-division={division}>
      <Kicker>Service catalog</Kicker>
      <h1 className="division-heading">
        {division || "Find a service"}
        {division && <DivisionArt division={division} />}
      </h1>
      <p className="lead">
        {division
          ? introductions[division]
          : "Choose a service to see what’s included and request a quote."}
      </p>
      <div className="filters">
        <nav aria-label="Filter by division" className="tabs">
          {["All", ...divisions].map((d) => (
            <Link
              key={d}
              aria-current={(division || "All") === d ? "page" : undefined}
              to={
                (d === "All" ? "/services" : "/services/" + d.toLowerCase()) +
                (search ? "?q=" + encodeURIComponent(search) : "")
              }
            >
              {d}
            </Link>
          ))}
        </nav>
        <label className="search">
          <Search />
          <input
            disabled={!interactive}
            aria-label="Search services"
            placeholder="Search services"
            value={search}
            onChange={(e) =>
              setParams(e.target.value ? { q: e.target.value } : {}, {
                replace: true,
              })
            }
          />
          {search && (
            <button aria-label="Clear search" onClick={() => setParams({})}>
              <X />
            </button>
          )}
        </label>
      </div>
      {filtered.length ? (
        <Cards items={filtered} />
      ) : (
        <p role="status">
          No matches.{" "}
          <Link className="text-link" to="/services">
            Clear all filters
          </Link>
        </p>
      )}
      <p className="fine">
        We’ll agree on pricing and timing with you before work begins.
      </p>
      <div className="row rule">
        <h2>Have something else in mind?</h2>
        <Link className="text-link" to="/request/custom">
          Start a custom project <ArrowRight />
        </Link>
      </div>
    </div>
  );
}
