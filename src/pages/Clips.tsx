import { useState, useEffect } from "react";
import { upload as post } from "../mediaRequest";
type Clip = { title: string; mime: string; bytes: number; checksum: string };
function Player({ blob, clip }: { blob: Blob; clip: Clip }) {
  const [src, set] = useState<string>(),
    [error, fail] = useState(false);
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    set(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  const Tag = clip.mime.startsWith("audio/") ? "audio" : "video";
  return error ? (
    <p>This browser cannot play this clip.</p>
  ) : (
    <Tag
      aria-label={clip.title}
      controls
      playsInline
      style={{ width: "100%" }}
      src={src}
      onError={() => fail(true)}
    />
  );
}
export function Clips() {
  const [rows, set] = useState<Clip[]>([]),
    [busy, wait] = useState(false),
    [message, say] = useState(""),
    [player, play] = useState<{ clip: Clip; blob: Blob }>(),
    [filter, select] = useState("");
  async function run(form?: HTMLFormElement, clip?: Clip) {
    wait(true);
    say("Loading…");
    play(undefined);
    try {
      if (clip) {
        play({
          clip,
          blob: await post(
            { action: "playClip", checksum: clip.checksum },
            say,
          ),
        });
        say("");
        return;
      }
      const data = form ? new FormData(form) : null;
      if (data) {
        const file = data.get("clip") as File;
        if (!file.size || file.size > 12582912)
          throw Error("Choose a clip up to 12 MiB.");
        data.set("kind", "clip");
        data.set(
          "checksum",
          Array.from(
            new Uint8Array(
              await crypto.subtle.digest("SHA-256", await file.arrayBuffer()),
            ),
            (b) => b.toString(16).padStart(2, "0"),
          ).join(""),
        );
      }
      const result = await post(data ?? { action: "clips" }, say);
      const items = JSON.parse(await result.text()).items;
      set(items);
      form?.reset();
      say(
        form
          ? "Saved privately. Identical clips retain their original title."
          : items.length + " clips.",
      );
    } catch (e) {
      set([]);
      say(e instanceof Error ? e.message : "Try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <details
      className="rule"
      onToggle={(e) => {
        if (!e.currentTarget.open) play(undefined);
      }}
    >
      <summary>Private audio and video</summary>
      <p>
        MP3, WAV, M4A, MP4 or WebM up to 12 MiB. Playback loads the full file.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(e.currentTarget);
        }}
      >
        <label>
          Clip title
          <input name="title" required maxLength={120} pattern=".*\S.*" />
        </label>
        <label>
          Audio or video
          <input
            type="file"
            name="clip"
            required
            style={{ maxWidth: "100%" }}
            accept="audio/mpeg,audio/wav,audio/x-wav,audio/mp4,video/mp4,video/webm,audio/webm"
          />
        </label>
        <button disabled={busy} className="button">
          Save private clip
        </button>
      </form>
      <p role="status">{message}</p>
      <button className="button" disabled={busy} onClick={() => run()}>
        Load my clips
      </button>
      {rows.length > 0 && (
        <label>
          Filter clips
          <select
            value={filter}
            onChange={(e) => {
              select(e.target.value);
              play(undefined);
            }}
          >
            <option value="">All clips</option>
            <option value="audio">Audio</option>
            <option value="video">Video</option>
          </select>
        </label>
      )}
      {rows
        .filter((c) => c.mime.startsWith(filter))
        .map((c) => (
          <article className="rule" key={c.checksum}>
            <h3>{c.title}</h3>
            <details>
              <summary>File ID</summary>
              <code style={{ overflowWrap: "anywhere" }}>{c.checksum}</code>
            </details>
            <p>
              {c.mime} · {Math.ceil(c.bytes / 1024)} KB
            </p>
            {player?.clip.checksum === c.checksum ? (
              <Player blob={player.blob} clip={c} />
            ) : (
              <button
                className="button"
                disabled={busy}
                onClick={() => run(undefined, c)}
              >
                Load player
              </button>
            )}
          </article>
        ))}
    </details>
  );
}
