import { useState, useEffect, lazy, Suspense } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowDown, ArrowUpRight, PenLine } from "lucide-react";
import {
  type Listing,
  type Block,
  type Lesson,
  validLesson,
} from "../authoring";
import { allScenes } from "../labs";
import { count, lessonPath, series } from "../learningModel";
import { call, useLibrary, mark } from "../learningStore";
import { Experiment } from "./Experiment";
import { VisualLesson } from "./VisualLesson";
import { LearnNav } from "./MyLearning";
const Desk = lazy(() => import("./Instructor"));
const root = "/academy?view=classes";
export function Panel({ b, practice }: { b: Block; practice?: () => void }) {
  const [open, set] = useState(false);
  const { kind, text, source } = b;
  const scene = allScenes.find((s) => s.key === source);
  if (kind === "Simulation" && scene)
    return (
      <>
        <p>{text}</p>
        <Experiment scene={scene} onTry={practice} />
      </>
    );
  if (kind === "Comparison")
    return (
      <>
        <div className="learn-actions">
          {["Before", "After"].map((v, i) => (
            <button
              key={v}
              type="button"
              aria-pressed={open === !!i}
              onClick={() => {
                set(!!i);
                practice?.();
              }}
            >
              {v}
            </button>
          ))}
        </div>
        <p aria-live="polite">{open ? source : text}</p>
      </>
    );
  return (
    <div className="class-block">
      <small>{kind}</small>
      {kind === "Image" && <img src={source} alt={text} />}
      {kind === "Audio" && <audio controls preload="none" src={source} />}
      {kind === "Video" && (
        <video controls playsInline preload="metadata" src={source} />
      )}
      <p>{text}</p>
      {kind === "Diagram" && (
        <ol>
          {source.split("|").map((part, i) => (
            <li key={i}>
              {i > 0 && <ArrowDown aria-hidden="true" />}
              {part}
            </li>
          ))}
        </ol>
      )}
      {kind === "Reference" && (
        <a href={source} rel="noopener noreferrer" target="_blank">
          {new URL(source).hostname}
          <ArrowUpRight aria-hidden="true" />
        </a>
      )}
      {kind === "Under the Hood" && (
        <Link to={lessonPath(source)}>
          {series.find((s) => s.id === source)?.title} · Sign-in required
        </Link>
      )}
      {kind === "Definition" && <blockquote>{source}</blockquote>}
      {["Exercise", "Assignment", "Question"].includes(kind) && (
        <>
          <label>
            Your response · temporary
            <textarea
              maxLength={1500}
              placeholder="Try it in your own words. Copy anything you want to keep into your notebook."
            />
          </label>
          <details>
            <summary>
              {kind === "Assignment"
                ? "Review criteria"
                : "Check your thinking"}
            </summary>
            <p>{source}</p>
          </details>
          {practice && (
            <button type="button" onClick={practice}>
              Mark practiced
            </button>
          )}
        </>
      )}
    </div>
  );
}
type Catalog = { list: Listing[]; code: string; teacher: boolean };
type Published = Listing & { lesson: Lesson };
export default function Classes() {
  const { ready, scope } = useLibrary();
  const [q] = useSearchParams();
  return (
    <div className="wrap page learn-page">
      <LearnNav />
      {ready ? (
        <Shelf key={scope + q.toString()} scope={scope} />
      ) : (
        <p>Opening lessons…</p>
      )}
    </div>
  );
}
function Shelf({ scope }: { scope: string }) {
  const [q] = useSearchParams(),
    id = q.get("class"),
    writing = q.has("teach");
  const { library, paused } = useLibrary();
  const [catalog, set] = useState<Catalog>(),
    [item, read] = useState<Published>(),
    [error, fail] = useState(false);
  useEffect(() => {
    let live = true;
    async function load() {
      try {
        const data = await call(
          id ? "classRead" : "classList",
          id ? { id } : {},
        );
        if (!live) return;
        if (id && validLesson(data.lesson, true)) read(data);
        else if (!id && Array.isArray(data.list)) set(data);
        else fail(true);
      } catch {
        if (live) fail(true);
      }
    }
    void load();
    return () => {
      live = false;
    };
  }, [id]);
  if (error)
    return (
      <>
        <h1>Instructor lessons</h1>
        <p>
          This lesson or collection is unavailable. Check your access or try
          again later.
        </p>
        <Link className="text-link" to="/academy?view=learning">
          Check profile
        </Link>
      </>
    );
  if (item) {
    const key = "class-" + item.id + "-" + item.revision;
    const changed =
      q.has("edition") && Number(q.get("edition")) !== item.revision;
    return (
      <>
        <h1>{item.lesson.title}</h1>
        <p>{item.lesson.goal}</p>
        <p>
          Edition {item.revision} · {item.audience}
        </p>
        {changed ? (
          <>
            <p>
              Your saved section belongs to an earlier edition. Your original
              progress is preserved.
            </p>
            <Link className="text-link" to={lessonPath(key)}>
              Open current edition
            </Link>
          </>
        ) : (
          <VisualLesson
            id={key}
            title={item.lesson.title}
            scenes={item.lesson.blocks.map((b) => b.heading)}
          >
            {(step) => (
              <>
                <Panel
                  key={step}
                  b={item.lesson.blocks[step]}
                  practice={paused ? undefined : () => mark(key, step, "tried")}
                />
                {!!((library[key]?.tried || 0) & (1 << step)) && (
                  <small role="status">Practiced</small>
                )}
              </>
            )}
          </VisualLesson>
        )}
      </>
    );
  }
  if (!catalog) return <p>Opening lessons…</p>;
  if (writing && catalog.teacher && scope)
    return (
      <Suspense fallback={<p>Opening editor…</p>}>
        <Desk scope={scope} />
      </Suspense>
    );
  return (
    <section className="folio">
      <h1>Instructor lessons</h1>
      {catalog.teacher && (
        <Link to={root + "&teach=1"}>
          <PenLine aria-hidden="true" />
          Instructor desk
        </Link>
      )}
      {scope ? (
        <details>
          <summary>My enrollment code</summary>
          <p>
            Give this code to an instructor to join their roster or receive a
            specific lesson. It gives no access to your notes.
          </p>
          <input
            aria-label="Enrollment code"
            readOnly
            value={catalog.code}
            onFocus={(e) => e.target.select()}
          />
        </details>
      ) : (
        <Link to="/academy?view=learning">
          Sign in for enrolled and assigned lessons
        </Link>
      )}
      {!catalog.list.length && (
        <>
          <p>No instructor lessons available here yet.</p>
          <Link to="/academy?view=labs">Explore practice labs</Link>
        </>
      )}
      {catalog.list.map((l) => {
        const prefix = "class-" + l.id + "-",
          key = prefix + l.revision,
          row = library[key];
        const previous = Object.keys(library).filter(
          (k) => k.startsWith(prefix) && k !== key && library[k].updated,
        );
        return (
          <article key={key} className="folio">
            <small>
              {l.audience} · Edition {l.revision}
              {previous.length && !row ? " · Updated" : ""}
            </small>
            <h3>{l.title}</h3>
            <p>{l.goal}</p>
            <Link to={lessonPath(key, row?.at)}>
              {row ? "Resume" : "Open lesson"}
              <ArrowUpRight aria-hidden="true" />
            </Link>
            {row && (
              <small>
                {count(row.read)} sections read · {count(row.tried)} practiced
              </small>
            )}
            {previous.map((k) => (
              <small key={k}>
                Edition {k.slice(prefix.length)} · {count(library[k].read)} read
                · {count(library[k].tried)} practiced
              </small>
            ))}
          </article>
        );
      })}
    </section>
  );
}
