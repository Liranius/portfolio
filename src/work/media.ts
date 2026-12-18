import { useSyncExternalStore } from "react";

function mediaQuery(query: string) {
  const listen = (update: () => void) => {
    const media = matchMedia(query);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  };
  return () =>
    useSyncExternalStore(
      listen,
      () => matchMedia(query).matches,
      () => false,
    );
}
export const useReducedMotion = mediaQuery("(prefers-reduced-motion: reduce)");
export const useHover = mediaQuery("(min-width:681px) and (hover:hover) and (pointer:fine)");
export const useWide = mediaQuery("(min-width:980px) and (min-height:560px)");
