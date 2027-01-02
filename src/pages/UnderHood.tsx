import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  ArrowUpRight,
  CalendarDays,
  Clock,
  Database,
  LockKeyhole,
  Monitor,
  Receipt,
  Server,
  Smartphone,
  WalletCards,
} from "lucide-react";
import { series } from "../learningModel";
import { call, mark, useLibrary } from "../learningStore";
import { LearnNav, Profile } from "./MyLearning";
import { VisualLesson } from "./VisualLesson";

const illustrations = [
  [WalletCards, Server, Receipt],
  [CalendarDays, Clock, Smartphone],
  [Monitor, LockKeyhole, Database],
];
const labels = [
  ["Order", "Check", "Receipt"],
  ["Calendar", "Hold", "Studio"],
  ["Device", "Session", "Library"],
];
export default function UnderHood() {
  const [params] = useSearchParams();
  const id = params.get("episode");
  const index = series.findIndex((ep) => ep.id === id),
    episode = series[index];
  const { scope, expires } = useLibrary();
  const [data, setData] = useState<{
      scope: string;
      steps: string[][];
      examples: string[];
    }>(),
    [retry, again] = useState(0),
    [error, fail] = useState(false);
  const [mode, choose] = useState(0);
  const [inputs, setInputs] = useState<Record<number, number>>({});
  useEffect(() => {
    setData(undefined);
    fail(false);
    if (!scope || !episode) return;
    let active = true;
    call("episode", { id: episode.id })
      .then((r) => {
        if (
          !Array.isArray(r.steps) ||
          r.steps.length !== episode.sections.length
        )
          throw Error();
        if (active) setData({ steps: r.steps, scope, examples: r.examples });
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [episode, scope, expires, retry]);
  const steps = scope && data?.scope === scope ? data.steps : null;
  return (
    <div className="wrap page learn-page">
      <LearnNav />
      <p className="kicker">Intervised Academy · Season 01</p>
      <h1>{episode?.title || "Under the Hood"}</h1>
      <p>
        {episode?.summary ||
          "Take apart three studio systems. Follow the flow, change one condition and see how the outcome changes."}
      </p>
      {episode && scope && (
        <>
          <div className="learn-actions" aria-label="Explanation" role="group">
            {["Simple", "Technical", "Builder"].map((label, i) => (
              <button
                key={label}
                aria-pressed={mode === i}
                onClick={() => choose(i)}
              >
                {label}
              </button>
            ))}
          </div>
          {steps ? (
            <VisualLesson
              key={scope}
              id={episode.id}
              title="Under the Hood · Simulation"
              scenes={episode.sections}
            >
              {(i, go) => {
                const row = steps[i],
                  selected = inputs[i] || 0;
                const Icon =
                  illustrations[index][Math.floor((i * 3) / steps.length)];
                return (
                  <div className="machine">
                    <nav
                      className="machine-map"
                      aria-label="Explore system components"
                    >
                      {illustrations[index].map((Symbol, j) => (
                        <button
                          key={j}
                          type="button"
                          onClick={() => go(Math.ceil((j * steps.length) / 3))}
                          aria-current={
                            Math.floor((i * 3) / steps.length) === j
                              ? "step"
                              : undefined
                          }
                        >
                          <Symbol aria-hidden="true" />
                          {labels[index][j]}
                        </button>
                      ))}
                    </nav>
                    <div className="flow-chart" aria-live="polite">
                      <div>
                        <small>Input</small>
                        {row[selected ? 5 : 3]}
                      </div>
                      <svg viewBox="0 0 80 68" aria-hidden="true">
                        <path d="M0 34H80" />
                        <circle cx="40" cy="34" r="27" />
                      </svg>
                      <Icon aria-hidden="true" />
                      <div key={selected}>
                        <small>Result</small>
                        {row[selected ? 6 : 4]}
                      </div>
                    </div>
                    <div className="learn-actions">
                      {[0, 1].map((n) => (
                        <button
                          type="button"
                          key={n}
                          aria-pressed={selected === n}
                          onClick={() => {
                            setInputs({ ...inputs, [i]: n });
                            mark(episode.id, i, "tried");
                          }}
                        >
                          {row[n ? 5 : 3]}
                        </button>
                      ))}
                    </div>
                    <p aria-live="polite">{row[mode]}</p>
                    {mode === 2 && (
                      <div className="logic">
                        <small>Decision example · Pseudocode</small>
                        <code>{data?.examples?.[i]}</code>
                      </div>
                    )}
                    <small>
                      Illustration only. No real payments, bookings or account
                      changes.
                    </small>
                  </div>
                );
              }}
            </VisualLesson>
          ) : error ? (
            <button className="button" onClick={() => again(retry + 1)}>
              Retry episode
            </button>
          ) : (
            <p role="status">Opening your episode…</p>
          )}
        </>
      )}
      {!scope && (
        <>
          <p>
            Episode access is included with a free profile. Public lessons and
            practice remain open to everyone.
          </p>
          <Profile />
        </>
      )}
      <div className="episode-list">
        {series.map((e, i) => (
          <Link
            className="learn-row"
            key={e.id}
            to={"/academy?episode=" + e.id}
            aria-current={episode === e ? "page" : undefined}
          >
            <small>
              0{i + 1} · {e.sections.length} sections
            </small>
            <h3>
              {e.title} <ArrowUpRight aria-hidden="true" />
            </h3>
            <p>{e.summary}</p>
            <div className="term-flow">
              {illustrations[i].map((Icon, j) => (
                <span key={j}>
                  <Icon aria-hidden="true" />
                  {labels[i][j]}
                </span>
              ))}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
