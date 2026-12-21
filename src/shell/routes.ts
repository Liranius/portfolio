export const locales = ["zh", "en"] as const;
export type Locale = (typeof locales)[number];
export const sections = ["work", "practice", "about"] as const;
export type Section = (typeof sections)[number];

export const navigation = {
  zh: {
    work: "作品",
    practice: "工程实践",
    about: "关于我",
    articles: "技术文章",
    series: "专题",
    tools: "工具与规范",
    brand: "屏前幕后",
  },
  en: {
    work: "Work",
    practice: "Engineering",
    about: "About",
    articles: "Articles",
    series: "Series",
    tools: "Tools & standards",
    brand: "Behind the Screen",
  },
};

export function localizedPages() {
  return locales.map((lang) => ({ params: { lang }, props: { lang } }));
}
export function sectionPath(lang: Locale, section: Section) {
  return section === "work" ? `/${lang}/` : `/${lang}/${section}/`;
}
export function localizedPath(path: string, lang: Locale) {
  return path.replace(/^\/(?:zh|en)\//, `/${lang}/`);
}
export function browserLanguage(language: string): Locale {
  return /^zh(?:-|$)/i.test(language) ? "zh" : "en";
}
export function articlePath(id: string, lang: Locale) {
  return `/${lang}/articles/${id}/`;
}
export function seriesPath(id: string, lang: Locale) {
  return `/${lang}/series/${id}/`;
}
