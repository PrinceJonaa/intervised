import { Knowledge } from "./Knowledge";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { Back, Kicker, Missing } from "../ui";
import { Pause, Play } from "lucide-react";
const tracks = ["Kick", "Snare", "Hat"],
  initial = [0, 6, 8, 12, 18, 20, 22];
function strike(
  ctx: AudioContext,
  channel: number,
  out: GainNode,
  time: number,
) {
  const gain = ctx.createGain();
  gain.connect(out);
  const length = [0.26, 0.15, 0.055][channel];
  gain.gain.setValueAtTime([0.65, 0.29, 0.14][channel], time);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
  if (!channel) {
    const tone = ctx.createOscillator();
    tone.frequency.setValueAtTime(145, time);
    tone.frequency.exponentialRampToValueAtTime(42, time + 0.12);
    tone.connect(gain);
    tone.start(time);
    tone.stop(time + length);
  } else {
    const sound = ctx.createBufferSource(),
      noise = ctx.createBuffer(
        1,
        Math.floor(ctx.sampleRate * length),
        ctx.sampleRate,
      );
    const a = noise.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    const filter = ctx.createBiquadFilter();
    filter.type = channel === 1 ? "bandpass" : "highpass";
    filter.frequency.value = channel === 1 ? 1800 : 6800;
    sound.buffer = noise;
    sound.connect(filter);
    filter.connect(gain);
    sound.start(time);
  }
}
export default function Lab() {
  const { slug } = useParams();
  const [steps, set] = useState(initial),
    [bpm, tempo] = useState(105),
    [level, volume] = useState(0.45),
    [step, tick] = useState(-1),
    [error, report] = useState(false),
    [starting, setStarting] = useState(false);
  const player = useRef<{
    ctx: AudioContext;
    gain: GainNode;
    id: number;
  } | null>(null);
  const beat = useRef({ bpm, steps });
  useEffect(() => {
    beat.current = { steps, bpm };
  }, [steps, bpm]);
  function stop() {
    const p = player.current;
    player.current = null;
    if (p) {
      clearTimeout(p.id);
      void p.ctx.close();
    }
  }
  useEffect(() => {
    function hidden() {
      if (document.hidden) {
        stop();
        tick(-1);
      }
    }
    const silence = () => {
      stop();
      tick(-1);
    };
    window.addEventListener("studio-media", silence);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      stop();
      window.removeEventListener("studio-media", silence);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, []);
  if (slug && slug !== "signal-room") return <Missing />;
  async function toggle() {
    if (player.current) {
      stop();
      tick(-1);
      return;
    }
    if (starting) return;
    setStarting(true);
    report(false);
    try {
      window.dispatchEvent(new Event("studio-lab"));
      const ctx = new AudioContext(),
        gain = ctx.createGain();
      gain.connect(ctx.destination);
      gain.gain.value = level;
      const p = { ctx, gain, id: 0 };
      player.current = p;
      await ctx.resume();
      let i = 0,
        t = ctx.currentTime;
      function play() {
        if (player.current !== p) return;
        t = Math.max(ctx.currentTime, t);
        tick(i);
        tracks.forEach((_, j) => {
          if (beat.current.steps.includes(8 * j + i)) strike(ctx, j, gain, t);
        });
        t += 30 / beat.current.bpm;
        i = (i + 1) % 8;
        p.id = window.setTimeout(
          play,
          Math.max(0, (t - ctx.currentTime) * 1000 - 10),
        );
      }
      play();
    } catch {
      stop();
      report(true);
    } finally { setStarting(false); }
  }
  return (
    <div className="wrap page narrow">
      <Back to="/">Return to studio</Back>
      {!slug && (
        <>
          <Kicker>Intervised Lab</Kicker>
          <h1>From question to experiment</h1>
          <p className="lead">Explore a method, test an idea, and carry what works into real creative practice.</p>
          <nav className="division-paths" aria-label="Lab pathways"><a href="#signal-room"><small>01 / Instrument</small><strong>Signal Room</strong><span>Build a rhythm in your browser.</span></a><a href="#methods"><small>02 / Research</small><strong>Methods library</strong><span>Find a practical starting point.</span></a><Link to="/academy/workspace?view=Lab"><small>03 / Private</small><strong>Project experiments</strong><span>Record comparisons with authorized access.</span></Link></nav>
          <section id="methods"><Knowledge /></section>
        </>
      )}
      <div id="signal-room" className="instrument-heading"><Kicker>The Lab · Instrument 01</Kicker></div>
      {slug ? <h1>Signal room</h1> : <h2>Signal room</h2>}
      <p>
        Tap a pad to change the rhythm. Each column is half a beat. Press play
        to hear your loop.
      </p>
      <div className="panel stack signal-console">
        {tracks.map((name, n) => (
          <div key={name}>
            <h3>{name}</h3>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(8,1fr)",
                gap: "1.1%",
                marginTop: 12,
              }}
            >
              {Array.from({ length: 8 }, (_, i) => {
                const id = n * 8 + i,
                  on = steps.includes(id);
                return (
                  <button
                    key={id}
                    aria-pressed={on}
                    aria-label={name + " " + (i + 1)}
                    onClick={() =>
                      set(on ? steps.filter((x) => x !== id) : [...steps, id])
                    }
                    className="signal-pad"
                    data-beat={step === i}
                    data-on={on}
                  />
                );
              })}
            </div>
          </div>
        ))}
        <div className="duo">
          <label>
            Tempo · {bpm} BPM
            <input
              type="range"
              min="60"
              max="165"
              value={bpm}
              onChange={(e) => tempo(+e.target.value)}
            />
          </label>
          <label>
            Volume · {Math.round(level * 100)}%
            <input
              type="range"
              value={level}
              min={0}
              max={1}
              step=".01"
              onChange={(e) => {
                volume(+e.target.value);
                if (player.current)
                  player.current.gain.gain.value = +e.target.value;
              }}
            />
          </label>
        </div>
        <div className="row">
          <button className="button" disabled={starting} onClick={toggle}>
            {step < 0 ? (
              <>
                <Play />
                Play loop
              </>
            ) : (
              <>
                <Pause />
                Pause
              </>
            )}
          </button>
          <button className="button secondary" onClick={() => set(initial)}>Reset pattern</button>
          <button className="button secondary" onClick={() => set([])}>Clear pattern</button>
        </div>
        {error && (
          <p role="alert">
            Audio isn’t available here. You can still edit the rhythm grid.
          </p>
        )}
      </div>
      <nav className="division-paths" aria-label="Continue from Lab"><Link to="/academy"><strong>Practice a capability</strong><span>Academy learning tracks</span></Link><Link to="/systems"><strong>Use a studio system</strong><span>Available applications</span></Link></nav>
    </div>
  );
}
