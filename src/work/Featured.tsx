import { useRef, useState, type CSSProperties } from "react";
import { Icon } from "./Icon";
import { useReducedMotion } from "./media";
import { pad, type Work, type OpenWork } from "./types";

type Props = { items: Work[]; en: boolean; ready: boolean; open: OpenWork };
const places = ["front", "right", "back", "left"];
export function Featured({ items, en, ready, open }: Props) {
  const featured = items.filter((item) => item.feature);
  const count = featured.length;
  const [rotation, rotate] = useState({ turn: 0, duration: "540ms" });
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const reduced = useReducedMotion();
  const current = ((rotation.turn % count) + count) % count;
  const item = featured[current];
  const label = en ? "Featured work" : "精选作品";

  // Only wrap the index. Keeping the angle continuous avoids reversing at the seam.
  function choose(index: number) {
    const forward = (index - current + count) % count;
    const delta = forward > count / 2 ? forward - count : forward;
    rotate({ turn: rotation.turn + delta, duration: Math.abs(delta) === 2 ? "860ms" : "540ms" });
  }
  return (
    <section
      id="hero"
      className="work"
      aria-labelledby="hero-title"
      onKeyDown={(event) => {
        if (
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          !["ArrowRight", "ArrowLeft"].includes(event.key)
        )
          return;
        event.preventDefault();
        const next = (current + (event.key === "ArrowRight" ? 1 : -1) + count) % count;
        choose(next);
        if ((event.target as HTMLElement).closest(".pips"))
          event.currentTarget
            .querySelectorAll<HTMLButtonElement>(".pips button")
            [next]?.focus({ preventScroll: true });
      }}
    >
      <div id="intro">
        <div className="eyebrow">
          <span className="signal" />
          {label}
          <span className="serial">
            {pad(current + 1)} / {pad(count)}
          </span>
        </div>
        <div id="feature-copy" aria-live="polite" aria-atomic="true">
          <h2
            className="feature-title"
            id="hero-title"
            aria-label={label + " · " + item.name}
            data-long={item.name.length > 10 ? "" : undefined}
          >
            {item.name}
          </h2>
          {featured.map((p) => (
            <p key={p.id} aria-hidden={p !== item}>
              {p.feature?.copy}
            </p>
          ))}
        </div>
        {ready ? (
          <button
            id="feature-open"
            className="primary"
            aria-haspopup="dialog"
            onClick={(e) => open(e.currentTarget, item)}
          >
            {item.action}
            <Icon name="arrow" />
          </button>
        ) : (
          <a className="primary" href={"#" + item.id}>
            {item.action}
            <Icon name="arrow" />
          </a>
        )}
      </div>
      <div
        id="visual"
        onPointerDown={(e) => {
          swiped.current = false;
          start.current = e.isPrimary ? { x: e.clientX, y: e.clientY } : null;
        }}
        onPointerCancel={() => {
          start.current = null;
        }}
        onPointerUp={(e) => {
          if (!start.current) return;
          const dx = e.clientX - start.current.x,
            dy = e.clientY - start.current.y;
          start.current = null;
          if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
            swiped.current = true;
            choose(current + (dx < 0 ? 1 : -1));
          }
        }}
        onPointerMove={(e) => {
          if (reduced || e.pointerType !== "mouse") return;
          const rect = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty(
            "--mx",
            ((e.clientX - rect.left) / rect.width - 0.5).toFixed(2),
          );
          e.currentTarget.style.setProperty(
            "--my",
            ((e.clientY - rect.top) / rect.height - 0.5).toFixed(2),
          );
        }}
        onPointerLeave={(e) => {
          e.currentTarget.style.removeProperty("--mx");
          e.currentTarget.style.removeProperty("--my");
          start.current = null;
        }}
      >
        <div
          className="montage"
          style={{ "--turn": rotation.turn, "--duration": rotation.duration } as CSSProperties}
        >
          <div className="guides" />
          {featured.map((p, i) => {
            const feature = p.feature!;
            return (
              <button
                key={p.id}
                disabled={!ready}
                className={"window w" + i}
                style={{ "--slot": i } as CSSProperties}
                data-place={places[(i - current + count) % count]}
                aria-pressed={i === current}
                aria-haspopup={i === current ? "dialog" : undefined}
                aria-label={
                  (i === current ? (en ? "Open " : "打开") : en ? "Feature " : "切换至") + p.name
                }
                onClick={(e) => {
                  if (swiped.current && e.detail !== 0) return;
                  if (i === current) open(e.currentTarget, p);
                  else choose(i);
                }}
              >
                {feature.caption && (
                  <span className="app-caption">
                    <img src={p.icon} alt="" />
                    <span>{p.name}</span>
                    <b>{feature.caption}</b>
                  </span>
                )}
                <span className="app-shot">
                  <img
                    fetchPriority={i === 0 ? "high" : "auto"}
                    draggable={false}
                    className="wide"
                    src={feature.wide}
                    alt=""
                  />
                  <img className="narrow" draggable={false} src={feature.narrow} alt="" />
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div
        className="switcher"
        role="group"
        aria-label={en ? "Choose a featured project" : "切换精选作品"}
        inert={!ready}
      >
        <button
          className="prev"
          aria-controls="intro visual"
          aria-label={en ? "Previous project" : "上一个作品"}
          onClick={() => choose(current - 1)}
        >
          <Icon name="chevron" back />
        </button>
        <div className="pips">
          {featured.map((p, i) => (
            <button
              key={p.id}
              aria-controls="intro visual"
              aria-pressed={current === i}
              aria-label={(en ? "Show " : "展示") + p.name}
              onClick={() => choose(i)}
            />
          ))}
        </div>
        <button
          className="next"
          aria-controls="intro visual"
          aria-label={en ? "Next project" : "下一个作品"}
          onClick={() => choose(current + 1)}
        >
          <Icon name="chevron" />
        </button>
      </div>
    </section>
  );
}
