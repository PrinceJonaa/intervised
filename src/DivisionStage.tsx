import { useState } from "react";
import { Link } from "react-router";
import { ArrowUpRight, Play, Pause, Expand, Download } from "lucide-react";
import { divisions, type Division } from "./model";
import { DivisionArt } from "./DivisionArt";
import { beatPack, productPath } from "./beat-pack";
import { useRadio } from "./Radio";
import { photos, featuredProjects } from "./portfolio";
import { Viewer } from "./Photos";
import { ProofViewer } from "./ProofViewer";
import { projectProof } from "./proof";

const pair = (n: number) => String(n).padStart(2, "0");
function ListeningDesk() {
  const { id, playing, play } = useRadio();
  return (
    <div className="desk">
      <div className="desk-art">
        <img
          src="/photos/session-playback.webp"
          alt="Two artists reviewing a recording at the studio."
        />
        <span>Instrumentals</span>
        <strong>{beatPack.name}</strong>
      </div>
      {beatPack.tracks.slice(0, 3).map((track) => {
        const key = beatPack.slug + "/" + track.slug,
          active = id === key && playing;
        return (
          <button
            key={key}
            onClick={() => play(key)}
            data-active={active}
          >
            <small>{active ? "Pause" : "Play"}</small>
            <span>{track.title}</span>
            <small>{track.bpm} BPM</small>
            {active ? (
              <Pause aria-hidden="true" />
            ) : (
              <Play aria-hidden="true" />
            )}
          </button>
        );
      })}
      <Link to={productPath(beatPack)}>
        Open the full pack <ArrowUpRight />
      </Link>
    </div>
  );
}
const frames = [
  "curated-s-rose-magenta",
  "curated-s-genesis-low-key",
  "curated-s-mel-direct-gaze",
  "band-stoop",
].map((id) => photos.find((photo) => photo.id === id)!);
function ContactSheet() {
  const [index, select] = useState(0),
    [opened, open] = useState(false);
  const photo = frames[index];
  return (
    <div className="sheet">
      <button
        className="sheet-print"
        aria-label={"Enlarge " + photo.title}
        aria-haspopup="dialog"
        onClick={() => open(true)}
      >
        <img
          key={photo.id}
          src={"/photos/" + photo.id + ".webp"}
          alt={photo.alt}
        />
        <Expand aria-hidden="true" />
      </button>
      <div className="sheet-strip">
        {frames.map((frame, i) => (
          <button
            key={frame.id}
            aria-label={"Show " + frame.title}
            aria-pressed={index === i}
            onClick={() => select(i)}
          >
            <img src={"/photos/" + frame.id + "-small.webp"} alt="" />
          </button>
        ))}
      </div>
      <div className="stage-bottom">
        <span aria-live="polite">
          {pair(index + 1)} / 04 · {photo.title}
        </span>
        <Link to="/photography">
          Full archive <ArrowUpRight />
        </Link>
      </div>
      {opened && (
        <Viewer
          photos={frames}
          index={index}
          select={select}
          close={() => open(false)}
        />
      )}
    </div>
  );
}
function BrowserStudy() {
  const [index, select] = useState(0);
  const project = featuredProjects[index];
  return (
    <div className="study">
      <div className="study-switch">
        {featuredProjects.map((p, i) => (
          <button
            key={p.slug}
            aria-pressed={index === i}
            onClick={() => select(i)}
          >
            {p.title}
          </button>
        ))}
      </div>
      <div className="study-frame" key={project.slug}>
        <small>{new URL(project.link).hostname}</small>
        <ProofViewer proof={projectProof[project.slug]} />
        <div className="stage-bottom">
          <Link to={"/work/" + project.slug}>
            Case study <ArrowUpRight />
          </Link>
          <a href={project.link} target="_blank" rel="noopener noreferrer">
            Live site <ArrowUpRight />
          </a>
        </div>
      </div>
    </div>
  );
}
function CueSheet() {
  const [tempo, setTempo] = useState("120"),
    [length, setLength] = useState(4);
  const bpm = Number(tempo),
    valid = Number.isFinite(bpm) && bpm >= 20 && bpm <= 400;
  const rows = valid
    ? Array.from({ length: 5 }, (_, i) => {
        const ms = Math.round((240000 * i * length) / bpm);
        return {
          bar: 1 + i * length,
          stamp:
            pair(Math.floor(ms / 60000)) +
            ":" +
            pair(Math.floor(ms / 1000) % 60) +
            "." +
            String(ms % 1000).padStart(3, "0"),
        };
      })
    : [];
  function download() {
    const csv = [
      "Bar,Time (mm:ss.mmm)",
      ...rows.map((r) => r.bar + "," + r.stamp),
    ].join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "cues-" + bpm + "bpm-" + length + "bars.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div className="cues">
      <h2>Edit cue sheet</h2>
      <p>
        Set a song’s tempo to mark cuts in 4/4, starting on the first downbeat.
      </p>
      <div className="cue-inputs">
        <label>
          Tempo (BPM)
          <input
            type="number"
            inputMode="decimal"
            min="20"
            max="400"
            step="any"
            value={tempo}
            aria-invalid={!valid}
            onChange={(e) => setTempo(e.target.value)}
          />
        </label>
        <label>
          Cut every
          <select
            value={length}
            onChange={(e) => setLength(Number(e.target.value))}
          >
            {[1, 2, 4, 8, 16].map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? "bar" : "bars"}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div aria-live="polite" aria-atomic="true">
        {valid ? (
          <ol>
            {rows.map((row, i) => (
              <li key={row.bar}>
                <span>Bar {pair(row.bar)}</span>
                <i aria-hidden="true" style={{ width: i * 25 + "%" }} />
                <span>{row.stamp}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p>Enter a tempo from 20 to 400 BPM.</p>
        )}
      </div>
      <div className="stage-bottom">
        <button disabled={!valid} onClick={download}>
          Download CSV <Download aria-hidden="true" />
        </button>
        <Link to="/systems/rhythm-cut">
          RhythmCut <ArrowUpRight />
        </Link>
      </div>
    </div>
  );
}
const chapters = {
  Audio: [
    ListeningDesk,
    "Hear three beats from Step Dad. Bring a track to a session or send us your stems for a mix.",
    "Book a session",
    "recording-session",
  ],
  Visuals: [
    ContactSheet,
    "Explore portraits from the studio and the street. Choose a frame to see it full size.",
    "Plan a shoot",
    "portrait-photography",
  ],
  Web: [
    BrowserStudy,
    "See how two artists bring fans into their worlds, from a video homepage to a playable record shop.",
    "Request a website fix",
    "website-bug-fix",
  ],
  Systems: [
    CueSheet,
    "Try a timing tool for video editors, then tell us which part of your own process you repeat by hand.",
    "Discuss a workflow",
    "ai-workflow-setup",
  ],
} as const;
export function DivisionStage({ division }: { division: Division }) {
  const [Stage, intro, action, slug] = chapters[division];
  return (
    <section className="division-stage" aria-label={division + " showcase"}>
      <div className="stage-copy">
        <small>Intervised / {pair(divisions.indexOf(division) + 1)}</small>
        <h1>
          {division}
          <DivisionArt division={division} />
        </h1>
        <p>{intro}</p>
        <div className="stage-links">
          <Link to={division === "Audio" ? "/booking" : "/request/" + slug}>
            {action}
            <ArrowUpRight />
          </Link>
          <button
            onClick={() => {
              const heading = document.getElementById("offerings");
              heading?.focus({ preventScroll: true });
              heading?.scrollIntoView();
            }}
          >
            Browse services
          </button>
        </div>
      </div>
      <Stage />
    </section>
  );
}
