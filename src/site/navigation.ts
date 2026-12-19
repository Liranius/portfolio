import { navigate } from "astro:transitions/client";
import { browserLanguage, localizedPath, type Locale } from "../shell/routes";
import { setupFinder } from "../shell/finder";
import { setupRecovery, guardNavigation } from "./recovery";

const scheme = matchMedia("(prefers-color-scheme: dark)");
let lifetime: AbortController | undefined;
let focusPage = false;
let focusLanguage = false;

function save(key: string, value?: string) {
  try {
    if (value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // The selected URL and document theme still survive client navigation.
  }
}

function focusDestination() {
  const hash = location.hash.slice(1);
  const target = document.getElementById(hash) || document.getElementById("main");
  if (!target) return;
  if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
  target.focus({ preventScroll: true });
}

function openPage(href: string) {
  const target = new URL(href, location.href);
  if (target.pathname === location.pathname && target.hash) {
    location.hash = target.hash;
    document.getElementById(target.hash.slice(1))?.scrollIntoView();
    focusDestination();
  } else void navigate(href);
}

function preparePage(lang: Locale, signal: AbortSignal) {
  const root = document.documentElement;
  const language = document.querySelector<HTMLAnchorElement>("[data-switch-lang]")!;
  const theme = document.querySelector<HTMLButtonElement>("[data-theme-control]")!;
  const defaults = document.querySelector<HTMLButtonElement>("[data-defaults]")!;
  const dark = () => (root.dataset.theme ? root.dataset.theme === "dark" : scheme.matches);
  const reflect = () => theme.setAttribute("aria-pressed", String(dark()));
  reflect();
  theme.hidden = false;
  defaults.hidden = false;
  scheme.addEventListener("change", reflect, { signal });
  theme.addEventListener("click", () => {
    root.dataset.theme = dark() ? "light" : "dark";
    save("stack.theme", root.dataset.theme);
    reflect();
  });
  language.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    save("stack.lang", language.dataset.switchLang);
    if (!document.querySelector("[data-reader]")) language.hash = location.hash;
  });
  defaults.addEventListener("click", () => {
    save("stack.lang");
    save("stack.theme");
    delete root.dataset.theme;
    reflect();
    const auto = browserLanguage(navigator.language);
    if (auto !== lang) {
      void navigate(
        localizedPath(location.pathname, auto) +
          (document.querySelector("[data-reader]") ? "" : location.hash),
      );
    } else {
      document.querySelector("[data-notice]")!.textContent =
        lang === "en" ? "Defaults restored" : "已恢复默认偏好";
    }
  });
  setupFinder(lang, signal, openPage);
  setupRecovery(lang, signal);
  if (focusLanguage) language.focus({ preventScroll: true });
  else if (focusPage) focusDestination();
  focusLanguage = false;
  focusPage = false;
}

document.addEventListener("astro:before-preparation", guardNavigation);

// Remove the top layer before the browser snapshots the outgoing page.
document.addEventListener("astro:before-preparation", (event) => {
  event.sourceElement?.closest<HTMLDialogElement>("dialog[open]")?.close();
});

// Opening a dialog locks scrolling. End the outgoing snapshot first so WebKit
// doesn't have to change the viewport's scroll state mid-transition.
document.addEventListener(
  "beforetoggle",
  (event) => {
    if (!(event.target instanceof HTMLDialogElement) || event.target.open) return;
    const transition = document.activeViewTransition;
    if (!transition) return;
    // Skipping before the snapshot is ready rejects this promise.
    transition.ready.catch(() => {});
    transition.skipTransition();
  },
  true,
);

// Astro can finish a previous navigation after the next page is already visible.
// Each guarded page owns one module directly under main. Observe its actual
// outcome, including errors, before accepting a page-load as the handoff.
const entrySelector = 'main > script[type="module"][src]';
const settled = new Set<string>();
const initial = document.querySelector<HTMLScriptElement>(entrySelector);
if (initial) settled.add(initial.src);

function trackEntry(next: Document) {
  const root = next.querySelector("script[data-page-guard]")?.parentElement;
  if (!root) return;
  // Astro restores scroll before the incoming inline scripts run.
  root.dataset.enhanced = "pending";
  const entry = next.querySelector<HTMLScriptElement>(entrySelector);
  if (!entry || settled.has(entry.src)) return;
  const main = entry.parentElement!;
  const url = entry.src;
  // The router replaces script nodes to run them, but retains their parent.
  const done = (event: Event) => {
    if (!(event.target instanceof HTMLScriptElement) || event.target.src !== url) return;
    settled.add(url);
    main.removeEventListener("load", done, true);
    main.removeEventListener("error", done, true);
  };
  main.addEventListener("load", done, true);
  main.addEventListener("error", done, true);
}

// The module is evaluated once. Each document gets its own event lifetime.
document.addEventListener("astro:before-swap", (event) => {
  // iOS WebKit needs the outgoing scroll position for its edge-swipe snapshot.
  // Astro saves it in manual mode during preparation, then resets the NEW
  // entry to manual after pushState. Leave traversals and anchors to the router.
  if (
    event.navigationType === "push" &&
    scrollY > 0 &&
    CSS.supports("-webkit-touch-callout", "none")
  )
    history.scrollRestoration = "auto";

  trackEntry(event.newDocument);

  const theme = document.documentElement.dataset.theme;
  if (theme) event.newDocument.documentElement.dataset.theme = theme;
  else delete event.newDocument.documentElement.dataset.theme;
  focusPage = event.navigationType !== "traverse";
  focusLanguage = focusPage && event.sourceElement?.hasAttribute("data-switch-lang") === true;
  lifetime?.abort();
});

document.addEventListener("astro:page-load", () => {
  const guarded = document.querySelector("script[data-page-guard]")?.parentElement;
  const entry = document.querySelector<HTMLScriptElement>(entrySelector);
  if (guarded && entry && !settled.has(entry.src)) {
    guarded.dataset.waitingForEntry = "";
    return;
  }
  if (guarded) delete guarded.dataset.waitingForEntry;
  if (lifetime && !lifetime.signal.aborted) return;
  lifetime = new AbortController();
  preparePage(document.documentElement.lang === "en" ? "en" : "zh", lifetime.signal);
});
