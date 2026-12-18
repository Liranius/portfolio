import tsParser from "@typescript-eslint/parser";
import astro from "eslint-plugin-astro";
import playwright from "eslint-plugin-playwright";

export default [
  {
    ignores: [
      "dist/**",
      ".astro/**",
      ".cache/**",
      "coverage/**",
      "playwright-report/**",
      "test-results/**",
      ".codegraph/**",
    ],
  },
  {
    files: ["**/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx}"],
    rules: {
      "no-throw-literal": "error",
      "no-return-assign": ["error", "always"],
    },
  },
  {
    files: ["**/*.{ts,mts,cts,tsx,jsx}"],
    // 仅解析语法，类型诊断交给 tsc、astro check 和 Oxlint。
    languageOptions: { parser: tsParser },
  },
  ...astro.configs.recommended.map((config) => ({ ...config, basePath: "src" })),
  {
    files: ["src/**/*.astro"],
    rules: {
      "no-throw-literal": "error",
      "no-return-assign": ["error", "always"],
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXElement[openingElement.name.name='style']",
          message: "请把样式放在 src 下的独立 CSS 文件中，确保 Stylelint 检查。",
        },
      ],
    },
  },
  { ...playwright.configs["flat/recommended"], files: ["e2e/**/*.{ts,tsx}"] },
];
