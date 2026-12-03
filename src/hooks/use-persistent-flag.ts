import { useCallback, useSyncExternalStore } from "react";

const EVENT = "swimmingly:flag";

function read(key: string): boolean {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

/**
 * A boolean UI preference remembered in this browser (e.g. "keep More options open").
 * Falls back to `false` when storage is unavailable; server render is always `false`.
 */
export function usePersistentFlag(key: string): [boolean, (value: boolean) => void] {
  const value = useSyncExternalStore(
    (onChange) => {
      const handler = (e: Event) => {
        if (!(e instanceof CustomEvent) || e.detail === key) onChange();
      };
      window.addEventListener(EVENT, handler);
      window.addEventListener("storage", handler);
      return () => {
        window.removeEventListener(EVENT, handler);
        window.removeEventListener("storage", handler);
      };
    },
    () => read(key),
    () => false,
  );
  const set = useCallback(
    (next: boolean) => {
      try {
        localStorage.setItem(key, next ? "1" : "0");
      } catch {
        // Storage blocked: the preference just won't stick.
      }
      window.dispatchEvent(new CustomEvent(EVENT, { detail: key }));
    },
    [key],
  );
  return [value, set];
}
