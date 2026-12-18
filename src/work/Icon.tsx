import type { Work } from "./types";
const icons = {
  arrow: (
    <>
      <path d="M4 12h16m-7-7 7 7-7 7" />
    </>
  ),
  chevron: (
    <>
      <path d="m8 4 8 8-8 8" />
    </>
  ),
  github: (
    <>
      <path
        fill="currentColor"
        stroke="none"
        d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82A7.65 7.65 0 0 1 8 3.86c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"
      />
    </>
  ),
  external: (
    <>
      <path d="M5 19 19 5M6 5h13v13" />
    </>
  ),
  close: (
    <>
      <path d="m5 5 14 14M5 19 19 5" />
    </>
  ),
  tiles: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.3" />
      <rect x="14" y="3" width="7" height="7" rx="1.3" />
      <rect x="3" y="14" width="7" height="7" rx="1.3" />
      <rect x="14" y="14" width="7" height="7" rx="1.3" />
    </>
  ),
  rows: (
    <>
      <path d="M8 5h13M8 12h13M8 19h13M3 5h.8M3 12h.8M3 19h.8" />
    </>
  ),
  play: (
    <>
      <path d="M6 4v16l13-8z" />
    </>
  ),
  pause: (
    <>
      <path strokeWidth="3" d="M8 5v14M16 5v14" />
    </>
  ),
};
export function Icon({ name, back = false }: { name: keyof typeof icons; back?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className={back ? "symbol back" : "symbol"}
      viewBox={name === "github" ? "0 0 16 16" : "0 0 24 24"}
    >
      {icons[name]}
    </svg>
  );
}
export function RepoLink({ item, en }: { item: Work; en: boolean }) {
  if (!item.github) return null;
  const text = en
    ? "View " + item.name + " source on GitHub (new tab)"
    : "在 GitHub 查看「" + item.name + "」源码（新窗口）";
  return (
    <a
      className="github-link"
      href={item.github}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={text}
      title={text}
    >
      <Icon name="github" />
    </a>
  );
}
