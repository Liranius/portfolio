import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { Icon } from "./Icon";
import { pad, type Work, type OpenWork } from "./types";
import { useReducedMotion } from "./media";

type Preview = { item: Work; step: number; playing: boolean };
const still = (item: Work) => ({ item, step: 0, playing: false });
export function usePreview(
  gallery: RefObject<HTMLDivElement | null>,
  first: Work,
  shared: boolean,
  hover: boolean,
) {
  const [active, set] = useState<Preview | null>(shared ? still(first) : null);
  const wait = useRef<number | undefined>(undefined);
  const reduced = useReducedMotion();
  const stop = useCallback(() => {
    clearTimeout(wait.current);
    set((old) => (shared && old ? { ...old, playing: false } : null));
  }, [shared]);

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting) stop();
    });
    observer.observe(gallery.current!);
    const lifetime = new AbortController();
    const options = { signal: lifetime.signal };
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) stop();
      },
      options,
    );
    document.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "Escape") stop();
      },
      options,
    );
    document.addEventListener(
      "focusin",
      (e) => {
        if (e.target instanceof Element && e.target.closest("dialog")) stop();
      },
      options,
    );
    return () => {
      observer.disconnect();
      lifetime.abort();
      clearTimeout(wait.current);
    };
  }, [gallery, stop]);

  useEffect(() => {
    if (!active?.playing || active.item.wechat) return;
    const timer = setTimeout(() => {
      if (active.step + 1 === active.item.preview.length) stop();
      else set({ ...active, step: active.step + 1 });
    }, 2400);
    return () => clearTimeout(timer);
  }, [active, stop]);

  function enter(item: Work) {
    if (!hover || (!shared && reduced)) return;
    clearTimeout(wait.current);
    wait.current = window.setTimeout(
      () => {
        if (document.hidden || document.querySelector("dialog[open]")) return;
        set((old) =>
          old?.item === item && (old.playing || reduced)
            ? old
            : { item, playing: !reduced, step: 0 },
        );
      },
      shared ? 135 : 240,
    );
  }
  function leave() {
    clearTimeout(wait.current);
    if (!shared) stop();
  }
  function focus(item: Work) {
    if (!shared) return;
    clearTimeout(wait.current);
    set((old) => (old?.item === item ? old : still(item)));
  }
  function toggle() {
    if (!active) return;
    if (active.playing) stop();
    else
      set({
        ...active,
        playing: true,
        step: active.step === active.item.preview.length - 1 ? 0 : active.step,
      });
  }
  return { active, stop, enter, leave, focus, toggle };
}

function Caption({ preview: { item, step } }: { preview: Preview }) {
  const number = item.wechat ? "0:14" : pad(step + 1) + " / " + pad(item.preview.length);
  return (
    <>
      <b>{number}</b>
      {item.slides[item.preview[step]].title}
    </>
  );
}
type FrameProps = { preview: Preview; stop: () => void; shared?: boolean };
export function Frame({ preview, stop, shared }: FrameProps) {
  const { item, step, playing } = preview;
  const slide = item.slides[item.preview[step]];
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video || !playing) return;
    let current = true;
    video.muted = true;
    void video.play().catch(() => {
      if (current) stop();
    });
    return () => {
      current = false;
      video.pause();
    };
  }, [playing, stop, item]);
  return (
    <span
      className="preview-frame"
      aria-hidden="true"
      style={{ "--tint": item.tint } as CSSProperties}
    >
      {item.wechat ? (
        <video
          ref={ref}
          muted
          playsInline
          preload="none"
          poster={"wide" in item.cover ? item.cover.wide : undefined}
          src={slide.src}
          onEnded={stop}
          onError={stop}
        />
      ) : (
        <>
          <img key={slide.src} alt="" src={slide.src} onError={stop} />
          {!shared && (
            <span className="preview-caption">
              <Caption preview={preview} />
            </span>
          )}
        </>
      )}
    </span>
  );
}
export function Showcase({
  preview,
  en,
  toggle,
  stop,
  open,
}: FrameProps & { en: boolean; toggle: () => void; open: OpenWork }) {
  const { item, step, playing } = preview;
  const index = item.preview[step];
  const control = playing
    ? en
      ? "Pause preview, "
      : "暂停预览，"
    : en
      ? "Play preview, "
      : "播放预览，";
  return (
    <aside id="showcase" aria-label={en ? "Project preview" : "作品预览"}>
      <button
        className="reel"
        aria-label={(en ? "Open " : "查看") + item.name + " · " + item.slides[index].title}
        aria-haspopup="dialog"
        onClick={(e) => open(e.currentTarget, item, index)}
      >
        <Frame key={item.id} preview={preview} stop={stop} shared />
      </button>
      <div className="reel-footer">
        <div>
          <strong>{item.name}</strong>
          <span>
            <Caption preview={preview} />
          </span>
        </div>
        <button className="reel-control" aria-label={control + item.name} onClick={toggle}>
          <Icon name={playing ? "pause" : "play"} />
        </button>
      </div>
    </aside>
  );
}
