import { deepMerge } from "./utils";
import type { TranslationDictionary, TranslationModulesMap } from "../types";

/**
 * Builds a normalized translation modules map where non-English languages
 * inherit any missing keys from the English (`en`) base dictionary.
 */
export function buildModuleConfig<T extends TranslationModulesMap>(
  translations: T,
  fallbackLang = "en"
): T {
  const modules: Record<string, Record<string, TranslationDictionary>> = {};

  for (const [moduleName, langs] of Object.entries(translations)) {
    const config: Record<string, TranslationDictionary> = {};
    const base = langs[fallbackLang] ?? {};
    config[fallbackLang] = base;

    for (const [lang, data] of Object.entries(langs)) {
      if (lang === fallbackLang) continue;
      config[lang] = deepMerge(base, data);
    }

    modules[moduleName] = config;
  }

  return modules as T;
}
