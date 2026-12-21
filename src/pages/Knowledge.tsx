import { useState, useEffect, useRef } from "react";
import { Link } from "react-router";
const methods = [
  [
    "Audio & music science",
    "My recording has low rumble",
    "High-pass filter",
    "audio vocal noise hum bass recording dsp",
    "Start with a clean reference. Compare 45 Hz rumble under a 440 Hz tone before and after an 85 Hz filter. Listen for lost bass. Broadband hiss needs a different approach.",
    "Web Audio · BiquadFilterNode",
    "https://webaudio.github.io/web-audio-api/#BiquadFilterNode",
    1,
  ],
  [
    "Audio & music science",
    "My vocal jumps in volume",
    "Dynamic compression",
    "audio loud quiet peaks distorted dynamics mixing",
    "Check clipping first. Compare level-matched takes using a 3:1 ratio above threshold. A 9 dB excess approaches 3 dB at steady state. Compression cannot recover clipped peaks.",
    "Web Audio · DynamicsCompressorNode",
    "https://webaudio.github.io/web-audio-api/#DynamicsCompressorNode",
    2,
  ],
  [
    "Mathematics & verification",
    "Where is that hiss coming from?",
    "Spectrum comparison",
    "audio noise frequency fourier fft spectral hiss distortion",
    "Capture room tone and voice with the same gain. For 48 kHz and 2048 samples the bin spacing is 23.44 Hz. Compare several windows before filtering. One peak cannot identify the source.",
    "Web Audio · AnalyserNode",
    "https://webaudio.github.io/web-audio-api/#AnalyserNode",
    0,
  ],
  [
    "Graphics & simulation",
    "My page spills off a phone",
    "Reflow test",
    "web website layout mobile css keyboard",
    "Test a page at 320 CSS px. Tab to the main action and confirm focus remains visible. Repeat with long labels. A single screen width cannot establish accessibility.",
    "WCAG 2.2 · Reflow",
    "https://www.w3.org/TR/WCAG22/#reflow",
    5,
  ],
  [
    "Intelligent systems",
    "My automation runs twice",
    "Replay test",
    "workflow systems retry duplicate automation ai code",
    "Give two simulated requests the same ID. Store the first result before responding. Replay and compare receipts. Repeat concurrently. A local set alone cannot establish durable deduplication.",
    "HTTP · Idempotent methods",
    "https://www.rfc-editor.org/rfc/rfc9110#section-9.2.2",
    6,
  ],
  [
    "Human capability",
    "Can someone repeat this without me?",
    "Transfer rehearsal",
    "education teaching music support training research",
    "Show a pattern in Signal room. Ask a peer to build a different rhythm. Record prompts needed and repeat later. Immediate imitation cannot demonstrate retention.",
    "Academy · Education",
    "/academy?track=Education",
    6,
  ],
  [
    "Relational institutions",
    "Who can recover this project?",
    "Independent handoff",
    "restore operations access rights permissions collaboration",
    "List the owner, rights and a pinned copy. Have another authorized operator restore a sample in isolation. Record receipt and remaining dependencies. Never put credentials in evidence.",
    "Academy · Operations",
    "/academy?track=Operations",
    4,
  ],
  [
    "Creative technology",
    "My cuts miss the beat",
    "Frame alignment",
    "photography visuals video film edit rhythm timing photo",
    "At 120 BPM one beat lasts 500 ms or 15 frames at 30 fps. Mark the transient and compare the exported cut with sound on and off. Variable frame rates need timestamp checks.",
    "RhythmCut · Guide",
    "/systems/rhythm-cut",
    5,
  ],
] as const;
export function recommend(q: string) {
  const terms = [...new Set(q.toLowerCase().match(/[a-z0-9]+/g) || [])].filter(
    (t) => t.length > 2,
  );
  return methods
    .map((m, i) => ({
      i,
      score: terms.filter((t) =>
        m
          .slice(0, 4)
          .join(" ")
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .includes(t),
      ).length,
    }))
    .filter((r) => r.score)
    .sort((a, b) => b.score - a.score);
}
function Practice({ index }: { index: number }) {
  const [n, set] = useState([85, 9, 2048, 320, 2, 4, 3, 120][index]);
  const [a, b] = [
    ["Filter cutoff in Hz", "Compare the original and filtered tones above."],
    [
      "Input above threshold in dB",
      "At 3 to 1 the steady output is " +
        (n / 3).toFixed(2) +
        " dB above threshold.",
    ],
    [
      "Samples per window",
      "At 48 kHz the bin spacing is " + (48000 / n).toFixed(2) + " Hz.",
    ],
    [
      "Test width in CSS pixels",
      "Resize the sample below and check whether the action remains visible.",
    ],
    [
      "Requests sharing one ID",
      "Simulated receipts with a fixed ID · " +
        new Set(Array.from({ length: Math.min(100, n) }, () => "abc")).size +
        " / without deduplication · " +
        n,
    ],
    [
      "Prompts in the first rehearsal",
      "Repeat the task with a new pattern and compare against " +
        n +
        " prompts. Record differences in tools and context.",
    ],
    [
      "Artifacts to recover",
      "Save a version and rights reference for each of the " +
        n +
        " items, then ask the receiving operator to restore them.",
    ],
    [
      "Tempo in BPM",
      (60000 / n).toFixed(1) +
        " ms per beat · " +
        (1800 / n).toFixed(2) +
        " frames at 30 fps.",
    ],
  ][index];
  if (!index) return null;
  const valid =
    Number.isInteger(n) && n > 0 && n <= (index === 4 ? 100 : 65536);
  return (
    <div>
      <label>
        {a}
        <input
          min={1}
          type="number"
          value={n || ""}
          onChange={(e) => set(Number(e.target.value))}
        />
      </label>
      <p role="status">
        {valid
          ? b
          : "Enter a positive whole number up to " +
            (index === 4 ? 100 : 65536) +
            "."}
      </p>
      {index === 3 && valid && (
        <div
          style={{
            width: n,
            maxWidth: "100%",
            border: "1px solid currentColor",
            padding: "1rem",
            boxSizing: "border-box",
          }}
        >
          <Link to="/academy">Explore training ↗</Link>
        </div>
      )}
    </div>
  );
}

