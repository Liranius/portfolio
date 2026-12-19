import { navigate } from "astro:transitions/client";
import type { Locale } from "../shell/routes";

function notice(message: string, action: string, resume: () => void) {
  const panel = document.querySelector<HTMLElement>(".recovery")!;
  const button = panel.querySelector<HTMLButtonElement>("[data-resume]")!;
  panel.hidden = false;
  panel.querySelector("p")!.textContent = message;
  button.textContent = action;
  const origin = document.activeElement;
  function close() {
    panel.hidden = true;
    if (
      origin instanceof HTMLElement &&
      origin.isConnected &&
      origin !== document.body &&
      !panel.contains(origin)
    )
      origin.focus({ preventScroll: true });
    else document.getElementById("main")?.focus({ preventScroll: true });
  }
  button.onclick = () => {
    close();
    resume();
  };
  panel.querySelector<HTMLButtonElement>("[data-dismiss]")!.onclick = close;
}

export function guardNavigation(event: DocumentEventMap["astro:before-preparation"]) {
  if (
    event.formData ||
    !/^\/(?:zh|en)\//.test(event.to.pathname) ||
    event.from.origin !== event.to.origin
  )
    return;
  const load = event.loader;
  event.loader = async () => {
    await load();
    // The native loader delegates failed fetches to a full page load. Keep the
    // current document usable until a retry or another navigation supersedes it.
    if (
      event.signal.aborted ||
      !event.defaultPrevented ||
      (event.newDocument !== document && event.newDocument.querySelector("[data-not-found]"))
    )
      return;
    const en = document.documentElement.lang === "en";
    notice(
      en ? "Could not open that page. Check your connection." : "页面加载失败，请检查网络后重试。",
      en ? "Retry" : "重试",
      () => {
        if (event.navigationType === "traverse") location.reload();
        else
          void navigate(event.to.href, {
            history: event.navigationType === "replace" ? "replace" : "push",
          });
      },
    );
    await new Promise<void>((resolve) =>
      event.signal.addEventListener("abort", () => resolve(), { once: true }),
    );
  };
}

function hasDestination(hash: string) {
  if (!hash || hash === "top" || document.getElementById(hash)) return true;
  const [key, slot, extra] = hash.split("/");
  if (extra !== undefined) return false;
  if (key === "tool")
    return [...document.querySelectorAll<HTMLElement>("[data-drawer]")].some(
      (b) => b.dataset.drawer === slot,
    );
  if (
    !slot &&
    [...document.querySelectorAll<HTMLElement>("[data-module]")].some(
      (b) => b.dataset.module === key,
    )
  )
    return true;
  return (
    [...document.querySelectorAll<HTMLElement>("[data-stack]")].some(
      (b) => b.dataset.stack === key,
    ) &&
    (slot === undefined ||
      [...document.querySelectorAll<HTMLElement>("[data-source-file]")].some(
        (b) => b.dataset.sourceFile === slot,
      ))
  );
}

export function setupRecovery(lang: Locale, signal: AbortSignal) {
  const en = lang === "en";
  const check = () => {
    let hash = location.hash.slice(1);
    try {
      hash = decodeURIComponent(hash);
    } catch {
      /* A malformed link is handled like a missing section. */
    }
    if (hasDestination(hash)) return;
    notice(
      en ? "This section is no longer on the page." : "找不到链接指向的段落或项目。",
      en ? "Go to page start" : "回到页首",
      () => {
        history.replaceState(history.state, "", location.pathname + location.search);
        document.getElementById("main")?.focus({ preventScroll: true });
        window.scrollTo(0, 0);
      },
    );
  };
  const delayedCheck = () =>
    requestAnimationFrame(() => {
      if (!signal.aborted) check();
    });
  window.addEventListener("hashchange", delayedCheck, { signal });
  delayedCheck();
  const unavailable = () =>
    notice(
      en
        ? "Interactive controls are unavailable. The static version is still here."
        : "互动组件未能加载，仍可阅读静态内容。",
      en ? "Reload" : "重新加载",
      () => location.reload(),
    );
  if (document.querySelector("[data-hydration-failed]")) unavailable();
  document.addEventListener("astro:hydration-error", unavailable, { signal });
  document.addEventListener("page:unavailable", unavailable, { signal });
}
