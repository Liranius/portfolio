import type { UserConfig } from "vite";

export default {
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    // 临时站点会生成自己的 tsconfig，避免测试触发开发页面重载。
    watch: { ignored: ["**/.cache/**"] },
  },
  preview: { host: "127.0.0.1", port: 4173, strictPort: true },
} satisfies UserConfig;
