import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
// Hydration first renders the static evidence and the server's default layout.
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
