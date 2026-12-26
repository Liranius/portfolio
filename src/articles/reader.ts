type Point = { id: string; fraction: number };

function readPoint(key: string): Point | undefined {
  try {
    const point: unknown = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (
      point &&
      typeof point === "object" &&
      "id" in point &&
      typeof point.id === "string" &&
      "fraction" in point &&
      typeof point.fraction === "number" &&
      point.fraction >= 0 &&
      point.fraction <= 1
    )
      return { id: point.id, fraction: point.fraction };
  } catch {
    // Storage can be unavailable in a private browsing context.
  }
}

function copyButton(button: HTMLButtonElement, value: () => string, en: boolean) {
  const label = button.textContent;
  let timer: number;
  button.hidden = false;
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(value());
      button.textContent = en ? "Copied" : "已复制";
    } catch {
      button.textContent = en ? "Copy manually" : "请手动复制";
    }
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      button.textContent = label;
    }, 2200);
  });
}

function enhanceFigures(article: HTMLElement, en: boolean) {
  const dialog = document.querySelector<HTMLDialogElement>(".zoom")!;
  dialog.querySelector("button")!.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  for (const image of article.querySelectorAll("img")) {
    if (image.closest("a,button")) continue;
    const button = document.createElement("button");
    button.className = "zoomable";
    button.setAttribute("aria-label", (en ? "Enlarge " : "放大 ") + image.alt);
    image.replaceWith(button);
    button.append(image);
    button.addEventListener("click", () => {
      dialog.querySelector("div")!.replaceChildren(image.cloneNode(true));
      button.focus({ preventScroll: true });
      dialog.showModal();
    });
  }
  for (const pre of article.querySelectorAll("pre")) {
    const button = document.createElement("button");
    button.className = "copy";
    button.textContent = en ? "Copy" : "复制";
    copyButton(button, () => pre.innerText, en);
    pre.before(button);
    pre.tabIndex = 0;
  }
}

function setupOutline(signal: AbortSignal) {
  const menu = document.querySelector<HTMLElement>(".outline");
  const toggle = menu?.querySelector("button");
  if (!menu || !toggle) return;
  toggle.hidden = false;
  const close = () => toggle.setAttribute("aria-expanded", "false");
  const narrow = matchMedia("(max-width: 1050px)");
  const place = () => {
    close();
    const anchor = document.querySelector(narrow.matches ? "[data-search]" : ".prose");
    anchor?.before(menu);
  };
  narrow.addEventListener("change", place, { signal });
  place();
  toggle.addEventListener("click", () => {
    toggle.setAttribute("aria-expanded", String(toggle.getAttribute("aria-expanded") !== "true"));
  });
  menu.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("a")) close();
  });
  menu.addEventListener("focusout", (event) => {
    if (event.relatedTarget instanceof Node && !menu.contains(event.relatedTarget)) close();
  });
  document.addEventListener(
    "click",
    (event) => {
      if (event.target instanceof Node && !menu.contains(event.target)) close();
    },
    { signal },
  );
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        close();
        toggle.focus();
      }
    },
    { signal },
  );
}

export function setupReader() {
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const article = document.querySelector<HTMLElement>(".prose")!;
  const en = document.documentElement.lang === "en";
  const { reader, parent, readingStarted } =
    document.querySelector<HTMLElement>("[data-reader]")!.dataset;
  const key = "stack.reading." + reader;
  if (parent && reader) {
    try {
      sessionStorage.setItem("stack.last." + parent, reader);
    } catch {
      /* The series index can still link to its starting point. */
    }
  }
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>(".outline a"));
  const sections = links.map((link) => document.getElementById(link.hash.slice(1))!);
  const progress = document.querySelector("progress")!;
  const header = document.querySelector("header")!;
  const top = () => header.offsetHeight + 16;
  // The untitled opening runs from the initial reading line to the first heading.
  const sectionTop = (index: number) =>
    sections[index]?.getBoundingClientRect().top ?? top() - scrollY;
  const bottom = (index: number) =>
    sections[index + 1]?.getBoundingClientRect().top ?? article.getBoundingClientRect().bottom;
  function position(): Point {
    const line = top();
    let active = sections.length - 1;
    while (active >= 0 && sections[active].getBoundingClientRect().top > line + 1) active--;
    const start = sectionTop(active);
    return {
      id: sections[active]?.id ?? "",
      fraction: Math.min(1, Math.max(0, (line - start) / Math.max(1, bottom(active) - start))),
    };
  }
  function update() {
    progress.value = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const { id } = position();
    for (const link of links) {
      if (link.hash === "#" + id) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }
  function remember() {
    const point = position();
    try {
      sessionStorage.setItem(key, JSON.stringify(point));
    } catch {
      return point.id;
    }
  }
  const language = document.querySelector<HTMLAnchorElement>("[data-switch-lang]")!;
  language.addEventListener("click", () => {
    language.hash = remember() ?? "";
  });
  window.addEventListener("pagehide", remember, { signal });
  document.addEventListener(
    "astro:before-swap",
    () => {
      remember();
      lifetime.abort();
    },
    { once: true },
  );
  progress.hidden = false;
  setupOutline(signal);
  enhanceFigures(article, en);
  copyButton(
    document.querySelector("[data-share]")!,
    () => {
      const url = new URL(location.href);
      url.hash = position().id;
      return url.href;
    },
    en,
  );
  window.addEventListener("scroll", update, { passive: true, signal });
  window.addEventListener("resize", update, { signal });
  update();

  // 显式锚点优先。回放激活会改变段落高度，读者开始操作后交还滚动控制。
  if (readingStarted !== undefined) return;
  const target = location.hash ? { id: location.hash.slice(1), fraction: 0 } : readPoint(key);
  if (!target) return;
  const index = sections.findIndex((h) => h.id === target.id);
  if (index < 0 && (target.id !== "" || target.fraction === 0)) return;
  const observer = new ResizeObserver(() => {
    const y = sectionTop(index);
    window.scrollTo({
      top: scrollY + y - top() + target.fraction * (bottom(index) - y),
      behavior: "instant",
    });
    update();
  });
  observer.observe(article);
  const controller = new AbortController();
  const stop = () => {
    observer.disconnect();
    controller.abort();
  };
  signal.addEventListener("abort", stop, { once: true });
  for (const event of ["wheel", "touchstart", "pointerdown", "keydown", "hashchange", "pagehide"]) {
    window.addEventListener(event, stop, { once: true, passive: true, signal: controller.signal });
  }
}
