import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePersistentFlag(key: string) {
  const value = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(key) === "1";
      } catch {
        return false;
      }
    },
    () => false,
  );

  const setValue = (next: boolean) => {
    try {
      localStorage.setItem(key, next ? "1" : "0");
    } catch {}
    listeners.forEach((l) => l());
  };

  return [value, setValue] as const;
}
