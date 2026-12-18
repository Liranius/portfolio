import { useEffect, useRef, useState } from "react";
import { Icon, RepoLink } from "./Icon";
import { useReducedMotion } from "./media";
import type { Work } from "./types";

export type Selection = { item: Work; initial: number };
type Props = Selection & { en: boolean; onClose: () => void };

export function CreditLink({ item, en }: { item: Work; en: boolean }) {
  if (!item.credit) return null;
  return (
    <a className="credit-link" href={item.credit.href} target="_blank" rel="noopener noreferrer">
      {item.credit.label}
      <span aria-hidden="true"> ↗</span>
      <span className="sr">{en ? " (new tab)" : "（新窗口）"}</span>
    </a>
  );
}

export function Play({ item, en }: { item: Work; en: boolean }) {
  if (!item.play) return null;
  const label = item.wechat
    ? en
      ? "Play on the web"
      : "网页版试玩"
    : en
      ? "Play now"
      : "马上开玩";
  return (
    <a className="action" href={item.play} target="_blank" rel="noopener noreferrer">
      {label}
      <Icon name="external" />
      <span className="sr">{en ? " (new tab)" : "（新窗口）"}</span>
    </a>
  );
}
export function Detail({ item, initial, en, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const movie = useRef<HTMLVideoElement>(null);
  const [index, setIndex] = useState(initial);
  const [failed, setFailed] = useState(false);
  const slide = item.slides[index];
  const total = item.slides.length;
  const reduced = useReducedMotion();
  useEffect(() => {
    const pane = dialog.current!;
    pane.showModal();
    pane.querySelector("button")?.focus({ preventScroll: true });
    return () => pane.close();
  }, []);
  useEffect(() => {
    const video = movie.current;
    if (!video || reduced) return;
    const fade = video.parentElement!.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 360,
      easing: "ease-out",
    });
    fade.onfinish = () => {
      if (!video.currentTime && !video.played.length && dialog.current?.open)
        void video.play().catch(() => {
          /* Native controls remain available. */
        });
    };
    return () => fade.cancel();
  }, [reduced, failed]);
  function advance(by: number) {
    setFailed(false);
    setIndex((i) => (i + by + total) % total);
    dialog.current?.scrollTo(0, 0);
  }
  return (
    <dialog
      ref={dialog}
      id="detail"
      className="viewer"
      aria-labelledby="project-title"
      onClose={(e) => {
        if (!e.currentTarget.open) onClose();
      }}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
          e.currentTarget.close();
      }}
      onKeyDown={(e) => {
        if (total < 2 || e.altKey || e.metaKey || e.ctrlKey) return;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          advance(e.key === "ArrowLeft" ? -1 : 1);
        }
      }}
    >
      <div className="d-head">
        <div className="project-name">
          <h2 id="project-title">
            <img className="mark" alt="" src={item.icon} />
            {item.name}
          </h2>
          <RepoLink item={item} en={en} />
        </div>
        <button
          className="close"
          aria-label={en ? "Close" : "关闭"}
          onClick={() => dialog.current?.close()}
        >
          <Icon name="close" />
        </button>
      </div>
      <div id="detail-body">
        <div className="stage">
          {failed && (
            <div className="media-error">
              <p role="status">
                {item.wechat
                  ? en
                    ? "Video unavailable"
                    : "视频加载失败"
                  : en
                    ? "Image unavailable"
                    : "图片加载失败"}
              </p>
              <button className="action" onClick={() => setFailed(false)}>
                {en ? "Retry" : "重新加载"}
              </button>
            </div>
          )}
          {item.wechat ? (
            <>
              {!failed && (
                <video
                  ref={movie}
                  poster={item.feature?.narrow}
                  onError={() => setFailed(true)}
                  muted
                  playsInline
                  controls
                  preload="auto"
                  src={slide.src}
                  aria-describedby="demo-note"
                  aria-label={slide.title}
                />
              )}
              <div className="play-options">
                <Play item={item} en={en} />
                <p className="demo-note" id="demo-note">
                  {slide.copy}
                </p>
                <div className="qr">
                  <a href={item.wechat} target="_blank" rel="noopener noreferrer">
                    <img
                      src={item.wechat}
                      alt={en ? "Bubble Star WeChat code" : "气泡星星微信小游戏码"}
                    />
                  </a>
                  <span>
                    {en
                      ? "Scan with WeChat or save the code to open it on your phone."
                      : "微信扫码试玩，手机可保存后识别。"}
                  </span>
                </div>
              </div>
            </>
          ) : (
            !failed && (
              <a
                href={slide.src}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={
                  (en ? "View original in a new tab, " : "新窗口查看原图，") + slide.title
                }
              >
                <img
                  key={slide.src}
                  src={slide.src}
                  alt={slide.title}
                  onError={() => setFailed(true)}
                />
              </a>
            )
          )}
        </div>
        <div className="d-bottom" hidden={!!item.wechat}>
          <div className="caption" aria-live="polite" aria-atomic="true">
            <h3>{slide.title}</h3>
            <p id="media-description">
              {slide.copy} <CreditLink item={item} en={en} />
            </p>
            {!item.wechat && <Play item={item} en={en} />}
          </div>
          {total > 1 && (
            <div className="pager">
              <button
                className="prev"
                aria-label={en ? "Previous slide" : "上一张"}
                onClick={() => advance(-1)}
              >
                <Icon name="arrow" back />
              </button>
              <span>
                {index + 1} / {total}
              </span>
              <button
                className="next"
                aria-label={en ? "Next slide" : "下一张"}
                onClick={() => advance(1)}
              >
                <Icon name="arrow" />
              </button>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
