import { Editorial } from "./Editorial";
import { Assignments } from "./Assignments";
import { Workspace } from "./Workspace";
import { useState } from "react";
import { Link } from "react-router";
export function MemberSession() {
  const [editor, edit] = useState(false);
  const [manager, manage] = useState(false);
  const [state, set] = useState<"guest" | "member" | "reviewer">("guest");
  const [busy, wait] = useState(false),
    [notice, say] = useState("");
  async function change() {
    const logout = state !== "guest";
    wait(true);
    try {
      const call = async (action: string) => {
        const response = await fetch("/api/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
          cache: "no-store",
        });
        if (!response.ok) throw Error();
        return response.json();
      };
      if (logout) {
        const result = await call("logout");
        if (result.signedIn !== false) throw Error();
        set("guest");
        say("Studio session ended.");
      } else {
        let current = await call("status");
        if (!current.signedIn) {
          await call("exchange");
          current = await call("status");
        }
        if (!current.signedIn) throw Error();
        edit(current.editor === true);
        manage(current.manager === true);
        set(current.reviewer ? "reviewer" : "member");
        say("Studio session active.");
      }
    } catch {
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
    <div className="panel">
      <p>
        Continue with your verified studio account to access your workspace.
      </p>
      <p role="status">{notice}</p>
      {state === "reviewer" && (
        <p>
          <Link className="text-link" to="/account?reviews">
            Review Academy work ↗
          </Link>
        </p>
      )}
      {editor && state !== "guest" && !busy && <Editorial />}
      {manager && state !== "guest" && !busy && <Assignments />}
      {state !== "guest" && !busy && <Workspace />}
      <button className="button" disabled={busy} onClick={change}>
        {state === "guest"
          ? "Continue with studio account"
          : "Sign out of studio"}
      </button>
    </div>
  );
}
