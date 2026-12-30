#!/usr/bin/env node
const fs = require("fs");
const path = require("path");

const isTS = fs.existsSync(path.resolve(process.cwd(), "tsconfig.json"));
const filename = isTS ? "lt.config.ts" : "lt.config.js";
const configPath = path.resolve(process.cwd(), filename);

if (fs.existsSync(configPath)) {
  console.log(`✅ ${filename} already exists.`);
  process.exit(0);
}

const defaultConfig = isTS
  ? `import type { TranslationConfig } from "l_i18n";

export const TRANSLATION_CONFIG: TranslationConfig = {
  AVAILABLE_LANGUAGES: ["en", "ar", "fr"],
  DEFAULT_LANGUAGE: "en",
  RTL_LANGUAGES: ["ar", "he", "fa", "ur"],
  ENABLE_CACHING: true,
  COOKIE_NAME: "app_language",
  STORAGE_KEY: "app_language",
  PERSISTENCE: "both",
  LANGUAGE_NAMES: {
    en: "English",
    ar: "العربية",
    fr: "Français",
  },
};
`
  : `export const TRANSLATION_CONFIG = {
  AVAILABLE_LANGUAGES: ["en", "ar", "fr"],
  DEFAULT_LANGUAGE: "en",
  RTL_LANGUAGES: ["ar", "he", "fa", "ur"],
  ENABLE_CACHING: true,
  COOKIE_NAME: "app_language",
  STORAGE_KEY: "app_language",
  PERSISTENCE: "both",
  LANGUAGE_NAMES: {
    en: "English",
    ar: "العربية",
    fr: "Français",
  },
};
`;

fs.writeFileSync(configPath, defaultConfig, "utf8");
console.log(`✅ ${filename} created successfully!`);
