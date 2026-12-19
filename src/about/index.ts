import { mountRoad } from "./road";

function wirePickers(root: HTMLElement, motion: MediaQueryList) {
  const graph = root.querySelector<HTMLElement>(".team-graph")!;
  const forward = graph.getAttribute("aria-label")!;
  function flow(reverse: boolean) {
    graph.classList.toggle("reverse", reverse);
    graph.setAttribute("aria-label", reverse ? graph.dataset.reverse! : forward);
    graph.querySelectorAll(".team-paths path").forEach((path, index) => {
      for (const animation of path.getAnimations()) animation.cancel();
      if (motion.matches) return;
      path.animate(
        {
          strokeDasharray: ["1", "1"],
          strokeDashoffset: [reverse ? -1 : 1, 0],
          stroke: ["var(--accent)", "currentColor"],
        },
        { duration: 470, delay: (index === 0) === reverse ? 350 : 0, fill: "backwards" },
      );
    });
  }
  for (const picker of root.querySelectorAll<HTMLElement>("[data-picker]")) {
    const buttons = picker.querySelectorAll("button");
    const outputs = Array.from(
      picker.parentElement!.querySelectorAll<HTMLElement>("[data-alternate]"),
      (el) => ({ el, initial: el.textContent }),
    );
    buttons.forEach((button, i) => {
      button.onclick = () => {
        if (button.getAttribute("aria-pressed") === "true") return;
        const alternate = i === 1;
        buttons.forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
        for (const { el, initial } of outputs)
          el.textContent = alternate ? el.dataset.alternate! : initial;
        if (picker.dataset.picker === "bill")
          root.querySelector(".bill-lines")!.classList.toggle("fixed", alternate);
        if (picker.dataset.picker === "flow") flow(alternate);
      };
    });
  }
}

function wireDialogs(root: HTMLElement, en: boolean, signal: AbortSignal) {
  const orders = root.querySelector<HTMLDialogElement>("#orders")!;
  const container = root.querySelector<HTMLElement>("[data-projects]")!;
  orders.querySelector("button")!.onclick = () => orders.close();
  orders.onclick = (e) => {
    if (e.target !== orders) return;
    const r = orders.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      orders.close();
  };
  // A navigation can still fail. Invalidate the request now, but keep the page usable until swap.
  let selection = 0;
  function cancelPending() {
    selection++;
    container.removeAttribute("aria-busy");
  }
  document.addEventListener("astro:before-preparation", cancelPending, { signal });

  for (const link of root.querySelectorAll<HTMLAnchorElement>("[data-show]")) {
    link.onclick = async (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey)
        return;
      e.preventDefault();
      cancelPending();
      if (link.dataset.show === "orders") {
        link.focus({ preventScroll: true });
        orders.showModal();
        orders.scrollTop = 0;
        return;
      }
      const current = selection;
      const canOpen = () =>
        !signal.aborted && current === selection && !document.querySelector("dialog[open]");
      container.setAttribute("aria-busy", "true");
      try {
        // Direct visits have no hydrated Astro island to initialize React Fast Refresh.
        if (import.meta.env.DEV) await import("@vitejs/plugin-react/preamble");
        const { openProject } = await import("./project");
        if (canOpen()) openProject(container, link, en, signal);
      } catch {
        if (canOpen()) location.assign(link.href);
      } finally {
        if (current === selection) container.removeAttribute("aria-busy");
      }
    };
  }
}

export function setupAbout(root: HTMLElement) {
  const motion = matchMedia("(prefers-reduced-motion:reduce)");
  const en = document.documentElement.lang === "en";
  const lifetime = new AbortController();
  const jump = (target: HTMLElement) => {
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start", behavior: motion.matches ? "instant" : "smooth" });
  };
  const board = root.querySelector<HTMLElement>(".circuit")!;
  board.onclick = (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const layer = (e.target as Element).closest("[data-layer]")?.getAttribute("data-layer");
    if (!layer) return;
    const link = board.querySelector<HTMLAnchorElement>(`a[data-layer="${layer}"]`)!;
    e.preventDefault();
    jump(root.querySelector<HTMLElement>(link.hash)!);
  };
  wirePickers(root, motion);
  wireDialogs(root, en, lifetime.signal);
  const road = mountRoad(root, motion, en);
  root.querySelector<HTMLAnchorElement>(".bio-encore")!.onclick = (e) => {
    e.preventDefault();
    jump(root.querySelector<HTMLElement>(".bio-drive")!);
    road.restart();
  };
  document.addEventListener(
    "astro:before-swap",
    () => {
      lifetime.abort();
      road.dispose();
    },
    { once: true },
  );
}