function Listen() {
  const audio = useRef<AudioContext | null>(null);
  const [message, say] = useState("");
  useEffect(
    () => () => {
      void audio.current?.close();
    },
    [],
  );
  async function play(filtered: boolean) {
    try {
      window.dispatchEvent(new Event("studio-media"));
      const ctx = (audio.current ??= new AudioContext());
      await ctx.resume();
      const gain = ctx.createGain(),
        filter = ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = 85;
      gain.gain.value = 0.055;
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.6);
      gain.connect(ctx.destination);
      filter.connect(gain);
      for (const f of [45, 440]) {
        const s = ctx.createOscillator();
        s.frequency.value = f;
        s.connect(filtered ? filter : gain);
        s.start();
        s.stop(ctx.currentTime + 1.6);
      }
      say(filtered ? "85 Hz high-pass applied" : "Original tones");
    } catch {
      say("Audio unavailable on this device.");
    }
  }
  return (
    <div className="tabs">
      <button onClick={() => play(false)}>Hear original</button>
      <button onClick={() => play(true)}>Hear filtered</button>
      <span role="status">{message}</span>
    </div>
  );
}
export function Knowledge({ context = "" }: { context?: string }) {
  const [q, search] = useState(context),
    [picked, pick] = useState<number | null>(null),
    [tab, set] = useState("Explore");
  const hits = recommend(q),
    i = picked ?? hits[0]?.i ?? 0;
  const [area, problem, method, , test, source, to, related] = methods[i];
  return (
    <section className="academy7 rule">
      <h2>What are you trying to solve?</h2>
      <label>
        Lab program
        <select
          value={area}
          onChange={(e) => {
            search("");
            pick(methods.findIndex((m) => m[0] === e.target.value));
          }}
        >
          {[...new Set(methods.map((m) => m[0]))].map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
      </label>
      <label>
        Search by problem or method
        <input
          type="search"
          value={q}
          placeholder="Try vocal noise, workflow or mobile"
          onChange={(e) => {
            search(e.target.value);
            pick(null);
          }}
        />
      </label>
      <p role="status">
        {q
          ? hits.length
            ? hits.length +
              " possible matches by keyword. Check the assumptions."
            : "No close match. Browse all methods below."
          : "Choose a problem to see a practical test."}
      </p>
      <div className="tabs">
        {(hits.length ? hits : methods.map((_, i) => ({ i }))).map(
          ({ i: n }) => (
            <button key={n} aria-pressed={i === n} onClick={() => pick(n)}>
              {methods[n][1]}
            </button>
          ),
        )}
      </div>
      <div className="panel stack">
        <p className="fine">
          {area} · Practice note 0{i + 1} / v1
        </p>
        <h3>{method}</h3>
        <p>{problem}</p>
        <div className="tabs">
          {["Explore", "Research", "Experiments", "Tools", "Publications"].map(
            (t) => (
              <button key={t} aria-pressed={tab === t} onClick={() => set(t)}>
                {t}
              </button>
            ),
          )}
        </div>
        {tab === "Research" && (
          <p>
            Hypothesis · {method} can help answer “{problem}” under the
            conditions below. Validate against your own baseline.
          </p>
        )}
        {(tab === "Experiments" || tab === "Tools") && (
          <Practice index={i} key={i} />
        )}
        {tab === "Experiments" && (
          <p>
            Run a comparison · Keep the source fixed and change one setting.
            Record the result and a failed case.
          </p>
        )}
        {tab === "Publications" && (
          <p>
            Source notes · These exercises are working examples. No peer review
            or client certification is claimed.
          </p>
        )}
        <p>{test}</p>
        <details>
          <summary>Before you start</summary>
          <p>
            {
              [
                "Clean source and a safe listening level",
                "Unclipped recording and a loudness reference",
                "Known sample rate and a quiet comparison",
                "Keyboard and resizable browser",
                "Disposable fixture with a stable request ID",
                "Consent and a new example",
                "Authorized operator and isolated backup",
                "Known frame rate and a beat marker",
              ][i]
            }
          </p>
        </details>
        {i === 0 && <Listen />}
        <a className="text-link" href={to}>
          {source} ↗
        </a>
        <button
          className="text-link"
          onClick={() => {
            pick(related);
            search("");
          }}
        >
          Pair with {methods[related][2]} →
        </button>
        {tab === "Tools" && (
          <div className="ways">
            <Link to="/lab/signal-room">Open Signal room</Link>
            <Link to="/systems/rhythm-cut">Edit in RhythmCut</Link>
            <Link to="/academy/workspace?view=Lab">Private experiment log</Link>
          </div>
        )}
        <Link
          className="text-link"
          to={
            "/contact?topic=" +
            encodeURIComponent("Correction • " + method + " v1")
          }
        >
          Suggest a correction ↗
        </Link>
      </div>
    </section>
  );
}
