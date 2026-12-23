import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

// Working lists reopen where the merchant left them. Other tabs start at the top.
const REMEMBERED = new Set(["dashboard", "orders", "menu", "payments"]);

export function useScreenScrollMemory(screen: string) {
  const positions = useRef(new Map<string, number>());
  const current = useRef(screen);
  const restoring = useRef(false);

  // Capture before React replaces the old screen (which can clamp scrollY).
  const rememberBeforeNavigation = useCallback((nextScreen: string) => {
    if (nextScreen !== current.current && !restoring.current) {
      positions.current.set(current.current, window.scrollY);
    }
  }, []);

  useEffect(() => {
    const save = () => {
      if (!restoring.current) positions.current.set(current.current, window.scrollY);
    };
    window.addEventListener("scroll", save, { passive: true });
    return () => window.removeEventListener("scroll", save);
  }, []);

  useLayoutEffect(() => {
    if (current.current === screen) return;
    current.current = screen;
    const target = REMEMBERED.has(screen) ? positions.current.get(screen) ?? 0 : 0;
    restoring.current = true;
    let frame = 0;
    let cancelled = false;
    let stableFrames = 0;
    const started = performance.now();
    const stop = () => {
      if (cancelled) return;
      cancelled = true;
      cancelAnimationFrame(frame);
      restoring.current = false;
      positions.current.set(screen, window.scrollY);
      for (const event of ["wheel", "touchstart", "pointerdown", "keydown"] as const) {
        window.removeEventListener(event, stop);
      }
    };
    const restore = () => {
      if (cancelled) return;
      window.scrollTo({ top: target, behavior: "instant" });
      // Some lists expand during the initial layout or after their data arrives.
      stableFrames = Math.abs(window.scrollY - target) <= 1 ? stableFrames + 1 : 0;
      if (stableFrames >= 3 || performance.now() - started >= 500) stop();
      else frame = requestAnimationFrame(restore);
    };
    for (const event of ["wheel", "touchstart", "pointerdown", "keydown"] as const) {
      window.addEventListener(event, stop, { passive: true, once: true });
    }
    restore();
    return stop;
  }, [screen]);

  return rememberBeforeNavigation;
}
