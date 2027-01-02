import {forgetSession} from "../learningStore";
import { StudioIdentity } from "./StudioIdentity";
import { Editorial } from "./Editorial";
import { Assignments } from "./Assignments";
import { Workspace } from "./Workspace";
import { InstallAppButton } from "../components/PwaChrome";
import { clearPrivateClientCaches } from "../pwa";
import { lazy, Suspense, useEffect, useState } from "react";
import { Link } from "react-router";
const Client = lazy(() => import("./Client"));
const Owner = lazy(() => import("./Owner"));
export function MemberSession() {
  const [owner, own] = useState(false);
  const [editor, edit] = useState(false);
  const [manager, manage] = useState(false);
  const [state, set] = useState<"guest" | "member" | "reviewer">("guest");
  const [busy, wait] = useState(false),
    [notice, say] = useState("");
  const [unavailable, setUnavailable] = useState(false);
  const [desk, setDesk] = useState("Studio");
  const [identity, showIdentity] = useState(false);
  const [recoveryToken, setRecoveryToken] = useState("");
  const [recoveryError, setRecoveryError] = useState("");
  useEffect(() => {
    if (typeof window === "undefined" || !window.location.hash) return;
    const raw = window.location.hash.replace(/^#/, "");
    const params = new URLSearchParams(raw);
    const type = params.get("type");
    const accessToken = params.get("access_token");
    const err = params.get("error");
    if (type === "recovery" && accessToken) {
      setRecoveryToken(accessToken);
      setRecoveryError("");
      showIdentity(true);
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search,
      );
    } else if (err && (type === "recovery" || params.has("error_code"))) {
      setRecoveryError(
        "This password link has expired or is invalid. Request a new password link below.",
      );
      showIdentity(true);
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search,
      );
    }
  }, []);
  async function change(all = false, assertion?: string) {
    const logout = state !== "guest";
    wait(true);
    setUnavailable(false);
    say("");
    try {
      const call = async (action: string) => {
        const response = await fetch("/api/session", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(action === "exchange" && assertion ? { Authorization: "Bearer " + assertion } : {}) },
          body: JSON.stringify({ action }),
          cache: "no-store",
        });
        if (!response.ok) throw Error();
        return response.json();
      };
      if (logout) {
        const result = await call(all ? "revokeSessions" : "logout");
        if (result.signedIn !== false) throw Error();
        set("guest");
        own(false); edit(false); manage(false); setDesk("Studio");
        clearPrivateClientCaches();forgetSession();
        say("Studio session ended.");
      } else {
        let current = await call("status");
        if (!current.signedIn) {
          if (!assertion) { showIdentity(true); return; }
          await call("exchange");
          current = await call("status");
        }
        if (!current.signedIn) throw Error();
        own(current.owner === true);
        setDesk(current.owner === true ? "Studio" : "My work");
        edit(current.editor === true);
        manage(current.manager === true);
        set(current.reviewer ? "reviewer" : "member");
        showIdentity(false);
        say("Studio session active.");
      }
    } catch {
      if (!logout) setUnavailable(true);
      if (assertion) throw Error("Studio exchange failed.");
      say(
        logout
          ? "Could not confirm sign-out. Try again."
          : "Studio sign-in is unavailable. Contact the studio for help.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <div className="panel member-session-panel">
      {state === "guest" && (
        <p>
          Continue with your verified studio account to access your workspace.
        </p>
      )}
      <p className="member-session-notice" role="status">{busy ? (state === "guest" ? "Checking studio access…" : "Ending studio session…") : notice}</p>
      {state !== "guest" && !busy && <nav className="private-desk-nav tabs" aria-label="Private workspaces">{[...(owner ? ["Studio"] : []), "My work", "Client", "Academy"].map(name => <button key={name} aria-pressed={desk === name} onClick={() => setDesk(name)}>{name}</button>)}</nav>}
      {owner && state !== "guest" && !busy && desk === "Studio" ? (
        <Suspense fallback={<p>Opening studio…</p>}>
          <Owner editor={editor} reviewer={state === "reviewer"} />
        </Suspense>
      ) : (
        <>
          {" "}
          {state === "reviewer" && desk === "Academy" && (
            <p>
              <Link className="text-link" to="/account?reviews">
                Review Academy work
              </Link>
            </p>
          )}
          {editor && state !== "guest" && !busy && desk === "My work" && <Editorial />}
          {manager && state !== "guest" && !busy && desk === "My work" && <Assignments />}
          {state !== "guest" && !busy && desk === "My work" && <Workspace />}
        </>
      )}
      {state !== "guest" && !busy && (
        <>
          {desk === "Client" && <Suspense fallback={<p>Opening client workspace…</p>}><Client /></Suspense>}
          {desk === "Academy" && <section className="private-desk-intro"><h2>Academy workspace</h2><p>Practice a capability, develop evidence and request feedback. Training does not automatically grant client work.</p><div className="ways"><Link to="/academy/workspace?view=Learn">Learning methods</Link><Link to="/academy/workspace?view=Projects">Practice projects</Link><Link to="/academy">Choose a skill</Link></div></section>}
          <button className="button secondary" onClick={() => change(true)}>
            Sign out all studio sessions
          </button>
        </>
      )}
      {identity && state === "guest" && (
        <StudioIdentity
          complete={(token) => change(false, token)}
          cancel={() => {
            setRecoveryToken("");
            setRecoveryError("");
            showIdentity(false);
          }}
          initialRecoveryToken={recoveryToken}
          initialError={recoveryError}
          onRecoveryConsumed={() => {
            setRecoveryToken("");
            setRecoveryError("");
          }}
        />
      )}
      {!identity && <button className={unavailable ? "button secondary" : "button"} disabled={busy} aria-busy={busy} onClick={() => change()}>
        {busy ? "Please wait…" : state === "guest"
          ? (unavailable ? "Retry studio sign-in" : "Continue with studio account")
          : "Sign out of studio"}
      </button>}
      <InstallAppButton compact />
    </div>
  );
}
