import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Button, Kicker } from "../ui";
import { RhythmCard } from "./RhythmCut";

const tools = [
  ["video", "Edit video", "Visuals", "Cut for a beat"],
  ["audio", "Mix audio", "Audio", "Balance a mix"],
  ["retry", "Test a workflow", "Systems", "Design a safe retry"],
  ["services", "Find a service", "Web", "Test a layout"],
] as const;

function Retry() {
  const [attempts, setAttempts] = useState<string[]>([]);
  const records = new Set(attempts);
  const last = attempts.at(-1);
  const replay = last && attempts.slice(0, -1).includes(last);
  return (
    <article className="study-tool">
      <div>
        <div className="study-label">03 / Local simulation</div>
        <h2>Safe retries</h2>
        <p>Imagine the studio saves a request, but the reply gets lost. Retry with the same ID, then see what happens with a new one.</p>
        <div className="retry-actions">
          <button className="button" onClick={() => setAttempts([...attempts, "DEMO-" + (records.size + 1)])}>
            {last ? "Send new ID" : "Simulate lost reply"}
          </button>
          <button className="button secondary" disabled={!last} onClick={() => last && setAttempts([...attempts, last])}>Retry same ID</button>
          <button className="text-link" disabled={!last} onClick={() => setAttempts([])}>Reset demo</button>
        </div>
      </div>
      <div className="study-monitor" role="status">
        <div className="study-line"><span>Attempts</span><b>{attempts.length}</b></div>
        <div className="study-line"><span>Records</span><b>{records.size}</b></div>
        <p>{last ? last + (replay ? " matched the existing record. No duplicate created." : " saved once. Reply lost.") : "Ready for a sample request."}</p>
        <small>Runs in memory. No requests leave this page. Real services also need durable storage and concurrency controls.</small>
      </div>
    </article>
  );
}

export default function Systems() {
  const [params, navigate] = useSearchParams();
  const [active, , track, exercise] = tools.find(([id]) => id === params.get("tool")) ?? tools[0];
  return (
    <div className="wrap page study-page">
      <Kicker>Intervised / Systems</Kicker>
      <h1>Systems</h1>
      <p className="lead">What do you want to do?</p>
      <div className="study-picker" role="group" aria-label="Choose a tool">
        {tools.map(([id, name]) => (
          <button key={id} aria-pressed={active === id} onClick={() => {
            const next = new URLSearchParams(params);
            next.set("tool", id);
            navigate(next, { preventScrollReset: true });
          }}>{name}</button>
        ))}
      </div>
      {active === "video" && <RhythmCard />}
      {active === "audio" && (
        <article className="study-tool">
          <div>
            <div className="study-label">02 / Audio studio</div>
            <h2>SoundCraft</h2>
            <p>Record multiple tracks, edit MIDI and balance your mix.</p>
            <a className="button" href="https://intervised-soundcraft.pages.dev">Launch SoundCraft</a>
          </div>
          <div className="study-monitor">
            <h3>First listen</h3>
            <p>Bring two stems from the same session. Start with the lead, then raise the backing track until you can hear both clearly.</p>
            <small>SoundCraft opens on a separate site. Bring your own audio files.</small>
          </div>
        </article>
      )}
      {active === "retry" && <Retry />}
      {active === "services" && (
        <article className="study-tool">
          <div>
            <div className="study-label">04 / Project planning</div>
            <h2>Service finder</h2>
            <p>Explore recording, visual production, websites and custom systems.</p>
            <Button to="/services">Find a service</Button>
          </div>
          <div className="study-monitor"><h3>Before you start</h3><p>What should the finished project do? Bring an example, your deadline and a list of what you already have.</p></div>
        </article>
      )}
      <section className="rule"><h2>Continue your work</h2>
        <nav className="division-paths" aria-label="Related workspaces">
          <Link to={"/academy?track=" + track}><strong>Academy</strong><span>{exercise}</span></Link>
          <Link to="/lab"><strong>Lab</strong><span>Explore methods and experiments.</span></Link>
          <Link to="/account"><strong>Private workspace</strong><span>Access shared work and commitments.</span></Link>
        </nav>
      </section>
    </div>
  );
}
