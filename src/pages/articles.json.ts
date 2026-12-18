import { library } from "../site/library";

export async function GET() {
  const { articles, series } = await library();
  return Response.json({
    articles: articles.map(({ id, lang, title, description, status, href, sections }) => ({
      id,
      lang,
      title,
      description,
      status,
      href,
      sections,
    })),
    series,
  });
}
