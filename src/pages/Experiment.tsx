import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, SlidersHorizontal, RotateCcw } from "lucide-react";
import { allScenes, takeaways, type Scene } from "../labs";
import { lessonPath } from "../learningModel";

function Listen({ kind, v }: { kind: string; v: number }) {
  const ctx = useRef<AudioContext | null>(null);
  const [file, setFile] = useState<File>(),
    [status, set] = useState(""),
    [playing, track] = useState(v);
  function stop() {
    const old = ctx.current;
    ctx.current = null;
    if (old) void old.close();
  }
  useEffect(() => {
    return () => stop();
  }, [v]);
  async function play() {
    if (!file) return;
    stop();
    const c = new AudioContext();
    ctx.current = c;
    try {
      track(v);
      set("Loading");
      const source = c.createBufferSource();
      source.buffer = await c.decodeAudioData(await file.arrayBuffer());
      if (ctx.current !== c) return;
      const output = c.createGain();
      output.gain.value = 0.24;
      output.connect(c.destination);
      let node: AudioNode = source;
      if (kind === "pitch") source.playbackRate.value = [1, 0.8, 1.2][v];
      if (kind === "eq" || kind === "sound") {
        const f = c.createBiquadFilter();
        f.type = kind === "eq" ? "lowshelf" : "lowpass";
        f.frequency.value = kind === "eq" ? 250 : [20000, 3000, 700][v];
        f.gain.value = [0, -12, 6][v];
        node = node.connect(f);
      }
      if (kind === "compress" && v) {
        const comp = c.createDynamicsCompressor();
        comp.threshold.value = v === 1 ? -15 : -35;
        comp.ratio.value = v === 1 ? 2 : 10;
        node = node.connect(comp);
      }
      if (kind === "layers" && v) {
        const delay = c.createDelay();
        delay.delayTime.value = v === 1 ? 0.035 : 0.32;
        const gain = c.createGain();
        gain.gain.value = 0.45;
        source.connect(delay).connect(gain).connect(output);
      }
      if (kind === "record" || kind === "master") {
        const gain = c.createGain();
        gain.gain.value = [0.3, 0.95, 3][v];
        const clip = c.createWaveShaper();
        clip.curve = new Float32Array([-1, 1]);
        node = node.connect(gain).connect(clip);
      }
      node.connect(output);
      source.onended = () => {
        if (ctx.current === c) {
          stop();
          set("");
        }
      };
      source.start(0, 0, 8);
      set("Playing this setting");
    } catch {
      if (ctx.current === c) {
        stop();
        set("Try a shorter WAV or MP3 file.");
      }
    }
  }
  return (
    <div className="ear">
      <label>
        Try your audio locally · first 8 seconds
        <input
          type="file"
          accept="audio/*"
          onChange={(e) => {
            stop();
            const f = e.target.files?.[0];
            const large = f && f.size > 20000000;
            setFile(large ? undefined : f);
            set(large ? "Choose a file under 20 MB." : "");
          }}
        />
      </label>
      <button type="button" disabled={!file} onClick={play}>
        Play setting
      </button>
      <button
        type="button"
        onClick={() => {
          stop();
          set("");
        }}
      >
        Stop
      </button>
      <small role="status">{playing === v ? status : ""}</small>
    </div>
  );
}

