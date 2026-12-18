export type Filter = "all" | "games" | "tools";
export type Layout = { category: Filter; list: boolean };
export interface Slide {
  src: string;
  title: string;
  copy: string;
}
export interface Work {
  id: string;
  name: string;
  description: string;
  icon: string;
  github?: string;
  article?: string;
  play?: string;
  kind: Exclude<Filter, "all">;
  action: string;
  tint: string;
  preview: number[];
  slides: Slide[];
  cover: { wide: string; narrow: string } | { dashboard: string; tracking: string };
  wechat?: string;
  credit?: { href: string; label: string };
  feature?: { wide: string; narrow: string; caption: string; copy: string };
}
export type OpenWork = (trigger: HTMLElement, project: Work, initial?: number) => void;
export const pad = (n: number) => String(n).padStart(2, "0");
