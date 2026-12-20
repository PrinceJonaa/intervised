import { useRef, useEffect, useState } from "react";
export function useNear(defer = true, margin = 180) {
  const root = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(!defer);
  useEffect(() => {
    if (!defer) return;
    if (!("IntersectionObserver" in window)) {
      setReady(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setReady(true);
          io.disconnect();
        }
      },
      { rootMargin: margin + "px" },
    );
    if (root.current) io.observe(root.current);
    return () => io.disconnect();
  }, [defer, margin]);
  return { root, ready };
}
