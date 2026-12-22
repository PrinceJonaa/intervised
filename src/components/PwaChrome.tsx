import { useState } from "react";
import { Download, RefreshCw, WifiOff, X } from "lucide-react";
import {
  useInstallPrompt,
  useOnlineStatus,
  useServiceWorkerUpdate,
} from "../pwa";

export function PwaStatusBars() {
  const online = useOnlineStatus();
  const { updateAvailable, applyUpdate, dismissUpdate } =
    useServiceWorkerUpdate();

  return (
    <>
      {!online && (
        <div className="pwa-banner pwa-banner-offline" role="status" aria-live="polite">
          <WifiOff size={15} aria-hidden="true" />
          <span>
            Offline. Saved free catalog tracks remain playable; bookings,
            payments, and saves require a connection.
          </span>
        </div>
      )}
      {updateAvailable && (
        <div className="pwa-banner pwa-banner-update" role="status" aria-live="polite">
          <RefreshCw size={15} aria-hidden="true" />
          <span>A new version of Intervised is ready.</span>
          <div className="pwa-banner-actions">
            <button type="button" className="pwa-pill-btn" onClick={applyUpdate}>
              Reload app
            </button>
            <button
              type="button"
              className="pwa-icon-btn"
              aria-label="Update later"
              onClick={dismissUpdate}
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function InstallAppButton({ compact = false }: { compact?: boolean }) {
  const { canNativeInstall, installed, isIos, promptInstall } =
    useInstallPrompt();
  const [guideOpen, setGuideOpen] = useState(false);

  if (installed) return null;

  async function onClick() {
    if (canNativeInstall) {
      await promptInstall();
      return;
    }
    setGuideOpen((open) => !open);
  }

  return (
    <div className="pwa-install-wrap">
      <button
        type="button"
        className={compact ? "text-link pwa-install-trigger" : "button secondary pwa-install-trigger"}
        onClick={() => void onClick()}
      >
        <Download size={14} aria-hidden="true" />
        <span>Install app</span>
      </button>
      {guideOpen && (
        <div className="pwa-install-guide" role="region" aria-label="Install Intervised instructions">
          <div className="pwa-install-guide-head">
            <strong>Install Intervised</strong>
            <button
              type="button"
              className="pwa-icon-btn"
              aria-label="Close install instructions"
              onClick={() => setGuideOpen(false)}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
          {isIos ? (
            <ol>
              <li>Open Intervised in Safari on iPhone or iPad.</li>
              <li>Tap the Share button in the browser bar.</li>
              <li>Choose Add to Home Screen, then turn on Open as Web App if shown.</li>
              <li>Tap Add to launch Intervised like an app.</li>
            </ol>
          ) : (
            <p>
              Use your browser menu and choose Install app or Add to Home
              Screen. All studio features also remain available right in your
              browser.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
