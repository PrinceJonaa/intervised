import { useSyncExternalStore, useEffect } from "react";
import {
  blank,
  validLibrary,
  mergeEdits,
  type Library,
  type RecordState,
} from "./learningModel";

interface State {
  library: Library;
  scope: string;
  studio: boolean;
  expires: number;
  message: string;
  paused: boolean;
  ready: boolean;
  available: boolean;
}
const initial: State = {
  library: {},
  scope: "",
  studio: false,
  expires: 0,
  message: "",
  paused: false,
  ready: false,
  available: false,
};
let generation = 0;
let state = initial,
  base: Library = {},
  revision = 0,
  loading = false,
  writing = false,
  expiry: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
function publish(changes: Partial<State>) {
  state = { ...state, ...changes };
  listeners.forEach((f) => f());
}
const guestKey = "iv.learning.guest.1";
function read(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export function guest(): Library {
  const data = read(guestKey);
  return validLibrary(data) ? data : {};
}
function subscribe(f: () => void) {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
}
export async function call(op: string, data: object = {}, token?: string) {
  const response = await fetch("/api/session", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify({ action: "learn", op, ...data }),
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  const result = await response.json();
  if (response.status === 403 && state.scope) end();
  if (!response.ok && response.status !== 409)
    throw Error("Unable to access learning profile.");
  return { ...result, conflict: response.status === 409 };
}
function end(message = "Sign in again to sync your library.") {
  generation++;
  clearTimeout(expiry);
  base = {};
  revision = 0;
  publish({
    ...initial,
    available: true,
    library: guest(),
    ready: true,
    paused: !!read("iv.learning.pause"),
    message,
  });
}
function pending(scope: string) {
  return "iv.learning.unsent." + scope;
}
function persist() {
  const ok = state.scope
    ? write(pending(state.scope), { base, library: state.library })
    : write(guestKey, state.library);
  if (!ok)
    publish({
      message: "Storage unavailable. Keep this page open until you can sync.",
    });
}
async function flush() {
  if (writing || loading || !state.scope || state.library === base) return;
  writing = true;
  const scope = state.scope;
  try {
    let conflicts = 0;
    while (scope === state.scope && state.library !== base) {
      const sent = state.library;
      const data = await call("save", { library: sent, revision, scope });
      if (scope !== state.scope) return;
      if (!Number.isInteger(data.revision)) throw Error();
      revision = data.revision;
      if (data.conflict) {
        if (
          !validLibrary(data.library) ||
          data.scope !== scope ||
          ++conflicts > 3
        )
          throw Error();
        const merged = mergeEdits(data.library, base, state.library);
        base = data.library;
        publish({ library: merged });
        persist();
        continue;
      }
      base = sent;
      if (state.library === sent) {
        write(pending(scope), null);
        publish({ message: "Synced to your profile." });
      } else persist();
    }
  } catch {
    if (state.scope === scope)
      publish({ message: "Sync pending. Reconnect or retry to save changes." });
  } finally {
    writing = false;
  }
}
export async function refresh() {
  if (loading) return;
  if (writing) return;
  const start = generation;
  loading = true;
  if (!state.ready)
    publish({ library: guest(), paused: !!read("iv.learning.pause") });
  try {
    const data = await call("load");
    if (generation !== start) return;
    if (data.signedIn === false) {
      end(state.scope ? "Session ended. Sign in to continue." : "");
      return;
    }
    if (!data.scope || !data.expires || !validLibrary(data.library))
      throw Error();
    const saved = read(pending(data.scope));
    base = data.library;
    revision = data.revision;
    const library =
      validLibrary(saved?.base) && validLibrary(saved?.library)
        ? mergeEdits(base, saved.base, saved.library)
        : base;
    clearTimeout(expiry);
    expiry = setTimeout(
      () => end(),
      Math.max(0, data.expires * 1000 - Date.now()),
    );
    publish({
      library,
      available: true,
      scope: data.scope,
      studio: !!data.studio,
      expires: data.expires,
      ready: true,
      message: library === base ? "Synced to your profile." : "Syncing…",
    });
  } catch {
    if (start !== generation) return;
    publish({
      available: false,
      ready: true,
      message: state.scope
        ? "Sync pending. Retry when online."
        : "Profile sync unavailable. Guest progress stays on this device.",
    });
  } finally {
    loading = false;
    void flush();
  }
}
function focus() {
  if (document.visibilityState !== "hidden") void refresh();
}
function storage(e: StorageEvent) {
  if (e.key === "iv.learning.end") {
    end("Session changed.");
    void refresh();
  }
  if (!state.scope && e.key === guestKey) publish({ library: guest() });
}
export function useLibrary() {
  const current = useSyncExternalStore(
    subscribe,
    () => state,
    () => initial,
  );
  useEffect(() => {
    void refresh();
    window.addEventListener("online", focus);
    window.addEventListener("focus", focus);
    window.addEventListener("pageshow", focus);
    window.addEventListener("storage", storage);
    return () => {
      window.removeEventListener("online", focus);
      window.removeEventListener("focus", focus);
      window.removeEventListener("pageshow", focus);
      window.removeEventListener("storage", storage);
    };
  }, []);
  return current;
}
function update(library: Library) {
  publish({ library, message: state.scope ? "Syncing…" : "" });
  persist();
  void flush();
}
export function change(id: string, patch: Partial<RecordState>) {
  if (state.paused) return;
  const old = state.library[id] || blank;
  update({ ...state.library, [id]: { ...old, ...patch, updated: Date.now() } });
}
export function mark(
  id: string,
  step: number,
  kind: "seen" | "read" | "tried",
  on = true,
) {
  const old = state.library[id] || blank,
    bit = 1 << step;
  change(id, {
    at: step,
    seen: old.seen | bit,
    [kind]: on ? old[kind] | bit : old[kind] & ~bit,
  });
}
export function reset(id?: string) {
  const library = { ...state.library };
  if (id) library[id] = { ...blank };
  else for (const k in library) library[k] = { ...blank };
  update(library);
}
export function pause() {
  write("iv.learning.pause", !state.paused);
  publish({ paused: !state.paused });
}
export function importGuest() {
  if (!state.scope) return;
  const merged = mergeEdits(state.library, {}, guest());
  update(merged);
  if (read(pending(state.scope))) write(guestKey, null);
}
export function forgetSession() {
  end("Signed out.");
  write("iv.learning.end", Date.now());
}
export async function signOut() {
  await call("logout");
  forgetSession();
}
