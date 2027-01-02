import { ServiceDemo } from "./Experiment";
import { Glossary } from "./Glossary";
import { lazy, Suspense, useState } from "react";
import { useLocation } from "react-router";
const ApiLesson = lazy(() => import("./ApiLesson"));
import { outcomes, titles, packages, examples } from "../discovery";
import { CalendarMark } from "../StudioIcons";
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
  const incoming = useLocation().state?.notes;
  const [notes, setNotes] = useState<string>(
    typeof incoming === "string" ? incoming : "",
  );
  const [notice, setNotice] = useState("");
  const items = store ? rates : offers;
  const interactive = useInteractive();
  const { slug = recording ? "recording-session" : undefined } = useParams(),
    [params, setParams] = useSearchParams();
  const search = params.get("q") || "",
    division = divisions.find((d) => d.toLowerCase() === slug),
    s = catalog.find((item) => item.slug === slug);
  const goal = params.get("goal") || "";
  const group = Object.hasOwn(outcomes, goal) ? outcomes[goal] : undefined;
  function filter(key: string, value: string) {
    const q = new URLSearchParams(params);
    if (value) q.set(key, value);
    else q.delete(key);
    setParams(q, { replace: true, preventScrollReset: true });
  }
  const filtered = catalog.filter(
    (s) =>
      (!group || group.includes(s.slug)) &&
      (!division || s.division === division) &&
      [
        s.name,
        titles[s.slug],
        s.summary,
        s.division,
        s.location,
        s.deliverable,
        ...choices(s.slug, items).flatMap((i) => [i.name, packages[i.slug]]),
      ]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
  );
  if (group)
    filtered.sort((a, b) => group.indexOf(a.slug) - group.indexOf(b.slug));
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
            <h1>
              {(item && item !== options[0] && packages[item.slug]) ||
                titles[s.slug] ||
                s.name}
            </h1>
            {titles[s.slug] && (
              <small className="service-term">
                {item && item !== options[0] ? item.name : s.name}
              </small>
            )}
            <p className="plain-intro">
              {(item && examples[item.slug]) || s.summary}
            </p>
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
                      {packages[i.slug] || i.name}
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
            {item?.slug === "api" ? (
              <>
                <Suspense fallback={<p>Loading demo…</p>}>
                  <ApiLesson
                    savedNotes={notes}
                    onApply={(brief) => {
                      if (notes.includes(brief)) {
                        setNotice("Already in your checkout brief.");
                        return;
                      }
                      const next = [notes, brief].filter(Boolean).join("\n");
                      if (next.length > 2000) {
                        setNotice(
                          "Shorten your checkout notes to make room for this idea.",
                        );
                        return;
                      }
                      setNotes(next);
                      setNotice("Added. You can edit the brief in checkout.");
                    }}
                  />
                </Suspense>
                <p role="status">{notice}</p>
                <Link
                  to="/academy?lesson=api"
                  state={{ notes }}
                  className="text-link"
                >
                  Continue in Academy
                </Link>
              </>
            ) : proof ? (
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
              item?.slug !== "api" &&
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
            <ServiceDemo
              key={"demo-" + item?.slug}
              service={s.slug}
              item={item?.slug}
            />
            <Glossary
              key={item?.slug || s.slug}
              division={s.division}
              item={item?.slug}
            />
            <div className="delivery">
              <strong>What you get</strong>
              <p>
                {item?.slug === "api"
                  ? "One documented request in an existing project, tested with sample data. Includes error handling and setup notes."
                  : item?.deliveryScope || s.deliverable}
              </p>
            </div>
            <details>
              <summary>What we’ll need</summary>
              <p>
                {item?.slug === "api"
                  ? "The two apps, a link to the provider’s instructions and a sample of the information you want to exchange. Leave out passwords and private keys."
                  : s.needs}
              </p>
            </details>
            <details>
              <summary>What’s outside this package</summary>
              <p>
                {item?.slug === "api"
                  ? "Extra connections, automatic background updates and third-party fees require separate planning."
                  : s.excluded}
              </p>
            </details>
          </section>
          <div className="shop service-pay">
            {item ? (
              <Checkout
                key={item.slug}
                brief={
                  item.slug === "api" ? { notes, change: setNotes } : undefined
                }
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
            <Link
              className="text-link"
              state={item?.slug === "api" ? { notes } : undefined}
              to={"/request/" + s.slug}
            >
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
        <Link to="/availability">
          <CalendarMark size={18} aria-hidden="true" />
          Availability
        </Link>
      </div>
      <div className="goal">
        <label htmlFor="outcome">What are you trying to do?</label>
        <select
          id="outcome"
          value={group ? goal : ""}
          onChange={(e) => filter("goal", e.target.value)}
        >
          <option value="">All goals</option>
          {Object.keys(outcomes).map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        {goal === "Learn a skill" && (
          <Link to="/academy" className="text-link">
            Explore free lessons
          </Link>
        )}
        {goal === "Help me decide" && (
          <Link to="/request/custom" className="text-link">
            Describe your project
          </Link>
        )}
      </div>
      <div className="filters">
        <nav aria-label="Filter by division" className="tabs">
          {["All", ...divisions].map((d) => (
            <Link
              key={d}
              aria-current={(division || "All") === d ? "page" : undefined}
              to={
                (d === "All" ? "/services" : "/services/" + d.toLowerCase()) +
                (params.size ? "?" + params.toString() : "")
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
            onChange={(e) => filter("q", e.target.value)}
          />
          {search && (
            <button aria-label="Clear search" onClick={() => filter("q", "")}>
              <X />
            </button>
          )}
        </label>
      </div>
      {filtered.length ? (
        <Cards
          focusItems={
            goal === "Sell online"
              ? ["payments", "commerce", "checkout"]
              : undefined
          }
          items={filtered}
          search={search}
        />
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
