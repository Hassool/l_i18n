import { defineConfig } from "tsup";
import { readFileSync, writeFileSync } from "node:fs";

const clientFiles = [
  "dist/index.js",
  "dist/index.mjs",
  "dist/client.js",
  "dist/client.mjs",
];

const sharedConfig = {
  format: ["esm", "cjs"] as ("esm" | "cjs")[],
  dts: true,
  sourcemap: true,
  splitting: false,
  treeshake: true,
  external: ["react", "react-dom"],
  target: "es2022",
};

export default defineConfig([
  {
    ...sharedConfig,
    entry: {
      index: "src/index.ts",
      client: "src/client.ts",
    },
    clean: true,
    async onSuccess() {
      for (const file of clientFiles) {
        const content = readFileSync(file, "utf8");
        if (!content.startsWith('"use client";')) {
          writeFileSync(file, `"use client";\n${content}`, "utf8");
        }
      }
    },
  },
  {
    ...sharedConfig,
    entry: {
      server: "src/server.ts",
    },
    clean: false,
  },
]);
