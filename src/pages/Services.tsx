import {CalendarMark} from "../StudioIcons";
import { Examples } from "./Examples";
import { DivisionStage } from "../DivisionStage";
import { choices, priceLabel } from "../serviceMenu";
import { offers } from "../offers";
import { Checkout } from "./Store";
import { serviceCovers } from "../serviceCovers";
import { projectProof } from "../proof";
import { Link, useParams, useSearchParams } from "react-router";
import { ArrowRight, Search, X } from "lucide-react";
import { divisions } from "../model";
import { serviceProof } from "../proof";
import { ProofViewer } from "../ProofViewer";
import {
  Back,
  Cards,
  Kicker,
  catalog,
  Missing,
  useInteractive,
  ServiceArtwork,
} from "../ui";
import { useSessions } from "../studioSessions";

export default function Services({
  recording = false,
}: {
  recording?: boolean;
}) {
  const { catalog: rates, store } = useSessions();
  const items = store ? rates : offers;
  const interactive = useInteractive();
  const { slug = recording ? "recording-session" : undefined } = useParams(),
    [params, setParams] = useSearchParams();
  const search = params.get("q") || "",
    division = divisions.find((d) => d.toLowerCase() === slug),
    s = catalog.find((item) => item.slug === slug);
  const filtered = catalog.filter(
    (s) =>
      (!division || s.division === division) &&
      [
        s.name,
        s.summary,
        s.division,
        s.location,
        s.deliverable,
        ...choices(s.slug, items).map((i) => i.name),
      ]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
  );
  if (s) {
    const options = choices(s.slug, items);
    const term = search.trim().toLowerCase();
    const match = term
      ? options.find((o) => o.name.toLowerCase().includes(term))
      : undefined;
    const selected =
      params.get("item") ||
      match?.slug ||
      (recording ? "recording-2h" : undefined);
    const item = selected
      ? options.find((o) => o.slug === selected)
      : options[0];
    const proof =
      s.slug === "artist-website"
        ? projectProof[
            ["signature", "collective", "universe"].includes(item?.slug || "")
              ? "black-boy-band"
              : "heartz4sale"
          ]
        : serviceProof[s.slug];
    return (
      <div className="wrap page single-service" data-division={s.division}>
        <Back to="/services">All services</Back>
        <div className="purchase-layout">
          <div className="service-intro">
            <Kicker>
              {s.division} · {s.location}
            </Kicker>
            <h1>{s.name}</h1>
            {options.length > 1 && (
              <label className="variant">
                Choose an option
                <select
                  value={item?.slug || ""}
                  onChange={(e) => {
                    const q = new URLSearchParams(params);
                    q.set("item", e.target.value);
                    q.delete("start");
                    setParams(q, { replace: true, preventScrollReset: true });
                  }}
                >
                  {!item && <option value="">Choose a service</option>}
                  {options.map((i) => (
                    <option key={i.slug} value={i.slug}>
                      {i.name}
                      {item?.slug === i.slug ? "" : " · " + priceLabel([i])}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {item && (
              <p className="price-now">
                {priceLabel([item])}
                {item.durationMin > 0 ? " · " + item.durationMin + " min" : ""}
              </p>
            )}
          </div>
          <section className="service-evidence">
            {proof ? (
              <>
                <ProofViewer
                  key={proof.poster}
                  proof={proof}
                  cover={
                    item && ["mobile", "responsive"].includes(item.slug)
                      ? undefined
                      : serviceCovers[s.slug]
                  }
                />
                {s.slug === "artist-website" && (
                  <small>
                    Portfolio reference · Your selected package includes only
                    the features listed in its scope.
                  </small>
                )}
              </>
            ) : (
              <ServiceArtwork service={s} />
            )}
            {s.slug === "portrait-photography" ? (
              <Link
                className="text-link"
                to="/photography?photo=curated-s-genesis-flowers"
              >
                View a portrait session
              </Link>
            ) : s.slug === "short-form-video-editing" ? (
              <Link className="text-link" to="/work/studio-signal">
                Watch a studio edit
              </Link>
            ) : (
              !proof &&
              s.division !== "Visuals" &&
              s.slug !== "mixing-and-mastering" && (
                <p className="fine">
                  Studio imagery · A public sample for this service is pending.
                </p>
              )
            )}
            {(s.slug === "mixing-and-mastering" ||
              s.division === "Visuals") && (
              <Examples division={s.division} service={s.slug} />
            )}
            <details>
              <summary>What we’ll need</summary>
              <p>{s.needs}</p>
              <p>{item?.deliveryScope || s.deliverable}</p>
            </details>
          </section>
          <div className="shop service-pay">
            {item ? (
              <Checkout
                key={item.slug}
                item={item}
                items={items}
                live={!!store}
                hours={store || undefined}
              />
            ) : (
              <p role="status">
                This option is unavailable. Select another service.
              </p>
            )}
            <Link className="text-link" to={"/request/" + s.slug}>
              Request custom work
            </Link>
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
  }
  if (slug && !division) return <Missing />;
  return (
    <div
      className="wrap page service-directory"
      id="offerings"
      tabIndex={-1}
      data-division={division}
    >
      <div className="directory-heading">
        <h1>{division ? division + " services" : "Find a service"}</h1>
        <Link to="/availability"><CalendarMark size={18} aria-hidden="true"/>Availability</Link>
      </div>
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
          <Link to="/services/lessons">Lessons</Link>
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
        <Cards items={filtered} search={search} />
      ) : (
        <p role="status">
          No matches.{" "}
          <Link className="text-link" to="/services">
            Clear all filters
          </Link>
        </p>
      )}
      {division && <DivisionStage division={division} />}
      <Link className="text-link" to="/packages">
        Combine services
      </Link>
      <div className="row rule">
        <h2>Have something else in mind?</h2>
        <Link className="text-link" to="/request/custom">
          Start a custom project <ArrowRight />
        </Link>
      </div>
    </div>
  );
}
