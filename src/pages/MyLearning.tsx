import { useState } from "react";
import { Link } from "react-router";
import {
  ArrowUpRight,
  BookOpen,
  Layers3,
  SlidersHorizontal,
} from "lucide-react";
import { lessons, lessonPath, blank, count, series } from "../learningModel";
import {
  useLibrary,
  call,
  guest,
  importGuest,
  pause,
  refresh,
  reset,
  signOut,
} from "../learningStore";
import { auth, StudioIdentity } from "./StudioIdentity";
import { practice } from "../practice";

export function LearnNav() {
  return (
    <nav className="learn-nav" aria-label="Academy library">
      <Link to="/academy">Practice tracks</Link>
      <Link to="/academy?view=learning">
        <BookOpen aria-hidden="true" />
        My Learning
      </Link>
      <Link to="/academy?view=classes">Instructor lessons</Link>
      <Link to="/academy?view=map">Knowledge map</Link>
      <Link to="/academy?view=notebook">Notebook</Link>
      <Link to="/academy?view=notebook&kind=Project">Portfolio</Link>
      <Link to="/academy?view=labs">
        <SlidersHorizontal aria-hidden="true" />
        Practice labs
      </Link>
      <Link to="/academy?view=hood">
        <Layers3 aria-hidden="true" />
        Under the Hood
      </Link>
    </nav>
  );
}
export function Profile() {
  const s = useLibrary();
  const [mode, setMode] = useState(""),
    [message, setMessage] = useState(""),
    [busy, wait] = useState(false);
  const [skip, decline] = useState(false);
  const hasGuest =
    s.ready &&
    s.scope &&
    !skip &&
    Object.values(guest()).some((r) => r.updated);
  async function login(token: string) {
    await call("login", {}, token);
    await refresh();
    setMode("");
  }
  return (
    <section className="learn-profile">
      <p role="status">
        {s.paused
          ? "History paused on this device. "
          : s.scope
            ? "Profile · "
            : "This device · "}
        {s.message || "Keep your place without an account."}
      </p>
      {!s.scope && s.available && (
        <>
          <p>
            A free profile unlocks all three episodes and syncs progress. Sign
            in with your email, password and authenticator app.
          </p>
          {mode === "sign" ? (
            <StudioIdentity complete={login} cancel={() => setMode("")} />
          ) : mode === "join" ? (
            <form
              className="studio-identity"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                wait(true);
                setMessage("");
                try {
                  const response = await auth(
                    "/signup?redirect_to=" +
                      encodeURIComponent(
                        location.origin + "/academy?view=learning",
                      ),
                    { email: f.get("email"), password: f.get("password") },
                  );
                  setMessage(
                    response.access_token
                      ? "Continue with sign-in to verify your authenticator."
                      : "Check your email for a confirmation link, then sign in here.",
                  );
                  setMode("sign");
                } catch {
                  setMessage(
                    "Could not register. Try signing in if you have an account.",
                  );
                } finally {
                  wait(false);
                }
              }}
            >
              <label>
                Email
                <input
                  type="email"
                  autoComplete="email"
                  name="email"
                  required
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  autoComplete="new-password"
                  name="password"
                  minLength={8}
                  required
                />
              </label>
              <button className="button" disabled={busy}>
                Create profile
              </button>
              <button type="button" onClick={() => setMode("")}>
                Cancel
              </button>
            </form>
          ) : (
            <div className="learn-actions">
              <button className="button" onClick={() => setMode("join")}>
                Create free profile
              </button>
              <button onClick={() => setMode("sign")}>Sign in</button>
            </div>
          )}
        </>
      )}
      {!s.scope && s.ready && !s.available && (
        <button className="text-link" onClick={() => void refresh()}>
          Retry profile connection
        </button>
      )}
      {s.scope && (
        <div className="learn-actions">
          {s.studio ? (
            <Link to="/account">Manage studio session</Link>
          ) : (
            <button
              onClick={() =>
                signOut().catch(() =>
                  setMessage("Could not confirm sign-out. Retry."),
                )
              }
            >
              Sign out
            </button>
          )}
        </div>
      )}
      {hasGuest && (
        <div>
          <p>
            Bring this browser’s guest history into your profile? Existing marks
            will be combined.
          </p>
          <div className="learn-actions">
            <button onClick={importGuest}>Import guest progress</button>
            <button onClick={() => decline(true)}>Keep separate</button>
          </div>
        </div>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
export default function MyLearning() {
  const s = useLibrary();
  const [filter, select] = useState("All"),
    [confirm, ask] = useState("");
  const entries = lessons
    .map((l) => ({ ...l, row: s.library[l.id] || blank }))
    .sort((a, b) => b.row.updated - a.row.updated);
  const recent = entries.find(
    (e) => e.row.updated && count(e.row.read) < e.sections.length,
  );
  const total = (type: "read" | "tried" | "seen") =>
    entries.reduce((n, e) => n + count(e.row[type]), 0);
  return (
    <div className="wrap page learn-page">
      <LearnNav />
      <h1>My Learning</h1>
      {recent && (
        <Link
          className="learn-resume"
          to={lessonPath(recent.id, recent.row.at)}
        >
          <small>Continue · {recent.title}</small>
          <strong>
            {recent.sections[recent.row.at]} <ArrowUpRight aria-hidden="true" />
          </strong>
        </Link>
      )}
      <div className="learn-stats">
        {(["seen", "read", "tried"] as const).map((key, i) => (
          <div key={key}>
            <strong>{total(key)}</strong>
            {["Viewed", "Marked read", "Practiced"][i]}
          </div>
        ))}
      </div>
      <p>
        Counts refer to sections. Mark each one as you read it. You can practice
        without marking it read.
      </p>
      <Profile />
      <div className="learn-actions">
        <button onClick={() => void refresh()}>Refresh progress</button>
        <button onClick={pause}>
          {s.paused ? "Resume history" : "Pause history"}
        </button>
        <button
          onClick={() => {
            const url = URL.createObjectURL(
              new Blob([JSON.stringify(s.library, null, 2)], {
                type: "application/json",
              }),
            );
            const a = document.createElement("a");
            a.href = url;
            a.download = "intervised-progress.json";
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}
        >
          Export history
        </button>
        <button onClick={() => ask("all")}>Reset history</button>
      </div>
      {confirm && (
        <div className="learn-actions" role="group" aria-label="Confirm reset">
          <p>
            Clear{" "}
            {confirm === "all"
              ? "all history"
              : lessons.find((e) => e.id === confirm)?.title}{" "}
            {s.scope ? "across your profile" : "on this device"}?
          </p>
          <button
            onClick={() => {
              reset(confirm === "all" ? undefined : confirm);
              ask("");
            }}
          >
            Confirm reset
          </button>
          <button onClick={() => ask("")}>Cancel</button>
        </div>
      )}
      <h2>Lesson history</h2>
      <div className="learn-actions">
        {["All", "In progress", "Unread", "Read", "Practiced"].map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => select(f)}>
            {f}
          </button>
        ))}
      </div>
      {entries.map(({ id, title, sections, row }) => {
        const read = count(row.read),
          n = sections.length;
        if (
          (filter === "In progress" && (!row.updated || read === n)) ||
          (filter === "Unread" && read === n) ||
          (filter === "Read" && read !== n) ||
          (filter === "Practiced" && !row.tried)
        )
          return null;
        const steps = Object.hasOwn(practice, id)
          ? practice[id as keyof typeof practice].slice(0, 3)
          : sections;
        return (
          <article className="learn-row" key={id}>
            <small>
              {series.some((e) => e.id === id)
                ? "Under the Hood"
                : id === "api"
                  ? "Public lesson"
                  : "Practice"}{" "}
              ·{" "}
              {row.updated
                ? new Date(row.updated).toLocaleDateString()
                : "Unexplored"}
            </small>
            <h3>
              <Link to={lessonPath(id, row.at)}>
                {title} <ArrowUpRight aria-hidden="true" />
              </Link>
            </h3>
            <progress
              max={n}
              value={read}
              aria-label={title + " reading coverage"}
            />
            <details>
              <summary>
                {read} of {n} read · {n - read} unread · {count(row.tried)}{" "}
                practiced
              </summary>
              {steps.map((label, i) => {
                const bit = 1 << i;
                return filter === "Unread" && row.read & bit ? null : (
                  <Link key={label} to={lessonPath(id, i)}>
                    <span>{label}</span>
                    <small>
                      {row.read & bit
                        ? "Read"
                        : row.seen & bit
                          ? "Viewed · unread"
                          : "Unread"}
                      {row.tried & bit ? " · Practiced" : ""}
                    </small>
                  </Link>
                );
              })}
              {row.updated > 0 && (
                <button
                  onClick={() => {
                    ask(id);
                    document.querySelector(".learn-profile")?.scrollIntoView();
                  }}
                >
                  Reset lesson
                </button>
              )}
            </details>
          </article>
        );
      })}
      {!entries.some(
        ({ row, sections }) =>
          filter === "All" ||
          (filter === "Practiced" && row.tried) ||
          (filter === "Read" && count(row.read) === sections.length) ||
          ((filter === "Unread" || (filter === "In progress" && row.updated)) &&
            count(row.read) < sections.length),
      ) && <p>No lessons in this view yet.</p>}
    </div>
  );
}
