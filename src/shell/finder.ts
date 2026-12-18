import { filterIndex, type Result } from "./search";
import type { Locale } from "./routes";

const cache = new Map<Locale, Result[]>();

export function setupFinder(lang: Locale, signal: AbortSignal, openPage: (href: string) => void) {
  const en = lang === "en";
  const launcher = document.querySelector<HTMLButtonElement>("[data-search]")!;
  const dialog = document.querySelector<HTMLDialogElement>(".finder")!;
  const input = dialog.querySelector("input")!;
  const list = dialog.querySelector<HTMLElement>("[role=listbox]")!;
  const status = dialog.querySelector<HTMLElement>("[role=status]")!;
  const retry = dialog.querySelector<HTMLButtonElement>(".retry-search")!;
  const kbd = launcher.querySelector("kbd")!;
  if (/Mac|iPhone|iPad/.test(navigator.platform)) kbd.textContent = "⌘ K";
  let active = -1;
  let pending = false;
  let results: Result[] = [];
  let origin: HTMLElement | null = null;
  function select(index: number) {
    list.children[active]?.setAttribute("aria-selected", "false");
    if (!results.length) {
      active = -1;
      input.removeAttribute("aria-activedescendant");
      return;
    }
    active = (index + results.length) % results.length;
    const option = list.children[active];
    option.setAttribute("aria-selected", "true");
    input.setAttribute("aria-activedescendant", option.id);
    option.scrollIntoView({ block: "nearest" });
  }
  function update() {
    results = filterIndex(cache.get(lang) ?? [], input.value);
    list.replaceChildren(
      ...results.map((result, i) => {
        const item = document.createElement("div");
        item.setAttribute("role", "option");
        item.setAttribute("aria-selected", "false");
        item.id = "match-" + i;
        const category = document.createElement("small");
        category.textContent = result.category;
        const label = document.createElement("span");
        label.textContent = result.title;
        item.append(category, label);
        item.addEventListener("pointermove", (event) => {
          if (event.pointerType === "mouse" && i !== active) select(i);
        });
        item.addEventListener("click", () => activate(i));
        return item;
      }),
    );
    list.hidden = !results.length;
    input.setAttribute("aria-expanded", String(!list.hidden));
    status.textContent = results.length
      ? en
        ? `${results.length} results`
        : `${results.length} 项结果`
      : en
        ? "No results. Try a shorter keyword."
        : "没有匹配的内容，试试更短的关键词。";
    select(0);
  }
  function activate(index: number) {
    const target = results[index];
    if (!target) return;
    origin = null;
    dialog.close();
    openPage(target.href);
  }
  function open(trigger?: HTMLElement) {
    if (dialog.open) return;
    origin =
      trigger ??
      (document.activeElement instanceof HTMLElement && document.activeElement !== document.body
        ? document.activeElement
        : launcher);
    input.value = "";
    dialog.showModal();
    input.focus();
    if (cache.has(lang)) {
      update();
      return;
    }
    void loadIndex();
  }
  retry.onclick = () => {
    input.focus();
    void loadIndex();
  };
  async function loadIndex() {
    if (pending) return;
    retry.hidden = true;
    list.setAttribute("aria-busy", "true");
    pending = true;
    status.textContent = en ? "Loading…" : "正在加载…";
    try {
      const response = await fetch(`/${lang}/search.json`, { signal });
      if (!response.ok) throw Error("Cannot load search index");
      const entries: unknown = await response.json();
      if (
        !Array.isArray(entries) ||
        !entries.every(
          (entry: Result) =>
            entry &&
            typeof entry.title === "string" &&
            typeof entry.keywords === "string" &&
            typeof entry.category === "string" &&
            typeof entry.href === "string" &&
            entry.href.startsWith("/" + lang + "/"),
        )
      )
        throw Error("Invalid search index");
      if (signal.aborted) return;
      cache.set(lang, entries);
      update();
    } catch {
      if (signal.aborted) return;
      retry.hidden = false;
      status.textContent = en
        ? "Search unavailable. Check your connection and try again."
        : "暂时无法加载搜索结果，请检查网络后重试。";
    } finally {
      list.removeAttribute("aria-busy");
      pending = false;
    }
  }
  input.addEventListener("input", () => {
    if (cache.has(lang)) update();
  });
  input.addEventListener("keydown", (event) => {
    if (event.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      dialog.close();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      select(active + (event.key === "ArrowDown" ? 1 : -1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      activate(active);
    }
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.querySelector("button")!.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    if (origin?.isConnected) origin.focus({ preventScroll: true });
  });
  document.addEventListener(
    "keydown",
    (event) => {
      if (
        event.isComposing ||
        event.altKey ||
        !(event.ctrlKey || event.metaKey) ||
        event.key.toLowerCase() !== "k"
      )
        return;
      if (document.querySelector("dialog[open]") && !dialog.open) return;
      event.preventDefault();
      open();
    },
    { signal },
  );
  signal.addEventListener(
    "abort",
    () => {
      if (dialog.open) dialog.close();
    },
    { once: true },
  );
  launcher.hidden = false;
  launcher.addEventListener("click", () => open(launcher));
}
