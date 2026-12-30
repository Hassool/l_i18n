export { TranslationProvider, useTranslation } from "./provider/TranslationProvider";
export { buildModuleConfig } from "./core/buildConfig";
export { isObject, deepEqual, deepMerge } from "./core/utils";
export {
  DEFAULT_LANGUAGE_COOKIE,
  DEFAULT_RTL_LANGUAGES,
  createTranslator,
  getDirection,
  isRTLLanguage,
  translate,
} from "./core/translate";
export {
  getCookieFromInput,
  parseCookieHeader,
  serializeLanguageCookie,
} from "./core/ssrSafe";

export type {
  CookieInput,
  CookieOptions,
  CookieStoreLike,
  GetTranslationsOptions,
  GetTranslationsResult,
  PersistenceMode,
  TranslateFn,
  TranslationConfig,
  TranslationContextValue,
  TranslationDictionary,
  TranslationLoader,
  TranslationLoaderContext,
  TranslationModulesMap,
  TranslationParams,
  TranslationProviderProps,
  TranslatorResult,
} from "./types";
