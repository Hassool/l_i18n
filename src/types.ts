import type { ReactNode } from "react";

export type TranslationPrimitive = string | number | boolean;
export type TranslationParams = Record<string, TranslationPrimitive | null | undefined>;

export interface TranslationDictionary {
  [key: string]: string | TranslationDictionary;
}

export type TranslationModulesMap = Record<string, Record<string, TranslationDictionary>>;

export type PersistenceMode = "localStorage" | "cookie" | "both" | "none";

export interface CookieOptions {
  /** Cookie path. Defaults to "/". */
  path?: string;
  /** Max age in seconds. Defaults to 31536000 (1 year). */
  maxAge?: number;
  /** SameSite attribute. Defaults to "lax". */
  sameSite?: "lax" | "strict" | "none";
  /** Secure flag. Defaults to false on http localhost, true on https. */
  secure?: boolean;
  /** Optional cookie domain. */
  domain?: string;
}

export interface TranslationLoaderContext {
  lang: string;
  modules: string[];
  sort: boolean;
  signal: AbortSignal;
}

export type TranslationLoader = (
  ctx: TranslationLoaderContext
) => Promise<TranslationDictionary>;

export interface TranslationConfig {
  AVAILABLE_LANGUAGES: string[];
  DEFAULT_LANGUAGE: string;
  RTL_LANGUAGES?: string[];
  ENABLE_CACHING?: boolean;
  API_ENDPOINT?: string;
  LANGUAGE_NAMES?: Record<string, string>;
  localModules?: TranslationModulesMap;
  /** Storage key used for localStorage persistence. Defaults to "app_language". */
  STORAGE_KEY?: string;
  /** Cookie name used for cookie persistence & Server Components. Defaults to "app_language". */
  COOKIE_NAME?: string;
  /** Cookie serialization attributes. */
  COOKIE_OPTIONS?: CookieOptions;
  /** Where to persist the selected language on the client. Defaults to "both". */
  PERSISTENCE?: PersistenceMode;
  /** Optional custom async loader (overrides API_ENDPOINT when provided). */
  loader?: TranslationLoader;
}

export type TranslateFn = (
  key: string,
  params?: TranslationParams | string,
  moduleName?: string | null
) => string;

export interface TranslationContextValue {
  translations: TranslationDictionary;
  lang: string;
  /** @deprecated Use `lang` instead. */
  language: string;
  changeLanguage: (lang: string) => Promise<void>;
  /** @deprecated Use `changeLanguage` instead. */
  setLanguage: (lang: string) => Promise<void>;
  loading: boolean;
  /** @deprecated Use `loading` instead. */
  isLoading: boolean;
  error: string | null;
  t: TranslateFn;
  isRTL: boolean;
  dir: "rtl" | "ltr";
  availableLanguages: string[];
  languageNames: Record<string, string>;
}

export interface TranslationProviderProps {
  children: ReactNode;
  config: TranslationConfig;
  /**
   * Local translation modules map (`{ home: { en: {...}, ar: {...} } }`).
   * Takes precedence over `config.localModules`.
   */
  localModules?: TranslationModulesMap;
  /**
   * Module names to load (`["home", "auth"]`), or a local modules map for backwards compatibility.
   */
  modules?: string[] | TranslationModulesMap;
  /** Fetch/lookup each module separately under `API_ENDPOINT/{module}?lang={lang}`. */
  sort?: boolean;
  /** Initial language resolved on the server (e.g. from cookies or URL `[lang]`). Prevents hydration mismatches. */
  initialLanguage?: string;
  /** Initial translations resolved on the server. Prevents loading flash on SSR/hydration. */
  initialTranslations?: TranslationDictionary;
  /** Optional fallback UI rendered while loading translations. Never blocks SSR by default. */
  fallback?: ReactNode;
  /** Enable/disable persisting language changes on the client. Defaults to true. */
  persist?: boolean;
}

export interface CookieStoreLike {
  get(name: string): { value: string } | undefined;
}

export type CookieInput = string | Headers | CookieStoreLike | null | undefined;

export interface TranslatorResult {
  t: TranslateFn;
  lang: string;
  isRTL: boolean;
  dir: "rtl" | "ltr";
}

export interface GetTranslationsOptions {
  lang: string;
  config: TranslationConfig;
  localModules?: TranslationModulesMap;
  modules?: string[];
  sort?: boolean;
  /** Optional RequestInit options passed to fetch (e.g. Next.js `{ next: { revalidate: 3600 } }`). */
  fetchOptions?: RequestInit;
}

export interface GetTranslationsResult extends TranslatorResult {
  translations: TranslationDictionary;
}
