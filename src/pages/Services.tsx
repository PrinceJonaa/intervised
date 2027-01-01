import { Examples } from "./Examples";
import { DivisionStage } from "../DivisionStage";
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
import { useSessions, money } from "../studioSessions";

const destinations:Record<string,string>={
"youtube-episode-editing":"item=episode","ai-video-enhancement":"item=enhance","website-bug-fix":"group=Repairs","recording-session":"group=Recording","mixing-and-mastering":"group=Mixing and mastering","artist-website":"group=Artist websites","landing-page":"item=launch","dns-email-configuration":"item=dns","portrait-photography":"group=Shoots","on-location-filming":"group=Shoots","short-form-video-editing":"group=Artwork and edits","technical-research":"group=Research","api-integration":"item=api","ai-agent-mcp-integration":"group=Integrations","local-ai-setup":"item=local","ai-workflow-setup":"item=automation","computer-troubleshooting":"item=help"}
const menus:Record<string,string[]>={Audio:["Recording","Mixing and mastering","Release packages"],Visuals:["Artwork and edits","Shoots"],Web:["Artist websites","Repairs"],Systems:["Integrations","Research","Lessons"]}
function RecordingOffer() {
  const {services, state} = useSessions();
  const item = services.find(s => s.slug === "recording-2h");
  return <>
    {item && <p className="lead">{money(item.priceCents)} estimated total · {money(Math.ceil(item.priceCents / 2))} deposit option</p>}
    <Button to={item ? "/booking?session=recording-2h" : "/booking"}>
      {item ? "Choose a time" : "See available sessions"}
    </Button>
    <p className="fine">{state === "offline" && "Showing estimated rates. "}The studio confirms your time and terms before payment.</p>
    <Link className="text-link" to="/request/recording-session">Ask about a custom session</Link>
  </>;
}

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
            {s.slug === "recording-session" && <p><Link className="text-link" to="/prices?group=Recording">All recording rates and checkout</Link></p>}
            {s.slug === "recording-session" ? <RecordingOffer /> : <>
              {destinations[s.slug]&&<Button to={"/prices?"+destinations[s.slug]}>See prices and book</Button>}
              <p><Link className="text-link" to={"/request/"+s.slug}>Request custom work</Link></p>
            </>}
          </div>
          <div className="scope">
            {(s.slug==="mixing-and-mastering"||s.division==="Visuals")&&<Examples division={s.division}/>}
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
      {division ? (
        <DivisionStage division={division} />
      ) : (
        <>
          <Kicker>Service catalog</Kicker>
          <h1>Find a service</h1>
          <p className="lead">
            Choose a package, check openings or plan a custom project.
          </p>
          <p>
            <Link className="text-link" to="/booking">
              Choose a recording session and time <ArrowRight aria-hidden="true" />
            </Link>
          </p><p>
            <Link className="text-link" to="/packages">
              Build a package and check availability <ArrowRight aria-hidden="true" />
            </Link>
          </p>
        </>
      )}
      {division === "Audio" && (
        <p><Link className="text-link" to="/booking">Choose a recording time <ArrowRight aria-hidden="true" /></Link></p>
      )}
      {division && (
        <h2 className="division-list" id="offerings" tabIndex={-1}>
          {division} services
        </h2>
      )}
      <nav className="tabs" aria-label="Rates">
      <Link to="/prices">All prices</Link>{division&&menus[division]?.map(m=><Link key={m} to={"/prices?group="+encodeURIComponent(m)}>{m}</Link>)}
      <Link to="/availability">Availability</Link></nav>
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
