import { catalog } from "../catalog";
import { OrderFile } from "./OrderFile";
import { useEffect, useRef, useState } from "react";
import { studioAction } from "../studioSessions";
type Example = {
  id: string;
  title: string;
  division: string;
  service?: string;
  before_path: string;
  after_path: string;
  mix_path?: string;
  gain: number;
};
export function Examples({
  division,
  service,
}: {
  division: string;
  service: string;
}) {
  const [rows, show] = useState<Example[]>([]);
  useEffect(() => {
    let active = true;
    studioAction("store", { op: "examples" })
      .then((r) => {
        if (active) show(r.items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  if (!rows.some((r) => r.division === division && r.service === service))
    return <small>Before and after comparison pending.</small>;
  return (
    <>
      {rows
        .filter((r) => r.division === division && r.service === service)
        .map((r) => (
          <Compare key={r.id} row={r} />
        ))}
    </>
  );
}
function Compare({ row }: { row: Example }) {
  const [after, select] = useState(0);
  const paths = [
    row.before_path,
    ...(row.mix_path ? [row.mix_path] : []),
    row.after_path,
  ];
  const labels = row.mix_path
    ? ["Original", "Intervised mix", "Final master"]
    : ["Before", "After"];
  const root = useRef<HTMLElement>(null);
  const image = /\.(jpg|webp|png)$/i.test(row.before_path);
  const Player = row.division === "Audio" ? "audio" : "video";
  function swap(index: number) {
    const players =
      root.current!.querySelectorAll<HTMLMediaElement>("video,audio");
    if (players.length) {
      const current = players[after],
        next = players[index],
        playing = !current.paused;
      current.pause();
      next.currentTime = current.currentTime;
      next.volume = index === paths.length - 1 ? row.gain : 1;
      if (playing) void next.play().catch(() => {});
    }
    select(index);
  }
  return (
    <section className="rule" ref={root}>
      <h3>{row.title}</h3>
      <div className="tabs">
        {labels.map((name, i) => (
          <button
            key={name}
            aria-pressed={after === i}
            onClick={() => after !== i && swap(i)}
          >
            {name}
          </button>
        ))}
      </div>
      {image ? (
        <img
          className="wide"
          src={after ? row.after_path : row.before_path}
          alt={row.title + (after ? " after" : " before")}
        />
      ) : (
        paths.map((src, i) => (
          <Player
            key={i}
            src={src}
            controls
            playsInline
            preload="none"
            style={{ width: "100%", display: after === i ? "block" : "none" }}
          />
        ))
      )}
    </section>
  );
}
export function StoreDesk() {
  const [target, chooseService] = useState("mixing-and-mastering");
  const division = catalog.find((s) => s.slug === target)?.division;
  const [hours, hoursSet] = useState<{
    days: string;
    notice: number;
    open: number;
    close: number;
    licensed: boolean;
  }>();
  const [rows, show] = useState<import("./Store").Order[]>([]),
    [examples, set] = useState<Example[]>([]),
    [note, say] = useState("");
  async function run(op: string, fields: Record<string, string> = {}) {
    try {
      const r = await studioAction("store", { op, ...fields });
      show(r.items);
      hoursSet(r.hours);
      set((await studioAction("store", { op: "examples" })).items);
      say(
        op === "orders"
          ? r.items.length +
              " recent orders. " +
              (r.push
                ? "Phone subscription found. "
                : "Enable push notifications. ") +
              (r.calendar
                ? "Calendar configured."
                : "Google Calendar disconnected.")
          : "Saved.",
      );
    } catch (e) {
      say((e as Error).message);
    }
  }
  return (
    <details className="rule">
      <summary>Store orders, deliveries and comparisons</summary>
      <p>
        Check your schedule blocks and enable phone notifications on this device
        before accepting sessions. Google Calendar sync requires a connected
        calendar.
      </p>
      <button className="button" onClick={() => void run("orders")}>
        Load latest orders
      </button>
      <p role="status">{note}</p>
      {hours && (
        <form
          className="e11-form"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void run("hours", {
              days: f.getAll("day").join(""),
              notice: String(f.get("notice")),
              opens: String(f.get("opens")),
              closes: String(f.get("closes")),
              licensed: String(f.get("licensed")),
            });
          }}
        >
          <h3>Paid hours in New York</h3>
          <label>
            Minimum notice in hours
            <input
              type="number"
              min="0"
              max="168"
              required
              name="notice"
              defaultValue={hours.notice}
            />
          </label>
          <p>
            Uncheck all days to pause scheduled sales. Add exceptions in
            Schedule for studio-a.
          </p>
          {[
            "Sunday",
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
          ].map((d, i) => (
            <label key={d}>
              <input
                type="checkbox"
                name="day"
                value={i}
                defaultChecked={hours.days.includes(String(i))}
              />
              {d}
            </label>
          ))}
          <label>
            Open (0–23)
            <input
              type="number"
              name="opens"
              defaultValue={hours.open}
              min="0"
              max="23"
              required
            />
          </label>
          <label>
            Close (1–24)
            <input
              type="number"
              name="closes"
              defaultValue={hours.close}
              min="1"
              max="24"
              required
            />
          </label>
          <label>
            <input
              name="licensed"
              type="checkbox"
              value="yes"
              defaultChecked={hours.licensed}
            />
            I confirm all five Step Dad beats are cleared for the commercial
            Open Creation license. Enable issuance.
          </label>
          <button className="button">Save availability and licensing</button>
        </form>
      )}
      {rows.map((r) => (
        <details key={r.id}>
          <summary>
            {JSON.parse(r.snapshot).name} · {r.status} · {r.name}
          </summary>
          <p>
            {r.id} · {r.email}
          </p>
          <p>{r.notes}</p>
          {["paid", "ready", "delivered"].includes(r.status) && (
            <OrderFile id={r.id} />
          )}
          {r.total != null && (
            <p>
              Order ${r.total / 100} · Checkout ${r.due / 100} · Refunded $
              {r.refunded / 100}
            </p>
          )}
          {r.start_utc && (
            <p>
              {new Date(r.start_utc).toLocaleString("en-US", {
                timeZone: "America/New_York",
              })}{" "}
              ET · {r.appointment}
            </p>
          )}
          <p>{r.change_request}</p>
          <pre style={{ whiteSpace: "pre-wrap" }}>
            {JSON.stringify(JSON.parse(r.snapshot), null, 2)}
          </pre>
          {["ready", "paid", "delivered"].includes(r.status) && (
            <form
              className="e11-form"
              onSubmit={(e) => {
                e.preventDefault();
                void run("deliver", {
                  id: r.id,
                  delivery: String(
                    new FormData(e.currentTarget).get("delivery"),
                  ),
                });
              }}
            >
              <label>
                Delivery links, rights and instructions
                <textarea
                  name="delivery"
                  maxLength={3000}
                  required
                  defaultValue={r.delivery || ""}
                />
              </label>
              <button className="button">Publish to private receipt</button>
            </form>
          )}
        </details>
      ))}
      <form
        className="e11-form"
        onSubmit={(e) => {
          e.preventDefault();
          void run(
            "example",
            Object.fromEntries(new FormData(e.currentTarget)) as Record<
              string,
              string
            >,
          );
        }}
      >
        <h3>Publish a before and after</h3>
        <label>
          Service
          <select
            name="service"
            value={target}
            onChange={(e) => chooseService(e.target.value)}
          >
            {catalog
              .filter(
                (s) =>
                  s.division === "Visuals" || s.slug === "mixing-and-mastering",
              )
              .map((s) => (
                <option value={s.slug} key={s.slug}>
                  {s.name}
                </option>
              ))}
          </select>
        </label>
        <p>
          Use matched excerpts you have permission to publish. Enter paths from
          the public media library.
        </p>
        <input type="hidden" name="division" value={division} />
        {division === "Audio" && (
          <label>
            Intermediate mix (optional)
            <input name="mix" placeholder="/examples/mix.mp3" />
          </label>
        )}
        <label>
          Title and genre
          <input name="title" required />
        </label>
        <label>
          Before
          <input name="before" placeholder="/examples/raw.mp3" required />
        </label>
        <label>
          After
          <input name="after" placeholder="/examples/master.mp3" required />
        </label>
        <label>
          After playback gain
          <input
            type="number"
            min="0"
            max="1"
            step="0.01"
            defaultValue="1"
            name="gain"
            required
          />
        </label>
        <button className="button">Publish comparison</button>
      </form>
      {examples.map((ex) => (
        <p key={ex.id}>
          {ex.title}{" "}
          <button onClick={() => void run("remove", { id: ex.id })}>
            Unpublish
          </button>
        </p>
      ))}
    </details>
  );
}
