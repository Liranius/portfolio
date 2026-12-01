import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { App } from "../src/App";

it("在主页提供作品集标题和介绍", () => {
  const html = renderToStaticMarkup(<App />);
  expect(html).toContain("<h1>Liranius 的作品集</h1>");
  expect(html).toContain("<p>这里记录我做过的项目与创作。</p>");
});
