import { FrameBudget, PresentationClock } from "./performance";
import { useEffect, useRef } from "react";
import type { Scene } from "../public/engine/studio_light";
const modulePath = "/engine/studio_light.js";
let ready: Promise<typeof import("../public/engine/studio_light")> | undefined;
function engine() {
  return (ready ??= import(/* @vite-ignore */ modulePath).then(async (mod) => {
    await mod.default();
    return mod;
  }));
}
export function Light({ enabled }: { enabled: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const host = el.parentElement!;
    const connection = (
      navigator as Navigator & {
        connection?: EventTarget & { saveData?: boolean };
        deviceMemory?: number;
      }
    ).connection;
    const policy = matchMedia("(prefers-reduced-motion: reduce)");
    if (
      !enabled ||
      !("gpu" in navigator) ||
      !("IntersectionObserver" in window) ||
      new URLSearchParams(location.search).get("effects") === "off"
    )
      return;
    let disposed = false,
      visible = false,
      pending = false,
      failures = 0,
      raf = 0,
      timer = 0,
      scene: Scene | undefined;
    let last = 0,
      x = 0.5,
      y = 0.5,
      tx = 0.5,
      ty = 0.5;
    const mobile = matchMedia("(pointer:coarse), (max-width: 850px)").matches;
    const budget = new FrameBudget(mobile),
      clock = new PresentationClock();
    let rate = budget.rate;
    const audio = document.querySelector<HTMLAudioElement>("audio[data-radio]");
    const allowed = () =>
      !disposed &&
      visible &&
      !document.hidden &&
      !policy.matches &&
      !connection?.saveData &&
      !document.querySelector("dialog[open]");
    function stop() {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      raf = timer = last = 0;
    }
    function release() {
      stop();
      delete el.dataset.fps;
      el.style.opacity = "0";
      const old = scene;
      scene = undefined;
      try {
        old?.free();
      } catch {
        /* A lost device may already be gone. */
      }
    }
    function fail() {
      release();
      if (++failures < 2) update();
    }
    function size() {
      if (!scene) return;
      const dpr = Math.min(
        devicePixelRatio,
        mobile ? 0.85 : rate === 60 ? 1.25 : 1,
        (mobile ? 480 : 900) / Math.max(1, host.clientWidth),
      );
      el.width = Math.max(1, Math.round(host.clientWidth * dpr));
      el.height = Math.max(1, Math.round(host.clientHeight * dpr));
      scene.resize(el.width, el.height);
    }
    function render(now: number) {
      raf = 0;
      if (!scene || !allowed()) return;
      const delta = last ? now - last : 1000 / rate;
      if (delta >= 1000 / rate - 1) {
        budget.sample(delta);
        try {
          if (!budget.rate) {
            failures = 2;
            release();
            return;
          }
          if (rate !== budget.rate) {
            rate = budget.rate;
            size();
          }
          last = now;
          const elapsed = clock.advance(delta);
          const smoothing = -Math.expm1(-Math.min(delta, 100) / 180);
          x += (tx - x) * smoothing;
          y += (ty - y) * smoothing;
          const beat =
            audio && !audio.paused
              ? Math.pow(
                  1 -
                    (((audio.currentTime * (Number(audio.dataset.bpm) || 60)) /
                      60) %
                      1),
                  4,
                )
              : 0;
          if (
            !scene.draw(
              elapsed,
              x,
              y,
              Math.min(1, beat * 0.65 + Math.abs(tx - x) + Math.abs(ty - y)),
            )
          )
            return fail();
          if (el.dataset.fps !== String(rate)) {
            el.dataset.fps = String(rate);
            el.style.opacity = "1";
          }
        } catch {
          return fail();
        }
      }
      raf = requestAnimationFrame(render);
    }
    async function start() {
      timer = 0;
      if (!allowed() || pending) return;
      pending = true;
      try {
        const mod = await engine();
        if (!allowed()) return;
        const next = await mod.mount(el);
        if (!allowed()) {
          next.free();
          return;
        }
        scene = next;
        size();
        const context = el.getContext("webgpu") as unknown as {
          getConfiguration?: () => {
            device: { lost: Promise<unknown> };
          } | null;
        };
        void context?.getConfiguration?.()?.device.lost.then(() => {
          if (!disposed && scene === next) fail();
        });
        raf = requestAnimationFrame(render);
      } catch {
        fail();
      } finally {
        pending = false;
        if (!scene && allowed()) update();
      }
    }
    function update() {
      if (!allowed()) {
        stop();
        if (policy.matches || connection?.saveData) release();
        return;
      }
      if (raf || timer || pending || failures >= 2) return;
      if (scene) raf = requestAnimationFrame(render);
      else timer = window.setTimeout(start, failures ? 1500 : 950);
    }
    function move(e: PointerEvent) {
      if (!scene) return;
      const r = host.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width;
      ty = 1 - (e.clientY - r.top) / r.height;
    }
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      update();
    });
    const ro = new ResizeObserver(() => {
      try {
        size();
      } catch {
        fail();
      }
    });
    const dialogs = new MutationObserver(update);
    dialogs.observe(document.body, {
      attributes: true,
      attributeFilter: ["open"],
      subtree: true,
      childList: true,
    });
    io.observe(host);
    ro.observe(host);
    host.addEventListener("pointermove", move);
    document.addEventListener("visibilitychange", update);
    connection?.addEventListener("change", update);
    policy.addEventListener("change", update);
    return () => {
      disposed = true;
      io.disconnect();
      ro.disconnect();
      dialogs.disconnect();
      host.removeEventListener("pointermove", move);
      document.removeEventListener("visibilitychange", update);
      connection?.removeEventListener("change", update);
      policy.removeEventListener("change", update);
      release();
    };
  }, [enabled]);
  return <canvas className="studio-light" ref={ref} aria-hidden="true" />;
}
