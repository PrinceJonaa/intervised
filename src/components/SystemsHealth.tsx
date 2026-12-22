import { useCallback, useEffect, useState } from "react";
import { getDeviceCapabilities, type DeviceCapabilities } from "../pwa";

const PUSH_PREF_KEY = "intervised.adm.push-generic.v1";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replaceAll("-", "+").replaceAll("_", "/");
  const raw = atob(base64);
  const buf = new ArrayBuffer(raw.length);
  const out = new Uint8Array(buf);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function pushRpc(operation: string, fields: Record<string, unknown> = {}) {
  const res = await fetch("/api/session", {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...fields, action: "push", operation }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Push request failed (${res.status}).`);
  return data;
}

export function SystemsHealth({ storageConfigured }: { storageConfigured: boolean }) {
  const [health, setHealth] = useState<{
    state: "idle" | "checking" | "ok" | "error";
    latencyMs?: number;
    checkedAt?: string;
    detail?: string;
  }>({ state: "idle" });
  const [caps, setCaps] = useState<DeviceCapabilities>(() =>
    getDeviceCapabilities(),
  );
  const [quota, setQuota] = useState<{ usageMb: number; quotaMb: number } | null>(
    null,
  );
  const [genericPreview, setGenericPreview] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(PUSH_PREF_KEY) !== "false";
    } catch {
      return true;
    }
  });
  const [pushStatus, setPushStatus] = useState<{
    loaded: boolean;
    configured: boolean;
    publicKey: string | null;
    subscriptionCount: number;
    browserSubscribed: boolean;
  }>({
    loaded: false,
    configured: false,
    publicKey: null,
    subscriptionCount: 0,
    browserSubscribed: false,
  });
  const [pushBusy, setPushBusy] = useState(false);
  const [pushNote, setPushNote] = useState("");

  const probeHealth = useCallback(async () => {
    setHealth({ state: "checking" });
    const start = performance.now();
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      const latencyMs = Math.round(performance.now() - start);
      const body = await res.json().catch(() => ({}));
      setHealth({
        state: res.ok && body.ok ? "ok" : "error",
        latencyMs,
        checkedAt: new Date().toLocaleTimeString(),
        detail: res.ok ? "Worker and routing reachable" : `HTTP ${res.status}`,
      });
    } catch {
      setHealth({
        state: "error",
        checkedAt: new Date().toLocaleTimeString(),
        detail: "Offline or unreachable",
      });
    }
    setCaps(getDeviceCapabilities());
  }, []);

  const refreshPushStatus = useCallback(async () => {
    try {
      const server = await pushRpc("status");
      let browserSubscribed = false;
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration("/");
        const existing = await reg?.pushManager?.getSubscription();
        browserSubscribed = !!existing;
      }
      setPushStatus({
        loaded: true,
        configured: server.configured === true,
        publicKey: typeof server.publicKey === "string" ? server.publicKey : null,
        subscriptionCount: Number(server.subscriptionCount ?? 0),
        browserSubscribed,
      });
      if (typeof server.genericPreview === "boolean") {
        setGenericPreview(server.genericPreview);
      }
    } catch {
      setPushStatus((prev) => ({ ...prev, loaded: true }));
    }
  }, []);

  useEffect(() => {
    void probeHealth();
    void refreshPushStatus();
    if (navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then((est) => {
          if (est.quota) {
            setQuota({
              usageMb: Math.round(((est.usage ?? 0) / 1048576) * 10) / 10,
              quotaMb: Math.round((est.quota / 1048576) * 10) / 10,
            });
          }
        })
        .catch(() => undefined);
    }
  }, [probeHealth, refreshPushStatus]);

  async function enablePush() {
    setPushNote("");
    if (!("Notification" in window) || !("serviceWorker" in navigator)) {
      setPushNote("This browser does not support Web Push notifications.");
      return;
    }
    if (caps.ios && !caps.standalone) {
      setPushNote(
        "On iPhone/iPad, install Intervised to your Home Screen first (Share -> Add to Home Screen) to enable Web Push.",
      );
      return;
    }
    if (!pushStatus.configured || !pushStatus.publicKey) {
      setPushNote("Server VAPID keys are not configured yet.");
      return;
    }
    setPushBusy(true);
    try {
      const permission = await Notification.requestPermission();
      setCaps(getDeviceCapabilities());
      if (permission !== "granted") {
        setPushNote(
          permission === "denied"
            ? "Notifications blocked in browser settings."
            : "Notification prompt dismissed.",
        );
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      const sub =
        existing ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(pushStatus.publicKey),
        }));
      await pushRpc("subscribe", {
        subscription: sub.toJSON(),
        genericPreview,
        userAgent: navigator.userAgent.slice(0, 180),
      });
      await refreshPushStatus();
      setPushNote("Background Web Push enabled for this device.");
    } catch (e) {
      setPushNote(e instanceof Error ? e.message : "Could not enable push notifications.");
    } finally {
      setPushBusy(false);
    }
  }

  async function disablePush() {
    setPushBusy(true);
    setPushNote("");
    try {
      const reg = await navigator.serviceWorker?.getRegistration("/");
      const sub = await reg?.pushManager?.getSubscription();
      const endpoint = sub?.endpoint;
      if (sub) await sub.unsubscribe();
      await pushRpc("unsubscribe", endpoint ? { endpoint } : {});
      await refreshPushStatus();
      setPushNote("Background Web Push disabled for this device.");
    } catch (e) {
      setPushNote(e instanceof Error ? e.message : "Could not disable push notifications.");
    } finally {
      setPushBusy(false);
    }
  }

  async function sendTestPush() {
    setPushBusy(true);
    setPushNote("");
    try {
      const res = await pushRpc("test");
      setPushNote(
        `Test push sent: ${res.sent} delivered, ${res.failed} failed, ${res.revoked} revoked.`,
      );
      await refreshPushStatus();
    } catch (e) {
      setPushNote(e instanceof Error ? e.message : "Could not send test push.");
    } finally {
      setPushBusy(false);
    }
  }

  async function toggleGeneric(next: boolean) {
    setGenericPreview(next);
    try {
      window.localStorage.setItem(PUSH_PREF_KEY, String(next));
    } catch {
      // Ignore storage denial.
    }
    if (pushStatus.subscriptionCount > 0) {
      try {
        await pushRpc("preference", { genericPreview: next });
      } catch {
        // Non-fatal; state stays clear.
      }
    }
  }

  return (
    <div className="adm-main">
      <div className="adm-card">
        <div className="adm-card-head">
          <div>
            <h3>Systems &amp; runtime health</h3>
            <p className="adm-card-sub">
              Live connectivity and capability checks. Installed mode never grants extra authority.
            </p>
          </div>
          <button
            type="button"
            className="adm-btn"
            disabled={health.state === "checking"}
            onClick={() => void probeHealth()}
          >
            {health.state === "checking" ? "Checking…" : "Run health check"}
          </button>
        </div>

        <div className="adm-status-grid">
          <div className="adm-status-tile">
            <span>API health</span>
            <strong>
              {health.state === "ok"
                ? `Healthy (${health.latencyMs} ms)`
                : health.state === "checking"
                  ? "Checking…"
                  : health.detail || "Unavailable"}
            </strong>
            {health.checkedAt && <small>Checked {health.checkedAt}</small>}
          </div>
          <div className="adm-status-tile">
            <span>Connectivity</span>
            <strong>{caps.online ? "Online" : "Offline"}</strong>
            <small>Mutations require server confirmation</small>
          </div>
          <div className="adm-status-tile">
            <span>Private media (R2)</span>
            <strong>{storageConfigured ? "Configured" : "Unavailable"}</strong>
            <small>No public bucket exposure</small>
          </div>
          <div className="adm-status-tile">
            <span>Display mode</span>
            <strong>{caps.standalone ? "Installed app" : "Browser tab"}</strong>
            <small>Same permissions and session expiry</small>
          </div>
          <div className="adm-status-tile">
            <span>Commerce mode</span>
            <strong>Sandbox only</strong>
            <small>Afterpay live is off; no real charges</small>
          </div>
          <div className="adm-status-tile">
            <span>Offline storage</span>
            <strong>
              {quota ? `${quota.usageMb} MB / ${quota.quotaMb} MB` : "Unavailable"}
            </strong>
            <small>Public shell and saved free MP3s only</small>
          </div>
        </div>
      </div>

      <div className="adm-card">
        <div className="adm-card-head">
          <div>
            <h3>Device capabilities</h3>
            <p className="adm-card-sub">
              Feature-detected in this browser. Missing capabilities fall back cleanly.
            </p>
          </div>
        </div>
        <div className="adm-status-grid">
          {[
            ["Service worker", caps.serviceWorker ? "Supported" : "Unsupported"],
            ["Cache storage", caps.cacheStorage ? "Supported" : "Unsupported"],
            ["Camera / mic API", caps.mediaDevices ? "Available" : "Fallback picker only"],
            ["Media Session", caps.mediaSession ? "Supported" : "Basic playback only"],
            ["Push API", caps.pushManager ? "Supported" : "Unsupported"],
            ["Notifications", caps.notificationPermission],
          ].map(([label, val]) => (
            <div className="adm-status-tile" key={label}>
              <span>{label}</span>
              <strong>{val}</strong>
            </div>
          ))}
        </div>
      </div>

      <div className="adm-card">
        <div className="adm-card-head">
          <div>
            <h3>Background Web Push (VAPID)</h3>
            <p className="adm-card-sub">
              {pushStatus.loaded
                ? pushStatus.configured
                  ? `Server VAPID relay configured · ${pushStatus.subscriptionCount} active device(s) for your account.`
                  : "Server VAPID keys are not configured."
                : "Checking push configuration…"}
            </p>
          </div>
          <div className="adm-toolbar">
            <button
              type="button"
              className="adm-btn adm-btn-primary"
              disabled={pushBusy || !pushStatus.configured}
              onClick={() => void enablePush()}
            >
              {pushStatus.browserSubscribed ? "Resync subscription" : "Enable push"}
            </button>
            {pushStatus.subscriptionCount > 0 && (
              <>
                <button
                  type="button"
                  className="adm-btn"
                  disabled={pushBusy}
                  onClick={() => void sendTestPush()}
                >
                  Send test push
                </button>
                <button
                  type="button"
                  className="adm-btn"
                  disabled={pushBusy}
                  onClick={() => void disablePush()}
                >
                  Disable push
                </button>
              </>
            )}
          </div>
        </div>
        <label style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", fontSize: "0.86rem" }}>
          <input
            type="checkbox"
            checked={genericPreview}
            onChange={(e) => void toggleGeneric(e.target.checked)}
          />
          Use generic lock-screen text (no client or payment details)
        </label>
        {pushNote && (
          <p className="adm-card-sub" role="status">
            {pushNote}
          </p>
        )}
      </div>

      <div className="adm-card">
        <div className="adm-card-head">
          <div>
            <h3>SoundCraft &amp; independent apps</h3>
            <p className="adm-card-sub">
              Hosted separately on Cloudflare Pages with cross-origin isolation and zero shared private Intervised credentials.
            </p>
          </div>
          <a
            className="adm-btn adm-btn-primary"
            href="https://intervised-soundcraft.pages.dev"
            target="_blank"
            rel="noopener noreferrer"
          >
            Launch SoundCraft
          </a>
        </div>
      </div>
    </div>
  );
}
