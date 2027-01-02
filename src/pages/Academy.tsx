import { Glossary } from "./Glossary";
import {lazy,Suspense} from "react";
const ApiLesson=lazy(()=>import("./ApiLesson"));
import { useSearchParams, Link } from "react-router";
import { useEffect, useState } from "react";
import { Kicker, Button } from "../ui";
import { tracks } from "../tracks";

const practice = {
  Audio: ["Pick a reference and a 20-second section.", "Balance the stems at matched loudness.", "Compare playback on a second device.", "Mix in SoundCraft", "/systems?tool=audio", "violin-detail"],
  Visuals: ["Capture a wide shot, a detail and a reveal.", "Align the three shots to a beat.", "Watch the sequence with the sound off.", "Edit in RhythmCut", "/systems?tool=video", "production-detail"],
  Web: ["Choose one action for your visitor.", "Build the page and test at 320 pixels.", "Complete the action using only the keyboard.", "Explore web services", "/services/web", "artist-detail"],
  Systems: ["Give the sample request a unique ID.", "Repeat it after a simulated lost reply.", "Check that both attempts point to one record.", "Try the retry demo", "/systems?tool=retry", "session-detail"],
  Operations: ["List the files, tools and permissions.", "Write the restore steps in order.", "Ask a peer to test the handoff.", "Explore the methods library", "/lab#methods", "live-stage"],
  Education: ["Choose one technique and show it once.", "Invite a learner to try a fresh example.", "Record which prompts helped.", "Try the listening exercise", "/lab#listening", "violin-detail"],
} as const;

function Checklist({ name }: { name: keyof typeof practice }) {
  const key = "academy-practice-v1-" + name;
  const [mask, setMask] = useState(0);
  useEffect(() => {
    try { setMask(Number(sessionStorage.getItem(key)) & 7); } catch { /* Storage is optional. */ }
  }, [key]);
  function update(value: number) {
    setMask(value);
    try { sessionStorage.setItem(key, String(value)); } catch { /* Keep working in memory. */ }
  }
  const steps = practice[name].slice(0, 3);
  const count = steps.filter((_, i) => mask & (1 << i)).length;
  return (
    <section className="practice-list" aria-label="Practice checklist">
      <div className="study-line"><h3>Practice steps</h3><span role="status">{count} of 3 done</span></div>
      {steps.map((text, i) => (
        <label key={text}>
          <input type="checkbox" checked={Boolean(mask & (1 << i))}
            onChange={() => update(mask ^ (1 << i))} />
          <span>{text}</span>
        </label>
      ))}
      <div className="study-line"><small>Progress stays in this tab.</small>
        <button disabled={!mask} onClick={() => update(0)}>Reset steps</button></div>
    </section>
  );
}

function isPracticeTrack(value: string): value is keyof typeof practice {
  return Object.hasOwn(practice, value);
}

export default function Academy() {
  const [params, navigate] = useSearchParams();
  if(params.get("lesson")==="api")return <div className="wrap page study-page">
    <Link className="text-link" to="/academy">All Academy tracks</Link>
    <h1>How apps communicate</h1>
    <Suspense fallback={<p>Loading demo…</p>}><ApiLesson/></Suspense>
    <Glossary division="Systems"/>
    <section className="rule"><h2>Under the Hood</h2><p>Coming to Academy for free profiles. Follow a cover art order from Intervised to Square and learn how the studio checks for payment.</p></section>
  </div>;
  const index = Math.max(0, tracks.findIndex(([t]) => t === params.get("track")));
  const [trackName, goal, task, check] = tracks[index];
  const name = isPracticeTrack(trackName) ? trackName : "Audio";
  const [, , , action, destination, image] = practice[name];
  return (
    <div className="wrap page study-page">
      <div className="study-line">
        <Kicker>Academy</Kicker>
        <Link className="text-link" to="/academy/workspace">Open Academy workspace</Link>
      </div>
      <h1>Learn with us</h1>
      <p className="lead">Choose a track and finish one small project with your own material.</p>
      <Link className="text-link" to="/academy?lesson=api">Try the interactive API lesson</Link>
      <div className="study-picker" role="group" aria-label="Practice tracks">
        {tracks.map(([track], i) => (
          <button key={track} aria-pressed={i === index}
            onClick={() => {
              const next = new URLSearchParams(params);
              next.set("track", track);
              navigate(next, { preventScrollReset: true });
            }}>{track}</button>
        ))}
      </div>
      <div className="study-grid">
        <section>
          <div className="study-label">Track 0{index + 1} / {name}</div>
          <h2 aria-live="polite">{goal}</h2>
          <p>{task}</p>
          <Button to={destination}>{action}</Button>
          <Checklist name={name} key={name} />
        </section>
        <section className="study-review">
          <img alt="" src={"/photos/" + image + "-small.webp"} />
          <h3>Check your work</h3>
          <p>{check}</p>
          <Link className="text-link" to={"/contact?review=" + name}>Request a work sample review</Link>
          <p className="fine">Practice only. This does not qualify or assign you to client work.</p>
        </section>
      </div>
      <nav className="division-paths" aria-label="Continue learning">
        <Link to={"/academy/workspace?view=Learn&q=" + name}><strong>Find methods for {name}</strong><span>Continue in your Academy workspace.</span></Link>
        <Link to={"/contact?topic=Training%20in%20" + name}><strong>Ask about training</strong><span>Talk to the studio about your next step.</span></Link>
      </nav>
    </div>
  );
}