function Display({ scene, v }: { scene: Scene; v: number }) {
  const { id, key: k, info } = scene;
  const parts = info[2 + v].split("|");
  if (id === "studio")
    return (
      <>
        <svg viewBox="0 0 320 106" aria-hidden="true">
          {Array.from({ length: 48 }, (_, i) => {
            const wave = 10 + 32 * Math.sin(i * 0.32) ** 4;
            const factor =
              k === "compress"
                ? 1 - v * 0.29
                : k === "eq" && i < 16
                  ? [1, 0.35, 1.6][v]
                  : k === "sound" && i > 16
                    ? 1 - v * 0.4
                    : k === "mix"
                      ? 0.4 + v * 0.4
                      : k === "master" || k === "record"
                        ? [0.3, 0.95, 3][v]
                        : 1;
            const h = Math.min(
              49,
              k === "compress"
                ? 10 + (wave - 10) * factor
                : k === "pitch"
                  ? 24 + 19 * Math.sin(i * [0.55, 0.35, 0.9][v])
                  : wave * factor,
            );
            return (
              <g key={i}>
                <rect
                  x={16 + i * 6}
                  y={53 - h}
                  width="3"
                  height={2 * h}
                  fill={h >= 49 ? "#e88264" : "#e5bf86"}
                />
                {(k === "mix" ||
                  (k === "layers" && v > 0 && i > v * 4) ||
                  (k === "arrange" && i > v * 21)) && (
                  <rect
                    x={19 + i * 6}
                    y={68 + 12 * Math.sin(i - v)}
                    width="2"
                    height={16}
                    fill="#95bbcb"
                  />
                )}
              </g>
            );
          })}
        </svg>
        <small>
          {k === "eq" || k === "sound"
            ? "Low to high frequencies"
            : "Time runs left to right"}{" "}
          · illustrative levels
        </small>
      </>
    );
  if (id === "frame") {
    const photo = k === "edit" ? ["street", "flowers", "gaze"][v] : "flowers";
    const filter: Record<string, string[]> = {
      grade: ["none", "hue-rotate(32deg) saturate(.65)", "sepia(.66)"],
      light: ["none", "brightness(.5)", "brightness(1.8)"],
      retouch: ["none", "blur(.7px)", "blur(3px)"],
    };
    return (
      <svg viewBox="0 0 320 185" aria-hidden="true">
        <image
          href={"/photos/curated-s-genesis-" + photo + "-small.webp"}
          width="320"
          height="185"
          preserveAspectRatio="xMidYMid slice"
          filter={filter[k]?.[v]}
          transform={
            k === "compose"
              ? "translate(160 92) scale(" +
                [1, 1.35, 1.9][v] +
                ") translate(-160 -92)"
              : undefined
          }
        />
        {k === "cover" && v === 2 && (
          <rect y="117" width="320" height="68" opacity=".6" />
        )}
        {(k === "motion" || (v > 0 && ["cover", "brand"].includes(k))) && (
          <text
            x={k === "motion" ? [318, 218, 128][v] : 18}
            y="162"
            fill="white"
            fontSize="35"
            fontFamily={k === "brand" && v === 2 ? "sans-serif" : "serif"}
            fontWeight={k === "brand" && v === 2 ? 800 : 400}
          >
            GENESIS
          </text>
        )}
        {k === "edit" &&
          [0, 1, 2].map((i) => (
            <rect
              key={i}
              x={i * 107}
              y="178"
              width="105"
              height="7"
              fill={v === i ? "#e5bf86" : "#444"}
            />
          ))}
      </svg>
    );
  }
  if (id === "screen") {
    const width = k === "mobile" && v ? 155 : 292;
    return (
      <svg viewBox="0 0 320 136" aria-hidden="true">
        <svg x={(320 - width) / 2} width={width} height="132" overflow="hidden">
          <rect
            x="1"
            y="2"
            width={width - 2}
            height="128"
            fill="#191817"
            stroke="#625643"
          />
          <circle cx="15" cy="15" r="3" fill="#e5bf86" />
          <text x="16" y="51" fill="white" fontSize="16">
            {parts[0]}
          </text>
          <rect
            x={k === "mobile" && v === 1 ? 174 : 16}
            y="69"
            width="119"
            height="40"
            rx="3"
            stroke={k === "access" && v ? "white" : "none"}
            strokeWidth="3"
            fill="#e5bf86"
          />
          <text
            x={k === "mobile" && v === 1 ? 234 : 76}
            y="94"
            textAnchor="middle"
            fontSize="14"
          >
            {parts[1]}
          </text>
          {k === "speed" && (
            <rect
              y="122"
              width={width * [1, 0.33, 0.083][v]}
              height="4"
              fill="#9acbbb"
            />
          )}
        </svg>
      </svg>
    );
  }
  return (
    <div className="signal-chain">
      {parts.map((label, i) => (
        <span key={i}>
          {i > 0 && <ArrowRight aria-hidden="true" />}
          {label}
        </span>
      ))}
    </div>
  );
}

