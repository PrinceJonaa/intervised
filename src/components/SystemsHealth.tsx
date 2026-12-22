import { useCallback, useEffect, useState } from "react";
import { getDeviceCapabilities, type DeviceCapabilities } from "../pwa";

const PUSH_PREF_KEY = "intervised.adm.push-generic.v1";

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

  useEffect(() => {
    void probeHealth();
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
  }, [probeHealth]);

  async function requestNotificationPermission() {
    setPushNote("");
    if (!("Notification" in window)) {
      setPushNote("This browser does not support notifications.");
      return;
    }
    if (caps.ios && !caps.standalone) {
      setPushNote(
        "On iPhone/iPad, install Intervised to your Home Screen first (Share -> Add to Home Screen) to enable web notifications.",
      );
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      setCaps(getDeviceCapabilities());
      if (permission === "granted") {
        setPushNote(
          "Browser permission granted. Live server-side Web Push delivery stays inactive until VAPID keys and push subscription storage are configured.",
        );
      } else if (permission === "denied") {
        setPushNote("Notifications blocked in browser settings.");
      } else {
        setPushNote("Notification prompt dismissed.");
      }
    } catch {
      setPushNote("Could not request notification permission.");
    }
  }

  function toggleGeneric(next: boolean) {
    setGenericPreview(next);
    try {
      window.localStorage.setItem(PUSH_PREF_KEY, String(next));
    } catch {
      // Ignore storage denial.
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
            <h3>Operational notifications (opt-in)</h3>
            <p className="adm-card-sub">
              Requested only on click. Live Web Push relay requires server VAPID keys before alerts can deliver in the background.
            </p>
          </div>
          <button
            type="button"
            className="adm-btn"
            onClick={() => void requestNotificationPermission()}
          >
            {caps.notificationPermission === "granted"
              ? "Check notification state"
              : "Enable notifications"}
          </button>
        </div>
        <label style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", fontSize: "0.86rem" }}>
          <input
            type="checkbox"
            checked={genericPreview}
            onChange={(e) => toggleGeneric(e.target.checked)}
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
