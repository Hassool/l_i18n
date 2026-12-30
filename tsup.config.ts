import { defineConfig } from "tsup";
import { readFileSync, writeFileSync } from "node:fs";

const clientFiles = [
  "dist/index.js",
  "dist/index.mjs",
  "dist/client.js",
  "dist/client.mjs",
];

export default defineConfig({
  entry: {
    index: "src/index.ts",
    client: "src/client.ts",
    server: "src/server.ts",
  },
  format: ["esm", "cjs"],
  dts: true,
  sourcemap: true,
  splitting: false,
  treeshake: true,
  clean: true,
  external: ["react", "react-dom"],
  target: "es2022",
  async onSuccess() {
    for (const file of clientFiles) {
      const content = readFileSync(file, "utf8");
      if (!content.startsWith('"use client";')) {
        writeFileSync(file, `"use client";\n${content}`, "utf8");
      }
    }
  },
});
