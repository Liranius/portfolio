import type { Article } from "./catalog";
const labels = {
  zh: { preview: "文章提要", sample: "样文", published: "技术文章" },
  en: { preview: "Article preview", sample: "Sample", published: "Article" },
};
export function statusLabel({ lang, status }: Article) {
  return labels[lang][status];
}
