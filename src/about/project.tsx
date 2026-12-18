import { createRoot } from "react-dom/client";
import { Detail } from "../work/Detail";
import type { Work } from "../work/types";

// Load the existing work viewer only after a project has been selected.
export function openProject(
  container: HTMLElement,
  link: HTMLAnchorElement,
  en: boolean,
  signal: AbortSignal,
) {
  const items: Work[] = JSON.parse(container.dataset.projects!);
  const item = items.find((work) => work.id === link.dataset.show);
  if (!item) {
    location.assign(link.href);
    return;
  }
  const root = createRoot(container);
  function unmount() {
    root.unmount();
  }
  signal.addEventListener("abort", unmount, { once: true });
  function close() {
    if (signal.aborted) return;
    signal.removeEventListener("abort", unmount);
    unmount();
    link.focus({ preventScroll: true });
  }
  root.render(<Detail item={item} en={en} initial={0} onClose={close} />);
}
