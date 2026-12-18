import type { APIContext } from "astro";
import { localizedPages } from "../../shell/routes";
import { searchIndex } from "../../shell/search";
import { library } from "../../site/library";

export function getStaticPaths() {
  return localizedPages();
}
export async function GET({ params }: APIContext) {
  const { lang } = params;
  if (lang !== "zh" && lang !== "en") throw Error("Unknown locale");
  return Response.json(searchIndex(lang, await library()));
}
