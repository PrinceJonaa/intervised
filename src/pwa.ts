import { useCallback, useEffect, useState } from "react";

export type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function isStandaloneMode(): boolean {
  if (typeof window === "undefined") return false;
  const mq = window.matchMedia?.("(display-mode: standalone)").matches === true;
  const iosStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
    true;
  return mq || iosStandalone;
}

export function isIosBrowser(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent || "";
  return (
    /iPhone|iPad|iPod/i.test(ua) ||
    (window.navigator.platform === "MacIntel" &&
      window.navigator.maxTouchPoints > 1)
  );
}

export function useStandaloneMode(): boolean {
  const [standalone, setStandalone] = useState<boolean>(() =>
    isStandaloneMode(),
  );
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const media = window.matchMedia("(display-mode: standalone)");
    const sync = () => setStandalone(isStandaloneMode());
    sync();
    media.addEventListener?.("change", sync);
    return () => media.removeEventListener?.("change", sync);
  }, []);
  return standalone;
}

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator === "undefined" ? true : navigator.onLine !== false,
  );
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);
  return online;
}

export function useInstallPrompt() {
  const [deferred, setDeferred] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState<boolean>(() => isStandaloneMode());
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferred) return "unavailable" as const;
    await deferred.prompt();
    const choice = await deferred.userChoice;
    if (choice.outcome === "accepted") {
      setInstalled(true);
      setDeferred(null);
    }
    return choice.outcome;
  }, [deferred]);

  return {
    canNativeInstall: !!deferred && !installed,
    installed,
    isIos: isIosBrowser(),
    promptInstall,
  };
}

export function useServiceWorkerUpdate() {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(
    null,
  );
  const [swActive, setSwActive] = useState(false);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      import.meta.env.DEV
    )
      return;

    let cancelled = false;
    let refreshing = false;
    const hadController = !!navigator.serviceWorker.controller;

    const onControllerChange = () => {
      // Only reload on a real user-approved update, never on first-time install/claim.
      if (!hadController || refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      onControllerChange,
    );

    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((reg) => {
        if (cancelled) return;
        setSwActive(!!reg.active);
        if (reg.waiting && navigator.serviceWorker.controller) {
          setWaitingWorker(reg.waiting);
        }
        reg.addEventListener("updatefound", () => {
          const worker = reg.installing;
          if (!worker) return;
          worker.addEventListener("statechange", () => {
            if (
              worker.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              setWaitingWorker(worker);
            } else if (worker.state === "activated") {
              setSwActive(true);
            }
          });
        });
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        onControllerChange,
      );
    };
  }, []);

  const applyUpdate = useCallback(() => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
  }, [waitingWorker]);

  const dismissUpdate = useCallback(() => {
    setWaitingWorker(null);
  }, []);

  return { updateAvailable: !!waitingWorker, swActive, applyUpdate, dismissUpdate };
}

export function clearPrivateClientCaches() {
  if (typeof window === "undefined") return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith("intervised.adm.")) keys.push(k);
    }
    for (const k of keys) window.localStorage.removeItem(k);
  } catch {
    // Ignore storage denial in strict privacy modes.
  }
  try {
    navigator.serviceWorker?.controller?.postMessage({
      type: "CLEAR_PRIVATE_STATE",
    });
  } catch {
    // Non-fatal.
  }
}

export type DeviceCapabilities = {
  serviceWorker: boolean;
  cacheStorage: boolean;
  notifications: boolean;
  notificationPermission: NotificationPermission | "unsupported";
  pushManager: boolean;
  mediaDevices: boolean;
  mediaSession: boolean;
  standalone: boolean;
  ios: boolean;
  online: boolean;
};

export function getDeviceCapabilities(): DeviceCapabilities {
  if (typeof window === "undefined") {
    return {
      serviceWorker: false,
      cacheStorage: false,
      notifications: false,
      notificationPermission: "unsupported",
      pushManager: false,
      mediaDevices: false,
      mediaSession: false,
      standalone: false,
      ios: false,
      online: true,
    };
  }
  const hasNotif = "Notification" in window;
  return {
    serviceWorker: "serviceWorker" in navigator,
    cacheStorage: "caches" in window,
    notifications: hasNotif,
    notificationPermission: hasNotif ? Notification.permission : "unsupported",
    pushManager: "PushManager" in window,
    mediaDevices:
      typeof navigator.mediaDevices !== "undefined" &&
      typeof navigator.mediaDevices.getUserMedia === "function",
    mediaSession: "mediaSession" in navigator,
    standalone: isStandaloneMode(),
    ios: isIosBrowser(),
    online: navigator.onLine !== false,
  };
}
