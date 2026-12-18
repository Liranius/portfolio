import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Locale } from "./shell/routes";
import { Detail, type Selection } from "./work/Detail";
import { Featured } from "./work/Featured";
import { Gallery } from "./work/Gallery";
import { Icon } from "./work/Icon";
import { animateLayout, capture } from "./work/layout";
import { useWide, useHover, useReducedMotion } from "./work/media";
import type { Layout, OpenWork, Work } from "./work/types";

const filters = ["all", "games", "tools"] as const;
const initial: Layout = { category: "all", list: false };
const key = "stack.work";
const subscribe = () => () => {};
function restore(target?: Work): Layout {
  try {
    const [category, view] = sessionStorage.getItem(key)?.split(":") ?? [];
    const filter = filters.find((f) => f === category) ?? "all";
    return { category: target && filter !== target.kind ? "all" : filter, list: view === "list" };
  } catch {
    return initial;
  }
}

function trim() {
  const footer = document.querySelector<HTMLElement>(".site-end")!;
  if (!footer.style.marginBottom) return;
  const gap = innerHeight - footer.getBoundingClientRect().bottom;
  footer.style.marginBottom = gap > 0 && scrollY > 0 ? Math.ceil(gap) + "px" : "";
}

interface Props {
  lang: Locale;
  items: Work[];
}
export function App({ lang, items }: Props) {
  const en = lang === "en";
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [detail, select] = useState<Selection | null>(null);
  const open: OpenWork = (trigger, item, initial = 0) => {
    // A pointer click does not always focus its button. Give the native dialog a return target.
    trigger.focus({ preventScroll: true });
    select({ item, initial });
  };
  return (
    <div className="wrap work-home">
      <h1 className="sr">{en ? "Work" : "作品集"}</h1>
      <Featured items={items} en={en} open={open} ready={ready} />
      <Collection key={String(ready)} ready={ready} items={items} lang={lang} open={open} />
      {detail && <Detail {...detail} en={en} onClose={() => select(null)} />}
    </div>
  );
}
function Collection({ ready, items, lang, open }: Props & { ready: boolean; open: OpenWork }) {
  const en = lang === "en";
  const [target, setTarget] = useState(() =>
    ready ? items.find((item) => item.id === location.hash.slice(1)) : undefined,
  );
  const [layout, setLayout] = useState(() => (ready ? restore(target) : initial));
  const collection = useRef<HTMLDivElement>(null);
  const snapshot = useRef<ReturnType<typeof capture> | null>(null);
  const reduced = useReducedMotion();
  const wide = useWide(),
    hover = useHover();
  const { category, list } = layout;
  const shared = list && wide && hover;
  const shown = items.filter((item) => category === "all" || category === item.kind);
  const labels = en ? ["All", "Games", "Tools"] : ["全部", "游戏", "工具"];
  // Same-page search can point to a project hidden by the current filter.
  useEffect(() => {
    function onHash() {
      const match = items.find((item) => item.id === location.hash.slice(1));
      setTarget(match);
      if (match)
        setLayout((old) =>
          old.category === "all" || old.category === match.kind ? old : { ...old, category: "all" },
        );
    }
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [items]);
  useLayoutEffect(() => {
    if (!target) return;
    const anchor = document.getElementById(target.id);
    anchor?.scrollIntoView({ block: "nearest" });
    if (!document.activeElement?.closest("[data-switch-lang]"))
      anchor?.focus({ preventScroll: true });
  }, [target]);
  useLayoutEffect(() => {
    if (!ready) return;
    try {
      sessionStorage.setItem(key, category + ":" + (list ? "list" : "grid"));
    } catch {
      /* In-memory state still works. */
    }
    trim();
    const before = snapshot.current;
    snapshot.current = null;
    if (before && !reduced) return animateLayout(collection.current!, before);
  }, [ready, layout, list, category, reduced]);

  // Keep the toolbar in place when filtering removes most of a long gallery.
  // Release the temporary scroll range as soon as the footer fits again.
  useEffect(() => {
    const footer = document.querySelector<HTMLElement>(".site-end")!;
    window.addEventListener("scrollend", trim);
    window.addEventListener("resize", trim);
    return () => {
      window.removeEventListener("scrollend", trim);
      window.removeEventListener("resize", trim);
      footer.style.marginBottom = "";
    };
  }, []);

  function change(next: Layout) {
    if (next.category === category && next.list === list) return;
    if (!reduced) snapshot.current = capture(collection.current!);
    const footer = document.querySelector<HTMLElement>(".site-end")!;
    if (scrollY > 0) footer.style.marginBottom = innerHeight + "px";
    if (target && next.category !== "all" && next.category !== target.kind) {
      // A stale fragment would swallow the next search for the same project.
      history.replaceState(history.state, "", location.pathname + location.search);
      setTarget(undefined);
    }
    setLayout(next);
  }
  return (
    <section id="collection" aria-labelledby="collection-title">
      <div className="toolbar">
        <h2 id="collection-title" className="sr">
          {en ? "Projects" : "作品集"}
        </h2>
        <div
          className="filters"
          role="group"
          aria-label={en ? "Category" : "内容分类"}
          inert={!ready}
        >
          {filters.map((f, i) => (
            <button
              key={f}
              data-kind={f}
              aria-pressed={f === category}
              onClick={() => change({ category: f, list })}
            >
              {labels[i]}
            </button>
          ))}
        </div>
        <div
          className="views"
          role="group"
          aria-label={en ? "View mode" : "浏览方式"}
          inert={!ready}
        >
          <button
            aria-label={en ? "Gallery view" : "画廊视图"}
            data-view="grid"
            aria-pressed={!list}
            onClick={() => change({ list: false, category })}
          >
            <Icon name="tiles" />
          </button>
          <button
            aria-label={en ? "List view" : "列表视图"}
            data-view="list"
            aria-pressed={list}
            onClick={() => change({ list: true, category })}
          >
            <Icon name="rows" />
          </button>
        </div>
      </div>
      <div className="collection-body" ref={collection}>
        <Gallery
          key={category + (list ? "list" : "grid") + shared + reduced}
          items={shown}
          list={list}
          hover={hover}
          ready={ready}
          shared={shared}
          lang={lang}
          open={open}
        />
      </div>
      <div className="sr" role="status">
        {en ? shown.length + " items shown" : "当前显示 " + shown.length + " 项"}
      </div>
    </section>
  );
}
