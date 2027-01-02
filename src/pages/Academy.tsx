const Classes = lazy(() => import("./Classes"));
import KnowledgeMap from "./KnowledgeMap";
import { Capture, NotebookPage, PublicProject } from "./Notebook";
import Labs from "./Labs";
import { Glossary } from "./Glossary";
import { lazy, Suspense } from "react";
const ApiLesson = lazy(() => import("./ApiLesson"));
import { useSearchParams, Link } from "react-router";

import { Kicker, Button } from "../ui";
import { tracks } from "../tracks";

import { practice } from "../practice";
import { change, mark, useLibrary } from "../learningStore";
import { blank } from "../learningModel";
import MyLearning, { LearnNav } from "./MyLearning";
import UnderHood from "./UnderHood";
function Checklist({ name }: { name: keyof typeof practice }) {
  const { library, paused, scope } = useLibrary();
  const [q] = useSearchParams();
  const row = library[name] || blank;
  const mask = row.tried;
  const focus = Number(q.get("section") ?? row.at);
  const steps = practice[name].slice(0, 3);
  const count = steps.filter((_, i) => mask & (1 << i)).length;
  return (
    <section className="practice-list" aria-label="Practice checklist">
      <div className="study-line">
        <h3>Practice steps</h3>
        <span role="status">{count} of 3 done</span>
      </div>
      {steps.map((text, i) => (
        <div key={text} className="practice-unit" data-current={focus === i}>
          <label>
            <input
              type="checkbox"
              checked={Boolean(mask & (1 << i))}
              disabled={paused}
              onChange={(e) => mark(name, i, "tried", e.target.checked)}
            />
            <span>{text}</span>
          </label>
          <button
            disabled={paused}
            onClick={() => mark(name, i, "read", !(row.read & (1 << i)))}
          >
            {row.read & (1 << i) ? "Mark unread" : "Mark read"}
          </button>
          <Capture lesson={name} section={i} scope={scope} />
        </div>
      ))}
      <div className="study-line">
        <small>
          {paused
            ? "History paused"
            : scope
              ? "Profile progress"
              : "Saved on this device"}
        </small>
        <button disabled={!mask} onClick={() => change(name, { tried: 0 })}>
          Reset steps
        </button>
      </div>
    </section>
  );
}

function isPracticeTrack(value: string): value is keyof typeof practice {
  return Object.hasOwn(practice, value);
}

function MapView() {
  const { scope } = useLibrary();
  return (
    <div className="wrap page learn-page">
      <LearnNav />
      <KnowledgeMap key={scope} scope={scope} />
    </div>
  );
}
export default function Academy() {
  const [params, navigate] = useSearchParams();
  if (params.get("view") === "classes")
    return (
      <Suspense fallback={<p>Opening lessons…</p>}>
        <Classes />
      </Suspense>
    );
  if (params.get("view") === "map") return <MapView />;
  if (params.has("project") || params.get("view") === "notebook")
    return (
      <div className="wrap page learn-page">
        <LearnNav />
        {params.has("project") ? (
          <PublicProject
            key={params.get("project")}
            token={params.get("project") || ""}
          />
        ) : (
          <NotebookPage key={params.toString()} />
        )}
      </div>
    );
  if (params.get("view") === "labs") return <Labs key={params.toString()} />;
  if (params.get("view") === "learning") return <MyLearning />;
  if (params.get("view") === "hood" || params.has("episode"))
    return <UnderHood key={params.get("episode")} />;
  if (params.get("lesson") === "api")
    return (
      <div className="wrap page study-page">
        <Link className="text-link" to="/academy">
          All Academy tracks
        </Link>
        <h1>How apps communicate</h1>
        <Suspense fallback={<p>Loading demo…</p>}>
          <ApiLesson />
        </Suspense>
        <Glossary division="Systems" />
        <LearnNav />
      </div>
    );
  const index = Math.max(
    0,
    tracks.findIndex(([t]) => t === params.get("track")),
  );
  const [trackName, goal, task, check] = tracks[index];
  const name = isPracticeTrack(trackName) ? trackName : "Audio";
  const [, , , action, destination, image] = practice[name];
  return (
    <div className="wrap page study-page">
      <div className="study-line">
        <Kicker>Academy</Kicker>
        <Link className="text-link" to="/academy/workspace">
          Open Academy workspace
        </Link>
      </div>
      <h1>Learn with us</h1>
      <LearnNav />
      <p className="lead">
        Choose a track and finish one small project with your own material.
      </p>
      <Link className="text-link" to="/academy?lesson=api">
        Try the interactive API lesson
      </Link>
      <div className="study-picker" role="group" aria-label="Practice tracks">
        {tracks.map(([track], i) => (
          <button
            key={track}
            aria-pressed={i === index}
            onClick={() => {
              const next = new URLSearchParams(params);
              next.set("track", track);
              next.delete("section");
              navigate(next, { preventScrollReset: true });
            }}
          >
            {track}
          </button>
        ))}
      </div>
      <div className="study-grid">
        <section>
          <div className="study-label">
            Track 0{index + 1} / {name}
          </div>
          <h2 aria-live="polite">{goal}</h2>
          <p>{task}</p>
          <Button to={destination}>{action}</Button>
          <Checklist name={name} key={name} />
        </section>
        <section className="study-review">
          <img alt="" src={"/photos/" + image + "-small.webp"} />
          <h3>Check your work</h3>
          <p>{check}</p>
          <Link className="text-link" to={"/contact?review=" + name}>
            Request a work sample review
          </Link>
          <p className="fine">
            Practice only. This does not qualify or assign you to client work.
          </p>
        </section>
      </div>
      <nav className="division-paths" aria-label="Continue learning">
        <Link to={"/academy/workspace?view=Learn&q=" + name}>
          <strong>Find methods for {name}</strong>
          <span>Continue in your Academy workspace.</span>
        </Link>
        <Link to={"/contact?topic=Training%20in%20" + name}>
          <strong>Ask about training</strong>
          <span>Talk to the studio about your next step.</span>
        </Link>
      </nav>
    </div>
  );
}
