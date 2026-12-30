import { useEffect, useRef, useState } from "react";
import { RotateCcw, Square } from "lucide-react";

type Mode = "original" | "filtered";
const frequencies = [45, 440];
const x = (hz: number) => 600 * Math.log(hz / 20) / Math.log(50);

export function FilterBench() {
  const [cutoff, setCutoff] = useState(85);
  const [mode, setMode] = useState<Mode | null>(null);
  const [error, setError] = useState(false);
  const context = useRef<AudioContext | null>(null);
  const current = useRef<{ gain: GainNode; filter: BiquadFilterNode } | null>(null);
  const generation = useRef(0);

  function stop() {
    generation.current++;
    current.current?.gain.disconnect();
    current.current = null;
    setMode(null);
  }

  useEffect(() => {
    function hide() { if (document.hidden) stop(); }
    window.addEventListener("studio-media", stop);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("studio-media", stop);
      document.removeEventListener("visibilitychange", hide);
      generation.current++;
      current.current = null;
      void context.current?.close();
      context.current = null;
    };
  }, []);

  function adjust(value: number) {
    setCutoff(value);
    const filter = current.current?.filter;
    if (filter) filter.frequency.setTargetAtTime(value, filter.context.currentTime, 0.01);
  }

  async function play(next: Mode) {
    window.dispatchEvent(new Event("studio-media"));
    const id = generation.current;
    setError(false);
    try {
      const ctx = (context.current ??= new AudioContext());
      await ctx.resume();
      if (id !== generation.current) return;
      document.querySelectorAll<HTMLMediaElement>("audio,video").forEach(media => {
        if (!media.muted && !media.paused) media.pause();
      });
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = "highpass";
      // Web Audio high-pass Q is expressed in dB. Use a Butterworth response.
      filter.Q.value = 20 * Math.log10(Math.SQRT1_2);
      filter.frequency.value = cutoff;
      filter.connect(gain);
      gain.connect(ctx.destination);
      current.current = { gain, filter };
      const start = ctx.currentTime;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.04, start + 0.025);
      gain.gain.setValueAtTime(0.04, start + 2.9);
      gain.gain.linearRampToValueAtTime(0, start + 3);
      for (const hz of frequencies) {
        const tone = ctx.createOscillator();
        tone.frequency.value = hz;
        tone.connect(next === "filtered" ? filter : gain);
        tone.onended = () => { if (id === generation.current) stop(); };
        tone.start(start);
        tone.stop(start + 3);
      }
      setMode(next);
    } catch {
      if (id === generation.current) {
        stop();
        setError(true);
      }
    }
  }

  // Approximate steady-state response, also available before audio is enabled.
  const db = (hz: number) => -10 * Math.log10(1 + (cutoff / hz) ** 4);
  const y = (hz: number) => 12 + Math.min(48, -db(hz)) * 3;
  const curve = Array.from({ length: 151 }, (_, i) =>
    i * 4 + "," + y(20 * 50 ** (i / 150)).toFixed(2)).join(" ");

  return (
    <section className="filter-bench" aria-label="High-pass filter experiment" id="listening">
      <div className="fb-caption">01 / Audio science</div>
      <h2>Can you hear the rumble?</h2>
      <p>Start at low volume. Compare a 45 Hz rumble under a steady 440 Hz tone.
        Raise the cutoff until the tone itself starts to fade.</p>
      <div className="fb-plot">
        <div className="fb-caption">Estimated change in level</div>
        <svg viewBox="0 0 600 168" aria-hidden="true">
          {[12,48,84,120,156].map(v => <path key={v} d={"M0 " + v + "h600"} stroke="#38342f" />)}
          {frequencies.map(hz => <path key={hz} d={"M" + x(hz) + " 0v168"} stroke="#716a60" strokeDasharray="4 5" />)}
          <polygon points={"0,168 " + curve + " 600,168"} fill="#c7a574" opacity=".12" />
          <polyline points={curve} fill="none" stroke="#e2be8a" strokeWidth="3" />
          {frequencies.map(hz => <circle key={hz} cx={x(hz)} cy={y(hz)} r="6" fill="#f1ebdf" />)}
        </svg>
        <div className="fb-readings">{frequencies.map(hz =>
          <span key={hz}>{hz} Hz <b>{Number(db(hz).toFixed(1))} dB</b></span>)}</div>
      </div>
      <div className="fb-setting">
        <label htmlFor="fb-frequency">Filter cutoff <b>{cutoff} Hz</b></label>
        <button onClick={() => adjust(85)}><RotateCcw size={15} aria-hidden="true" /> Reset</button>
      </div>
      <input id="fb-frequency" type="range" min="20" max="800" step="5" value={cutoff}
        aria-valuetext={cutoff + " Hz"} onChange={e => adjust(Number(e.target.value))} />
      <div className="fb-controls">
        <button aria-pressed={mode === "original"} onClick={() => play("original")}>Hear original</button>
        <button aria-pressed={mode === "filtered"} onClick={() => play("filtered")}>Hear filtered</button>
        <button disabled={!mode} aria-label="Stop playback" onClick={stop}><Square size={16} aria-hidden="true" /></button>
      </div>
      <p role="status">{error ? "Audio unavailable. You can still compare the levels above." :
        mode ? "Playing " + mode + " tones" : "Three seconds per listen. Phone speakers may miss the low tone."}</p>
    </section>
  );
}
