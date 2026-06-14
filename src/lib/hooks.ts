"use client";

import * as React from "react";

/**
 * Subscribes a component to localStorage-backed store changes.
 * Returns a value produced by `selector`, recomputed whenever the
 * "vistoria:update" event fires (or another tab writes via "storage").
 */
export function useStore<T>(selector: () => T): T {
  const [value, setValue] = React.useState<T>(selector);
  const selectorRef = React.useRef(selector);
  selectorRef.current = selector;

  React.useEffect(() => {
    const update = () => setValue(() => selectorRef.current());
    update(); // sync on mount (client) to avoid SSR/seed mismatch
    window.addEventListener("vistoria:update", update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener("vistoria:update", update);
      window.removeEventListener("storage", update);
    };
  }, []);

  return value;
}

/** True only after the component has mounted on the client. */
export function useMounted(): boolean {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  return mounted;
}
