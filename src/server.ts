import { buildModuleConfig } from "./core/buildConfig";
import {
  getCookieFromInput,
  parseCookieHeader,
  serializeLanguageCookie,
} from "./core/ssrSafe";
import {
  DEFAULT_LANGUAGE_COOKIE,
  DEFAULT_RTL_LANGUAGES,
  createTranslator,
  getDirection,
  isRTLLanguage,
  resolveLocalTranslations,
  translate,
} from "./core/translate";
import { deepEqual, deepMerge, isObject } from "./core/utils";
import type {
  CookieInput,
  GetTranslationsOptions,
  GetTranslationsResult,
  TranslationConfig,
  TranslationDictionary,
} from "./types";

/**
 * Resolves the active language from a Next.js `cookies()` store, a `Headers`
 * instance, or a raw `Cookie` header string, falling back to `DEFAULT_LANGUAGE`.
 */
export function getLanguageFromCookies(
  cookiesOrHeader: CookieInput,
  config: Pick<TranslationConfig, "DEFAULT_LANGUAGE" | "AVAILABLE_LANGUAGES" | "COOKIE_NAME">
): string {
  const cookieName = config.COOKIE_NAME || DEFAULT_LANGUAGE_COOKIE;
  const candidate = getCookieFromInput(cookiesOrHeader, cookieName);
  const available = config.AVAILABLE_LANGUAGES ?? [];

  if (candidate && (available.length === 0 || available.includes(candidate))) {
    return candidate;
  }

  return config.DEFAULT_LANGUAGE || "en";
}

/**
 * Server-safe translation loader for Next.js App Router Server Components,
 * route handlers, and metadata generation.
 */
export async function getTranslations({
  lang,
  config,
  localModules,
  modules = [],
  sort = false,
  fetchOptions,
}: GetTranslationsOptions): Promise<GetTranslationsResult> {
  const defaultLanguage = config.DEFAULT_LANGUAGE || "en";
  const rtlLanguages = config.RTL_LANGUAGES ?? DEFAULT_RTL_LANGUAGES;
  const resolvedLocalModules = localModules ?? config.localModules;

  let translations: TranslationDictionary;

  if (config.loader) {
    const controller = new AbortController();
    translations = await config.loader({
      lang,
      modules,
      sort,
      signal: controller.signal,
    });
  } else if (config.API_ENDPOINT) {
    if (sort) {
      const list =
        modules.length > 0 ? modules : Object.keys(resolvedLocalModules ?? {});
      const results = await Promise.all(
        list.map(async (mod) => {
          const endpoint = `${config.API_ENDPOINT}/${mod}?lang=${encodeURIComponent(lang)}`;
          try {
            const res = await fetch(endpoint, fetchOptions);
            if (!res.ok) throw new Error(`Failed to fetch ${mod} (${res.status})`);
            const json = (await res.json()) as TranslationDictionary;
            return { mod, json };
          } catch {
            const fallback =
              resolvedLocalModules?.[mod]?.[lang] ??
              resolvedLocalModules?.[mod]?.[defaultLanguage] ??
              {};
            return { mod, json: fallback };
          }
        })
      );

      translations = results.reduce<TranslationDictionary>((acc, { mod, json }) => {
        acc[mod] = json;
        return acc;
      }, {});
    } else {
      try {
        const res = await fetch(
          `${config.API_ENDPOINT}?lang=${encodeURIComponent(lang)}`,
          fetchOptions
        );
        if (!res.ok) throw new Error(`Failed to fetch translations (${res.status})`);
        translations = (await res.json()) as TranslationDictionary;
      } catch {
        translations = resolveLocalTranslations(
          resolvedLocalModules,
          lang,
          modules,
          defaultLanguage
        );
      }
    }
  } else {
    translations = resolveLocalTranslations(
      resolvedLocalModules,
      lang,
      modules,
      defaultLanguage
    );
  }

  const translator = createTranslator(translations, {
    lang,
    rtlLanguages,
    sort,
  });

  return {
    translations,
    ...translator,
  };
}

export {
  DEFAULT_LANGUAGE_COOKIE,
  DEFAULT_RTL_LANGUAGES,
  buildModuleConfig,
  createTranslator,
  deepEqual,
  deepMerge,
  getDirection,
  isObject,
  isRTLLanguage,
  parseCookieHeader,
  serializeLanguageCookie,
  translate,
};

export type {
  CookieInput,
  CookieOptions,
  CookieStoreLike,
  GetTranslationsOptions,
  GetTranslationsResult,
  PersistenceMode,
  TranslateFn,
  TranslationConfig,
  TranslationDictionary,
  TranslationLoader,
  TranslationLoaderContext,
  TranslationModulesMap,
  TranslationParams,
  TranslatorResult,
} from "./types";
