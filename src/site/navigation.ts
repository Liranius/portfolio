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

  const theme = document.documentElement.dataset.theme;
  if (theme) event.newDocument.documentElement.dataset.theme = theme;
  else delete event.newDocument.documentElement.dataset.theme;
  focusPage = event.navigationType !== "traverse";
  focusLanguage = focusPage && event.sourceElement?.hasAttribute("data-switch-lang") === true;
  lifetime?.abort();
});

document.addEventListener("astro:page-load", () => {
  lifetime?.abort();
  lifetime = new AbortController();
  preparePage(document.documentElement.lang === "en" ? "en" : "zh", lifetime.signal);
});
