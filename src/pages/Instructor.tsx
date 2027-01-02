import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from "lucide-react";
import { Link } from "react-router";
import { call } from "../learningStore";
import {
  types,
  audiences,
  sourceLabels,
  validLesson,
  codePattern,
  type Block,
  type Edition,
  type Audience,
  type Lesson,
} from "../authoring";
import { allScenes } from "../labs";
import { series, lessonPath } from "../learningModel";
import { Panel } from "./Classes";

type RecordItem = Omit<Edition, "targets" | "lesson"> & { title: string };
type Desk = { history: RecordItem[]; people: string[] };
const blank = (): Block => ({
  kind: "Text",
  heading: "",
  text: "",
  source: "",
});
const fresh = (): Lesson => ({ title: "", goal: "", blocks: [blank()] });
function Source({
  b,
  update,
}: {
  b: Block;
  update: (p: Partial<Block>) => void;
}) {
  const options =
    b.kind === "Simulation"
      ? allScenes.map((s) => [s.key, s.info[0]])
      : b.kind === "Under the Hood"
        ? series.map((s) => [s.id, s.title])
        : null;
  const label = sourceLabels[b.kind];
  if (!label) return null;
  return (
    <label>
      {label}
      {options ? (
        <select
          value={b.source}
          onChange={(e) => update({ source: e.target.value })}
        >
          <option value="">Choose one</option>
          {options.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      ) : (
        <input
          maxLength={600}
          value={b.source}
          onChange={(e) => update({ source: e.target.value })}
        />
      )}
    </label>
  );
}
export default function Instructor({ scope }: { scope: string }) {
  const [desk, load] = useState<Desk>({ history: [], people: [] }),
    [l, edit] = useState(fresh),
    [id, choose] = useState(""),
    [revision, base] = useState(0),
    [audience, restrict] = useState<Audience>("Profile"),
    [targets, assign] = useState(""),
    [code, type] = useState(""),
    [msg, say] = useState(""),
    [busy, wait] = useState(false),
    [dirty, change] = useState(false),
    [preview, see] = useState(false),
    [confirm, set] = useState("");
  function apply(next: Lesson) {
    edit(next);
    change(true);
    set("");
    say("");
  }
  function modify(index: number, patch: Partial<Block>) {
    apply({
      ...l,
      blocks: l.blocks.map((b, i) => (i === index ? { ...b, ...patch } : b)),
    });
  }
  function move(index: number, to: number) {
    const blocks = l.blocks.slice();
    blocks.splice(to, 0, ...blocks.splice(index, 1));
    apply({ ...l, blocks });
  }
  useEffect(() => {
    let live = true;
    call("classDesk", { scope })
      .then((r) => {
        if (live && r.history) load(r);
      })
      .catch(() => {
        if (live) say("Unable to load the instructor desk.");
      });
    return () => {
      live = false;
    };
  }, [scope]);
  function replace() {
    return !dirty || window.confirm("Discard unsaved lesson changes?");
  }
  async function open(r?: RecordItem) {
    if (!replace()) return;
    wait(true);
    try {
      const data = r
        ? await call("classEdit", { scope, id: r.id, revision: r.revision })
        : null;
      choose(r?.id || "");
      base(
        r
          ? Math.max(
              ...desk.history
                .filter((v) => v.id === r.id)
                .map((v) => v.revision),
            )
          : 0,
      );
      edit(data?.lesson || fresh());
      restrict(data?.audience || "Profile");
      assign(data?.targets.join("\n") || "");
      change(false);
      see(false);
      set("");
      say(
        r
          ? "Editing a copy of revision " +
              r.revision +
              ". Saving adds a revision."
          : "",
      );
    } catch {
      say("Unable to open revision.");
    } finally {
      wait(false);
    }
  }
  async function send(op: string, data: object, success: string) {
    wait(true);
    try {
      const result = await call(op, { ...data, scope });
      if (result.conflict) {
        say("A newer revision exists. Copy your changes before reloading.");
        return;
      }
      if (op === "classWrite") {
        choose(result.id);
        base(result.revision);
        change(false);
        set("");
      } else type("");
      say(success);
      try {
        load(await call("classDesk", { scope }));
      } catch {
        say(success + " Refresh to update the revision list.");
      }
    } catch {
      say("Unable to save. Check your access and the fields, then try again.");
    } finally {
      wait(false);
    }
  }
  const list =
    audience === "Assigned"
      ? Array.from(
          new Set(
            targets
              .trim()
              .split(/[\s,]+/)
              .filter(Boolean),
          ),
        )
      : [];
  const ready = validLesson(l, true);
  function save(state: Edition["state"]) {
    if (!validLesson(l, false)) {
      say("Name your lesson first.");
      return;
    }
    if (list.length > 50 || list.some((s) => !codePattern.test(s))) {
      say("Use up to 50 valid enrollment codes.");
      return;
    }
    if (
      state === "Published" &&
      (!ready || (audience === "Assigned" && !list.length))
    ) {
      say(
        "Complete the goal, all block fields and any assigned codes. Check media paths and diagram steps.",
      );
      return;
    }
    const data = { id, revision, state, lesson: l, audience, targets: list };
    if (new TextEncoder().encode(JSON.stringify(data)).length > 23500) {
      say("Split this lesson into shorter lessons before saving.");
      return;
    }
    void send(
      "classWrite",
      data,
      state === "Draft"
        ? "Private draft saved."
        : state === "Published"
          ? "Lesson published."
          : "Lesson withdrawn.",
    );
  }
  return (
    <section className="folio desk">
      <h1>Instructor desk</h1>
      <fieldset disabled={busy}>
        <details>
          <summary>Lessons and revision history</summary>
          {desk.history.length === 0 && <p>No saved revisions yet.</p>}
          {desk.history.map((r) => (
            <div key={r.id + r.revision}>
              <button onClick={() => open(r)}>
                {r.title} · {r.state} · v{r.revision} ·{" "}
                {new Date(r.created * 1000).toLocaleDateString()}
              </button>
            </div>
          ))}
        </details>
        <details>
          <summary>My roster · {desk.people.length}</summary>
          <p>
            Enrollment opens every lesson you publish to this roster. Use
            Assigned for individual access.
          </p>
          <label>
            Learner code
            <input value={code} onChange={(e) => type(e.target.value.trim())} />
          </label>
          <button
            disabled={!codePattern.test(code)}
            onClick={() => send("classEnroll", { code }, "Learner enrolled.")}
          >
            Enroll learner
          </button>
          {desk.people.map((code) => (
            <div key={code}>
              <code>{code}</code>{" "}
              <button
                onClick={() =>
                  send("classRemove", { code }, "Removed from roster.")
                }
              >
                Remove
              </button>
            </div>
          ))}
        </details>
        <button onClick={() => open()}>
          <Plus aria-hidden="true" />
          New lesson
        </button>
        {revision > 0 && (
          <button
            onClick={() => {
              choose("");
              base(0);
              restrict("Profile");
              assign("");
              apply(l);
            }}
          >
            <Copy aria-hidden="true" />
            Duplicate as new
          </button>
        )}
        <label>
          Lesson title
          <input
            maxLength={100}
            value={l.title}
            onChange={(e) => apply({ ...l, title: e.target.value })}
          />
        </label>
        <label>
          What can someone do afterward?
          <input
            maxLength={300}
            value={l.goal}
            onChange={(e) => apply({ ...l, goal: e.target.value })}
          />
        </label>
        {l.blocks.map((b, i) => (
          <section className="folio" key={i}>
            <small>Section {i + 1}</small>
            <label>
              Block type
              <select
                value={b.kind}
                onChange={(e) =>
                  modify(i, {
                    kind: e.target.value as Block["kind"],
                    source: "",
                  })
                }
              >
                {types.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              Heading
              <input
                maxLength={100}
                value={b.heading}
                onChange={(e) => modify(i, { heading: e.target.value })}
              />
            </label>
            <label>
              {b.kind === "Comparison"
                ? "Before"
                : b.kind === "Image"
                  ? "Image description"
                  : ["Video", "Audio"].includes(b.kind)
                    ? "Transcript or description"
                    : "Content"}
              <textarea
                maxLength={1600}
                value={b.text}
                onChange={(e) => modify(i, { text: e.target.value })}
              />
            </label>
            <Source b={b} update={(patch) => modify(i, patch)} />
            {["Image", "Audio", "Video"].includes(b.kind) && (
              <p>
                Use an existing public site file such as /reel.mp4. Lesson
                restrictions do not protect public files.
              </p>
            )}
            <button disabled={!i} onClick={() => move(i, i - 1)}>
              <ArrowUp aria-hidden="true" />
              Up
            </button>
            <button
              disabled={i === l.blocks.length - 1}
              onClick={() => move(i, i + 1)}
            >
              <ArrowDown aria-hidden="true" />
              Down
            </button>
            <button
              disabled={l.blocks.length === 1}
              onClick={() =>
                apply({ ...l, blocks: l.blocks.filter((_, j) => j !== i) })
              }
            >
              <Trash2 aria-hidden="true" />
              Remove block
            </button>
          </section>
        ))}
        <button
          disabled={l.blocks.length >= 16}
          onClick={() => apply({ ...l, blocks: [...l.blocks, blank()] })}
        >
          <Plus aria-hidden="true" />
          Add block
        </button>
        <button onClick={() => see(!preview)}>
          {preview ? "Close preview" : "Preview lesson"}
        </button>
        {preview &&
          (ready ? (
            <section className="lesson">
              <h2>{l.title}</h2>
              <p>{l.goal}</p>
              {l.blocks.map((b, i) => (
                <article key={i + b.kind}>
                  <h3>{b.heading}</h3>
                  <Panel b={b} />
                </article>
              ))}
            </section>
          ) : (
            <p>Complete each block and the goal for a preview.</p>
          ))}
        <label>
          Audience on publication
          <select
            value={audience}
            onChange={(e) => {
              restrict(e.target.value as Audience);
              apply(l);
            }}
          >
            {audiences.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        {audience === "Assigned" && (
          <label>
            Enrollment codes, one per line
            <textarea
              value={targets}
              onChange={(e) => {
                assign(e.target.value);
                apply(l);
              }}
            />
          </label>
        )}
        <p>
          Drafts are visible only to you. The last published edition stays
          available until you publish a replacement or withdraw it.
        </p>
        <button onClick={() => save("Draft")}>Save private draft</button>
        <button onClick={() => set("Published")}>Publish lesson</button>
        {id && (
          <button onClick={() => set("Withdrawn")}>Withdraw lesson</button>
        )}
        {confirm && (
          <div>
            <p>
              {confirm === "Published"
                ? "Release this edition to " + audience + "?"
                : "Remove the published edition from readers?"}
            </p>
            <button
              onClick={() =>
                save(confirm === "Published" ? "Published" : "Withdrawn")
              }
            >
              Confirm {confirm === "Published" ? "publication" : "withdrawal"}
            </button>
            <button onClick={() => set("")}>Cancel</button>
          </div>
        )}
      </fieldset>
      <p role="status">{msg}</p>
      {id &&
        desk.history.find((r) => r.id === id && r.state !== "Draft")?.state ===
          "Published" && (
          <Link
            to={lessonPath(
              "class-" +
                id +
                "-" +
                desk.history.find(
                  (r) => r.id === id && r.state === "Published",
                )!.revision,
            )}
          >
            Open published lesson
          </Link>
        )}
    </section>
  );
}
