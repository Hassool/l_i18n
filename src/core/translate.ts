import type {
  TranslateFn,
  TranslationDictionary,
  TranslationModulesMap,
  TranslationParams,
  TranslatorResult,
} from "../types";

export const DEFAULT_RTL_LANGUAGES = ["ar", "he", "fa", "ur"] as const;
export const DEFAULT_LANGUAGE_COOKIE = "app_language";

const NOT_FOUND = Symbol("NOT_FOUND");

export function isRTLLanguage(
  lang: string,
  rtlLanguages: readonly string[] = DEFAULT_RTL_LANGUAGES
): boolean {
  const normalized = lang.toLowerCase();
  const base = normalized.split("-")[0] ?? normalized;
  return rtlLanguages.some((code) => {
    const c = code.toLowerCase();
    return c === normalized || c === base;
  });
}

export function getDirection(
  lang: string,
  rtlLanguages: readonly string[] = DEFAULT_RTL_LANGUAGES
): "rtl" | "ltr" {
  return isRTLLanguage(lang, rtlLanguages) ? "rtl" : "ltr";
}

function resolveKey(
  root: TranslationDictionary | undefined,
  key: string
): string | typeof NOT_FOUND {
  if (!root || typeof root !== "object") return NOT_FOUND;

  const keys = key.split(".");
  let current: unknown = root;

  for (const k of keys) {
    if (current !== null && typeof current === "object" && k in current) {
      current = (current as Record<string, unknown>)[k];
    } else {
      return NOT_FOUND;
    }
  }

  return typeof current === "string" ? current : NOT_FOUND;
}

export function translate(
  translations: TranslationDictionary,
  key: string,
  params?: TranslationParams | string,
  moduleName?: string | null,
  sort = false
): string {
  const scope =
    sort && moduleName && typeof translations[moduleName] === "object"
      ? (translations[moduleName] as TranslationDictionary)
      : translations;

  const resolved = resolveKey(scope, key);

  if (resolved === NOT_FOUND) {
    return typeof params === "string" ? params : key;
  }

  if (params && typeof params === "object") {
    return resolved.replace(/\{(\w+)\}/g, (match, name: string) => {
      const value = params[name];
      return value !== undefined && value !== null ? String(value) : match;
    });
  }

  return resolved;
}

export function resolveLocalTranslations(
  localModules: TranslationModulesMap | undefined,
  language: string,
  moduleNames: string[],
  fallbackLanguage?: string
): TranslationDictionary {
  if (!localModules) return {};

  const result: TranslationDictionary = {};
  const list = moduleNames.length > 0 ? moduleNames : Object.keys(localModules);

  for (const moduleName of list) {
    const mod = localModules[moduleName];
    if (!mod) continue;
    const data = mod[language] ?? (fallbackLanguage ? mod[fallbackLanguage] : undefined);
    if (data) result[moduleName] = data;
  }

  return result;
}

export interface CreateTranslatorOptions {
  lang?: string;
  rtlLanguages?: readonly string[];
  sort?: boolean;
}

export function createTranslator(
  translations: TranslationDictionary,
  options: CreateTranslatorOptions = {}
): TranslatorResult {
  const lang = options.lang ?? "en";
  const rtlLanguages = options.rtlLanguages ?? DEFAULT_RTL_LANGUAGES;
  const sort = options.sort ?? false;
  const isRTL = isRTLLanguage(lang, rtlLanguages);
  const dir = isRTL ? "rtl" : "ltr";

  const t: TranslateFn = (key, params, moduleName = null) =>
    translate(translations, key, params, moduleName, sort);

  return { t, lang, isRTL, dir };
}
