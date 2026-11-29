/**
 * The small hooks of the main window: theme, motion, a kept choice, the phone layout, today's date.
 * Moved out of App.tsx (audit of publication 29.11.2026, point 5 a).
 */
import { useEffect, useRef, useState } from "react";
import { IS_DEMO } from "../demo";
import { smoothly, type Motion } from "./motion";
import type { Theme } from "./Settings";

export function useTheme(): [Theme, (t: Theme) => void] {
  const [theme, setTheme] = useState<Theme>(() => {
    const kept = IS_DEMO ? null : localStorage.getItem("theme");
    return kept === "light" || kept === "dark" ? kept : "system";
  });
  const first = useRef(true);
  useEffect(() => {
    // The demo keeps nothing between visits.
    if (!IS_DEMO) localStorage.setItem("theme", theme);
    const apply = () => {
      if (theme === "system") delete document.documentElement.dataset.theme;
      else document.documentElement.dataset.theme = theme;
    };
    // The whole page fades to the other theme (not only the background); the first paint at once.
    if (first.current) apply();
    else smoothly(apply, "theme");
    first.current = false;
    // Android: the status and navigation bars take the same light or dark colours (MainActivity.kt).
    const bars = (window as { AndroidBars?: { theme(dark: boolean): void } }).AndroidBars;
    if (!bars) return;
    const system = window.matchMedia("(prefers-color-scheme: dark)");
    const paint = () => bars.theme(theme === "dark" || (theme === "system" && system.matches));
    paint();
    system.addEventListener("change", paint);
    return () => system.removeEventListener("change", paint);
  }, [theme]);
  return [theme, setTheme];
}

/** "Ogranicz animacje": until the user chooses, the system setting decides (see ui/motion.ts). */
export function useMotion(): [Motion, (m: Motion) => void] {
  const [motion, setMotion] = useState<Motion>(() => {
    const kept = IS_DEMO ? null : localStorage.getItem("motion");
    return kept === "reduce" || kept === "full" ? kept : "system";
  });
  if (motion === "system") delete document.documentElement.dataset.motion;
  else document.documentElement.dataset.motion = motion;
  useEffect(() => {
    if (!IS_DEMO) localStorage.setItem("motion", motion);
  }, [motion]);
  return [motion, setMotion];
}

/** A day as "2026-11-29" (local time) - to tell an NBP rate of an earlier day. */
export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * Today, checked again when the window comes back (audit of functions, point 10 a): an app left
 * open over midnight of 31.12 moves on to the new year's rules instead of the old ones.
 */
export function useToday(): Date {
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    const check = () => {
      const now = new Date();
      setToday((t) => (isoDay(t) === isoDay(now) ? t : now));
    };
    addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    // Open and in sight over midnight: once a minute is enough.
    const timer = window.setInterval(check, 60_000);
    return () => {
      removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
      window.clearInterval(timer);
    };
  }, []);
  return today;
}

/** A choice kept between starts of the desktop app (the demo keeps nothing). */
export function useKeptChoice<T extends string>(key: string, allowed: readonly T[], fallback: T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => {
    const v = IS_DEMO ? null : localStorage.getItem(key);
    return allowed.includes(v as T) ? (v as T) : fallback;
  });
  useEffect(() => {
    if (!IS_DEMO) localStorage.setItem(key, value);
  }, [key, value]);
  return [value, setValue];
}

/** The phone layout: one screen at a time with the tabs on a bar at the bottom. */
export const NARROW = "(max-width: 900px)";
export function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW).matches);
  useEffect(() => {
    const m = window.matchMedia(NARROW);
    const on = () => setNarrow(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return narrow;
}
