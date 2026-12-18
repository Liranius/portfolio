import type { Readings } from "./common";
import { icon } from "../articles/symbols";
import directory from "../shell/tools.json";
import type { Locale } from "../shell/routes";
import { renderLab } from "./labs";

const delta = (event: KeyboardEvent) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return 0;
  return event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
};
function select(buttons: HTMLElement[], active: number) {
  buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(i === active)));
}
function setupCase(root: HTMLElement, en: boolean, signal: AbortSignal, reduced: MediaQueryList) {
  const hero = root.querySelector<HTMLElement>("#hero")!;
  const notes = root.querySelector<HTMLElement>("#practice-notes")!;
  const pickers = Array.from(notes.querySelectorAll<HTMLElement>(".case-picker"));
  const phases = Array.from(hero.querySelectorAll<HTMLButtonElement>(".phase"));
  const motion = hero.querySelector<HTMLButtonElement>("#motion")!;
  const next = hero.querySelector<HTMLButtonElement>("#advance")!;
  let step = 0,
    option = 0;
  for (const b of root.querySelectorAll<HTMLButtonElement>("#hero button,#practice-notes button"))
    b.disabled = false;
  function choose(n: number, focus = false) {
    const buttons = Array.from(pickers[step].querySelectorAll("button"));
    option = (n + buttons.length) % buttons.length;
    select(buttons, option);
    const selected = buttons[option];
    notes.querySelector("#case-answer strong")!.textContent = selected.dataset.title!;
    notes.querySelector("#case-answer p")!.textContent = selected.dataset.detail!;
    if (focus) selected.focus({ preventScroll: true });
  }
  function advance(n: number) {
    const dest = (n + pickers.length) % pickers.length;
    if (step === dest) return;
    const old = pickers[step];
    old.hidden = true;
    old.querySelector("h2")!.removeAttribute("id");
    old.querySelector("[role=group]")!.removeAttribute("id");
    step = dest;
    const current = pickers[dest];
    current.hidden = false;
    current.querySelector("h2")!.id = "case-question";
    current.querySelector("[role=group]")!.id = "case-options";
    hero.querySelector("#step-copy b")!.textContent =
      String(1 + step).padStart(2, "0") + " / " + current.dataset.name;
    hero
      .querySelectorAll("#step-copy p")
      .forEach((p, i) => p.setAttribute("aria-hidden", String(i !== step)));
    select(phases, step % phases.length);
    next.querySelector("span")!.textContent = current.dataset.action!;
    notes.querySelector("#case-note")!.textContent = current.dataset.note!;
    choose(0);
  }
  function play(active: boolean) {
    hero.querySelector(".cycle")!.classList.toggle("still", !active);
    motion.innerHTML = icon(active ? "pause" : "play");
    motion.setAttribute(
      "aria-label",
      active ? (en ? "Pause animation" : "暂停循环动画") : en ? "Play animation" : "播放循环动画",
    );
  }
  play(!reduced.matches);
  reduced.addEventListener("change", () => play(!reduced.matches), { signal });
  motion.onclick = () => play(!!hero.querySelector(".still"));
  next.onclick = () => advance(step + 1);
  phases.forEach((button, i) => {
    button.onclick = () => advance(i === 0 && step === 2 ? 3 : i);
  });
  for (const picker of pickers)
    picker.querySelectorAll("button").forEach((button, i) => {
      button.onclick = () => choose(i);
    });
  notes.onkeydown = (e) => {
    if (delta(e)) {
      e.preventDefault();
      choose(option + delta(e), true);
    }
  };
  hero.onkeydown = (e) => {
    if (!delta(e) || motion.contains(e.target as Node)) return;
    e.preventDefault();
    advance(step + delta(e));
    if ((e.target as Element).closest(".phase")) phases[step % 3].focus({ preventScroll: true });
  };
}
export function setupPractice(root: HTMLElement) {
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const lang: Locale = document.documentElement.lang === "en" ? "en" : "zh";
  const en = lang === "en";
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  setupCase(root, en, signal, reduced);
  const groups = Array.from(root.querySelectorAll<HTMLElement>("[data-group]"));
  const journalTitle = root.querySelector<HTMLElement>(".essays > h3");
  const hasSeries = !!root.querySelector(".features");
  const kitTitle = root.querySelector<HTMLElement>("#tools > h3")!;
  const categories = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-kind]"));
  const views = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-view]"));
  const gallery = root.querySelector<HTMLElement>("#gallery")!;
  const trial = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-trial]"));
  trial.forEach((b, i) => {
    b.onclick = () => {
      select(trial, i);
      gallery.querySelectorAll<HTMLElement>(".trial-rows").forEach((r, k) => {
        r.hidden = k !== i;
      });
    };
  });
  let category = 0,
    view = 0;
  const storage = "stack.practice";
  try {
    const [filter, mode] = sessionStorage.getItem(storage)?.split(":") ?? [];
    category = Math.max(
      0,
      categories.findIndex((b) => b.dataset.kind === filter),
    );
    view = Number(mode === "list");
  } catch {
    /* The page remains usable without storage. */
  }
  const visible = () =>
    Array.from(gallery.querySelectorAll<HTMLElement>(".shelf:not([hidden]) [data-id]"));
  const animations = new Set<Animation>();
  function paint(animate = false) {
    const previous = new Map<HTMLElement, DOMRect>();
    if (animate && !reduced.matches)
      for (const row of visible()) previous.set(row, row.getBoundingClientRect());
    for (const a of animations) a.cancel();
    animations.clear();
    select(categories, category);
    select(views, view);
    gallery.classList.toggle("compact", view === 1);
    const kind = categories[category].dataset.kind!;
    for (const group of groups) group.hidden = category > 0 && group.dataset.group !== kind;
    if (journalTitle && !hasSeries)
      journalTitle.className = kind === "journal" ? "sr" : "shelf-title";
    kitTitle.className = kind === "kit" ? "sr" : "shelf-title";
    try {
      sessionStorage.setItem(storage, kind + ":" + views[view].dataset.view);
    } catch {
      /* Optional preference */
    }
    const rows = visible();
    if (animate)
      root.querySelector("[role=status]")!.textContent = en
        ? rows.length + " items shown"
        : "当前显示 " + rows.length + " 项";
    if (!previous.size) return;
    const rects = rows.map((r) => r.getBoundingClientRect());
    rows.forEach((r, i) => {
      const prev = previous.get(r),
        next = rects[i];
      const dy = prev ? prev.top - next.top : 14;
      const close = prev && Math.abs(dy) <= innerHeight / 2;
      const a = r.animate(
        [
          {
            opacity: close ? 0.55 : 0,
            transform: close ? `translate(${prev.left - next.left}px,${dy}px)` : "translateY(14px)",
          },
          { opacity: 1, transform: "none" },
        ],
        { duration: 340, easing: "cubic-bezier(.22,.78,.18,1)" },
      );
      animations.add(a);
      a.onfinish = () => {
        animations.delete(a);
      };
    });
  }
  categories.forEach((b, i) => {
    b.onclick = () => {
      if (category === i) return;
      category = i;
      paint(true);
      const target = document.getElementById(location.hash.slice(1));
      if (target?.closest("[hidden]"))
        history.replaceState(history.state, "", location.pathname + location.search);
    };
  });
  views.forEach((b, i) => {
    b.onclick = () => {
      if (i !== view) {
        view = i;
        paint(true);
      }
    };
  });
  paint();
  const pane = root.querySelector<HTMLDialogElement>("#detail")!;
  const body = pane.querySelector<HTMLElement>("#detail-body")!;
  const close = pane.querySelector<HTMLButtonElement>(".close")!;
  const readings: Readings = JSON.parse(pane.dataset.readings!);
  let opener: HTMLElement | undefined;
  let stop: (() => void) | undefined;
  function open(id: string) {
    const item = directory.find((t) => t.id === id);
    const trigger = root.querySelector<HTMLElement>('[data-drawer="' + (item?.id ?? "") + '"]');
    if (!trigger || !item) return;
    if (trigger.closest("[hidden]")) {
      category = 0;
      paint();
    }
    opener = trigger;
    stop?.();
    pane.querySelector("[data-title]")!.textContent = item.name[lang];
    pane.querySelector(".tool-badge")!.textContent = item.tag[lang];
    if (!pane.open) pane.showModal();
    pane.scrollTop = 0;
    stop = renderLab(body, item, lang, readings);
    close.focus({ preventScroll: true });
  }
  function route() {
    const hash = location.hash.slice(1);
    if (hash.startsWith("tool/")) {
      open(hash.slice(5));
      return;
    }
    if (pane.open) pane.close();
    const anchor = document.getElementById(hash);
    if (!anchor || !root.contains(anchor)) return;
    if (anchor.closest("[hidden]")) {
      category = 0;
      paint();
    }
    anchor.scrollIntoView({ block: "nearest" });
    if (!document.activeElement?.closest("[data-switch-lang]"))
      anchor.focus({ preventScroll: true });
  }
  for (const link of gallery.querySelectorAll<HTMLAnchorElement>("[data-drawer]")) {
    link.onclick = (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      history.replaceState(history.state, "", link.hash);
      open(link.dataset.drawer!);
    };
  }
  close.onclick = () => pane.close();
  pane.onclick = (e) => {
    if (e.target !== pane) return;
    const rect = pane.getBoundingClientRect();
    if (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    )
      pane.close();
  };
  pane.onclose = () => {
    stop?.();
    body.replaceChildren();
    if (location.hash.startsWith("#tool/"))
      history.replaceState(history.state, "", location.pathname + location.search);
    opener?.focus();
  };
  route();
  window.addEventListener("hashchange", route, { signal });
  document.addEventListener(
    "astro:before-swap",
    () => {
      lifetime.abort();
      stop?.();
      pane.onclose = null;
      for (const a of animations) a.cancel();
    },
    { once: true },
  );
}
