// The inline guard is already collecting input when the Astro page module arrives.
// Only announce readiness after setup has installed every handler.
export function onPage(selector: string, setup: (root: HTMLElement) => void) {
  document.addEventListener("astro:page-load", () => {
    const root = document.querySelector<HTMLElement>(selector);
    if (!root || root.dataset.enhanced === "ready") return;
    setup(root);
    // Native summaries duplicate the live links and fragment IDs after handoff.
    for (const fallback of root.querySelectorAll("[data-static]")) fallback.remove();
    root.dataset.enhanced = "ready";
  });
}
