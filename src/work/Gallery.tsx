import { useRef } from "react";
import { articlePath, type Locale } from "../shell/routes";
import { CreditLink, Play } from "./Detail";
import { Icon, RepoLink } from "./Icon";
import { Frame, Showcase, usePreview } from "./Preview";
import type { Work, OpenWork } from "./types";

function Cover({ item, en, eager }: { item: Work; en: boolean; eager: boolean }) {
  const cover = item.cover;
  if ("dashboard" in cover)
    return (
      <span className="research-cover" aria-hidden="true">
        <span>
          AnaStock <small>{en ? "Simulated data" : "模拟数据"}</small>
        </span>
        <img loading="lazy" src={cover.dashboard} alt="" />
        <img loading="lazy" src={cover.tracking} alt="" />
      </span>
    );
  return (
    <>
      <picture>
        <source media="(max-width:680px)" srcSet={cover.narrow} />
        <img loading={eager ? "eager" : "lazy"} src={cover.wide} alt="" />
      </picture>
      {item.wechat && (
        <span className="play">
          <Icon name="play" />
          {en ? "Demo" : "演示"} · 0:14
        </span>
      )}
    </>
  );
}
function StaticLinks({ item, lang }: { item: Work; lang: Locale }) {
  const en = lang === "en";
  return (
    <details>
      <summary className="action">
        {item.action}
        <Icon name="arrow" />
      </summary>
      {item.slides.map(({ src, title, copy }) => (
        <div className="static-slide" key={title}>
          <a href={src}>{title}</a>
          <small>{copy}</small>
        </div>
      ))}
      <CreditLink item={item} en={en} />
      <Play item={item} en={en} />
      {item.wechat && <a href={item.wechat}>{en ? "WeChat code" : "微信小游戏码"}</a>}
      {item.article && (
        <a href={articlePath(item.article, lang)}>{en ? "Read article" : "阅读文章"}</a>
      )}
    </details>
  );
}
type Props = {
  items: Work[];
  lang: Locale;
  ready: boolean;
  list: boolean;
  shared: boolean;
  hover: boolean;
  open: OpenWork;
};
export function Gallery({ items, lang, ready, list, shared, hover, open }: Props) {
  const en = lang === "en";
  const gallery = useRef<HTMLDivElement>(null);
  const { active, enter, leave, stop, toggle, focus } = usePreview(
    gallery,
    items[0],
    shared,
    hover,
  );
  return (
    <>
      <div ref={gallery} id="gallery" className={list ? "list" : "grid"}>
        {items.map((item, i) => {
          const preview = active?.item === item ? active : null;
          const cover = <Cover item={item} en={en} eager={i < 2} />;
          const label = (en ? "Open " : "查看") + item.name;
          return (
            <article
              className={preview ? "item previewing" : "item"}
              key={item.id}
              id={item.id}
              data-id={item.id}
              tabIndex={-1}
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse") enter(item);
              }}
              onPointerLeave={leave}
              onFocus={(e) => {
                if (e.target.matches(":focus-visible")) focus(item);
              }}
              onClick={(e) => {
                const target = e.target as HTMLElement;
                if (!ready || target.closest("a,button") || window.getSelection()?.toString())
                  return;
                open(
                  e.currentTarget.querySelector<HTMLButtonElement>(".action") ?? e.currentTarget,
                  item,
                );
              }}
            >
              <div className="info">
                <div className="project-name">
                  <h3>{item.name}</h3>
                  <RepoLink item={item} en={en} />
                </div>
                <p>{item.description}</p>
                <div className="actions">
                  {ready ? (
                    <button
                      className="action"
                      aria-haspopup="dialog"
                      onClick={(e) => open(e.currentTarget, item)}
                    >
                      {item.action}
                      <Icon name="arrow" />
                    </button>
                  ) : (
                    <StaticLinks item={item} lang={lang} />
                  )}
                </div>
              </div>
              {ready ? (
                <button
                  className="picture"
                  aria-label={label}
                  aria-haspopup="dialog"
                  onClick={(e) =>
                    open(e.currentTarget, item, !shared && preview ? item.preview[preview.step] : 0)
                  }
                >
                  {cover}
                  {!shared && preview && <Frame preview={preview} stop={stop} />}
                </button>
              ) : (
                <a href={item.slides[0].src} className="picture" aria-label={label}>
                  {cover}
                </a>
              )}
            </article>
          );
        })}
      </div>
      {shared && active && (
        <Showcase preview={active} en={en} toggle={toggle} stop={stop} open={open} />
      )}
    </>
  );
}
