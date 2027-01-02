import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, searchForWorkspaceRoot } from "vite";

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, import.meta.dirname, "VITE_");
  const localDousen =
    command === "serve" && mode === "development"
      ? env.VITE_DOUSEN_LOCAL_PATH
      : undefined;
  return {
    build: {
      // 提高 chunk 大小警告阈值
      chunkSizeWarningLimit: 1000,
      // 代码分割优化
      rolldownOptions: {
        output: {
          manualChunks(id: string) {
            // React 核心库
            if (
              id.includes("react-dom") ||
              (id.includes("/react/") && !id.includes("react-"))
            ) {
              return "react-vendor";
            }
            // 路由相关
            if (id.includes("@tanstack/react-router")) {
              return "router";
            }
            // React Query
            if (id.includes("@tanstack/react-query")) {
              return "query";
            }
            // UI 组件库 - Radix UI
            if (id.includes("radix-ui")) {
              return "radix-ui";
            }
            // 编辑器相关
            if (
              id.includes("platejs") ||
              id.includes("@platejs/") ||
              id.includes("slate")
            ) {
              return "editor";
            }
            // 拖拽相关
            if (id.includes("@dnd-kit/")) {
              return "dnd";
            }
            // 图片处理
            if (id.includes("react-easy-crop")) {
              return "image";
            }
            // 工具库
            if (
              id.includes("clsx") ||
              id.includes("tailwind-merge") ||
              id.includes("dompurify")
            ) {
              return "utils";
            }
          },
        },
      },
    },
    // 生产环境移除 console 和 debugger（Vite 8 使用 Oxc 替代 esbuild）
    oxc: {
      drop: ["console", "debugger"],
    },
    plugins: [
      tailwindcss(),
      react({
        babel: {
          plugins: ["react-activation/babel"],
        },
      }),
    ],
    resolve: {
      dedupe: ["react", "react-dom", "@eosjs/ui"],
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
        ...(localDousen ? { dousen: path.resolve(localDousen) } : {}),
      },
    },
    optimizeDeps: { exclude: localDousen ? ["dousen"] : [] },
    server: {
      ...(localDousen
        ? {
            fs: {
              allow: [
                searchForWorkspaceRoot(import.meta.dirname),
                path.dirname(path.dirname(path.resolve(localDousen))),
              ],
            },
          }
        : {}),
      port: 9531,
      strictPort: true,
    },
  };
});
