import { icon } from "../articles/symbols";
import type { Locale } from "../shell/routes";
export type Readings = Record<string, { title: string; href: string }>;
export const pad = (n: number) => String(n).padStart(2, "0");
export function helpers(lang: Locale, links: Readings) {
  const t = (zh: string, en: string) => (lang === "zh" ? zh : en);
  const github = "https://github.com/Liranius/";
  const ext = (url: string, label: string) =>
    `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}${icon("external")}<span class="sr">${t("新窗口打开", "Opens in a new tab")}</span></a>`;
  const clean = (s: string) =>
    s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const related = (id: string) => {
    const entry = links[id];
    if (!entry) return "";
    return `<a class="kit-related" href="${entry.href}">${icon("book")}<span>${clean(entry.title)}</span>${icon("arrow")}</a>`;
  };
  const controls = (kind: string, labels: string[], current: number, label: string) =>
    `<div class="kit-options" role="group" aria-label="${label}">${labels.map((name, i) => `<button data-${kind}="${i}" aria-pressed="${i === current}">${name}</button>`).join("")}</div>`;
  return { t, controls, ext, related, clean, github };
}