export function Experiment({
  scene,
  initial = 0,
  onTry,
  children,
}: {
  scene: Scene;
  initial?: number;
  onTry?: () => void;
  children?: (value: number) => React.ReactNode;
}) {
  const [value, set] = useState(initial),
    [compare, toggle] = useState(false);
  const v = compare ? 0 : value;
  return (
    <div className="bench">
      <small>Interactive simulation</small>
      <p>{scene.info[1]}</p>
      <Display scene={scene} v={v} />
      <output aria-live="polite">
        {scene.info[v + 2].split("|").join(" / ")}
      </output>
      <input
        type="range"
        aria-label={scene.info[0]}
        min="0"
        max="2"
        step="1"
        value={v}
        aria-valuetext={scene.info[v + 2]}
        onChange={(e) => {
          toggle(false);
          set(+e.target.value);
          onTry?.();
        }}
      />
      <button
        type="button"
        disabled={!value}
        aria-pressed={compare}
        onClick={() => toggle(!compare)}
      >
        {compare ? "Restore setting" : "Compare original"}
      </button>
      <button
        type="button"
        onClick={() => {
          toggle(false);
          set(0);
        }}
      >
        <RotateCcw aria-hidden="true" /> Reset
      </button>
      {scene.id === "studio" && !["mix", "arrange"].includes(scene.key) && (
        <Listen kind={scene.key} v={v} />
      )}
      <p>{takeaways[scene.key]}</p>
      {children?.(v)}
    </div>
  );
}
const routes: Record<string, string> = {
  "website-bug-fix": "bug",
  "recording-session": "record",
  "mixing-and-mastering": "mix",
  "complete-song": "arrange",
  "artist-website": "artist",
  "landing-page": "mobile",
  "dns-email-configuration": "dns",
  "website-maintenance": "speed",
  "youtube-episode-editing": "edit",
  "ai-video-enhancement": "retouch",
  "portrait-photography": "light",
  "on-location-filming": "compose",
  "music-video": "grade",
  artwork: "cover",
  "short-form-video-editing": "edit",
  "technical-research": "research",
  "ai-agent-mcp-integration": "mcp",
  "local-ai-setup": "local",
  "ai-workflow-setup": "automation",
  "computer-troubleshooting": "research",
  lessons: "handoff",
  responsive: "mobile",
  audit: "access",
  security: "auth",
  assistant: "agent",
  agents: "agent",
  animated: "motion",
  canvas: "motion",
  visualizer: "motion",
  flyer: "brand",
  multi: "layers",
  redesign: "mobile",
  git: "deploy",
};
export function ServiceDemo({
  service,
  item,
}: {
  service: string;
  item?: string;
}) {
  const [open, set] = useState(false);
  const scene =
    allScenes.find((s) => s.key === ((item && routes[item]) || item)) ||
    allScenes.find((s) => s.key === routes[service]);
  if (!scene || item === "api") return null;
  return (
    <div className="service-demo">
      <button type="button" aria-expanded={open} onClick={() => set(!open)}>
        <SlidersHorizontal aria-hidden="true" />
        Try it · {scene.info[0]}
      </button>
      {open && (
        <Experiment scene={scene}>
          {(value) => (
            <Link to={lessonPath(scene.id, scene.index) + "&setting=" + value}>
              Continue in the lab <ArrowRight aria-hidden="true" />
            </Link>
          )}
        </Experiment>
      )}
    </div>
  );
}
