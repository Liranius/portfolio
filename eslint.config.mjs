import babelParser from "@babel/eslint-parser";
import playwright from "eslint-plugin-playwright";

// TypeScript 7 的类型诊断交给 tsc 和 Oxlint。Babel 只解析语法，避免引入第二套 TS 编译器。
// 当 typescript-eslint 支持本项目的编译器版本时，复核是否仍需独立解析器。
export default [
  {
    ignores: [
      "dist/**",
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
  ...[false, true].map((isTSX) => ({
    files: [isTSX ? "**/*.{tsx,jsx}" : "**/*.{ts,mts,cts}"],
    languageOptions: {
      parser: babelParser,
      parserOptions: {
        requireConfigFile: false,
        babelOptions: {
          babelrc: false,
          configFile: false,
          parserOpts: { plugins: isTSX ? ["typescript", "jsx"] : ["typescript"] },
        },
      },
    },
  })),
  { ...playwright.configs["flat/recommended"], files: ["e2e/**/*.{ts,tsx}"] },
];
