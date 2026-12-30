import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { isBrowser, safeCookieStorage, safeLocalStorage } from "../core/ssrSafe";
import {
  DEFAULT_LANGUAGE_COOKIE,
  DEFAULT_RTL_LANGUAGES,
  isRTLLanguage,
  resolveLocalTranslations,
  translate,
} from "../core/translate";
import type {
  TranslateFn,
  TranslationContextValue,
  TranslationDictionary,
  TranslationModulesMap,
  TranslationProviderProps,
} from "../types";

const TranslationContext = createContext<TranslationContextValue | null>(null);

function resolveSavedLanguage(
  persistence: string,
  cookieName: string,
  storageKey: string,
  availableLanguages: string[]
): string | null {
  let saved: string | null = null;

  if (persistence === "cookie" || persistence === "both") {
    saved = safeCookieStorage.get(cookieName);
  }
  if (!saved && (persistence === "localStorage" || persistence === "both")) {
    saved = safeLocalStorage.get(storageKey);
  }

  if (!saved) return null;
  if (availableLanguages.length > 0 && !availableLanguages.includes(saved)) {
    return null;
  }
  return saved;
}

export function TranslationProvider({
  config,
  localModules: localModulesProp,
  modules,
  sort = false,
  initialLanguage,
  initialTranslations,
  fallback,
  persist = true,
  children,
}: TranslationProviderProps) {
  const defaultLanguage = config.DEFAULT_LANGUAGE || "en";
  const storageKey = config.STORAGE_KEY || "app_language";
  const cookieName = config.COOKIE_NAME || DEFAULT_LANGUAGE_COOKIE;
  const persistence = persist ? (config.PERSISTENCE ?? "both") : "none";
  const enableCaching = config.ENABLE_CACHING !== false;
  const apiEndpoint = config.API_ENDPOINT;
  const customLoader = config.loader;
  const cookieOptions = config.COOKIE_OPTIONS;

  const availableLanguages = useMemo(
    () => config.AVAILABLE_LANGUAGES ?? [],
    [config.AVAILABLE_LANGUAGES]
  );

  const languageNames = useMemo(
    () => config.LANGUAGE_NAMES ?? {},
    [config.LANGUAGE_NAMES]
  );

  const rtlLanguages = useMemo(
    () => config.RTL_LANGUAGES ?? DEFAULT_RTL_LANGUAGES,
    [config.RTL_LANGUAGES]
  );

  // Merge localModules prop, legacy `modules` object form, and `config.localModules`
  const resolvedLocalModules = useMemo<TranslationModulesMap | undefined>(() => {
    if (localModulesProp) return localModulesProp;
    if (modules && !Array.isArray(modules)) return modules;
    return config.localModules;
  }, [localModulesProp, modules, config.localModules]);

  // Stabilize module names key to prevent refetch loops from inline arrays like `modules={['home']}`
  const moduleNamesKey = Array.isArray(modules) ? modules.join("\0") : "";
  const moduleNames = useMemo(
    () => (moduleNamesKey ? moduleNamesKey.split("\0") : []),
    [moduleNamesKey]
  );

  const isLocalOnly = !apiEndpoint && !customLoader;

  // Initial language is strictly deterministic across SSR and first client render
  const startingLanguage = initialLanguage || defaultLanguage;

  const [language, setLanguageState] = useState<string>(startingLanguage);

  const [translations, setTranslations] = useState<TranslationDictionary>(() => {
    if (initialTranslations) return initialTranslations;
    if (isLocalOnly) {
      return resolveLocalTranslations(
        resolvedLocalModules,
        startingLanguage,
        moduleNames,
        defaultLanguage
      );
    }
    return {};
  });

  const [loading, setLoading] = useState<boolean>(
    () => !initialTranslations && !isLocalOnly
  );
  const [error, setError] = useState<string | null>(null);

  const cacheRef = useRef<Map<string, TranslationDictionary>>(new Map());
  const pendingResolversRef = useRef<Map<string, Array<() => void>>>(new Map());
  const hasSeededInitialRef = useRef(false);

  // Seed cache once if initialTranslations were supplied from the server
  if (!hasSeededInitialRef.current && initialTranslations && enableCaching) {
    hasSeededInitialRef.current = true;
    const key = sort ? `${startingLanguage}_sorted` : startingLanguage;
    cacheRef.current.set(key, initialTranslations);
  }

  // After hydration, apply saved cookie/localStorage language ONLY if no initialLanguage was forced by SSR
  useEffect(() => {
    if (initialLanguage || persistence === "none") return;
    const saved = resolveSavedLanguage(
      persistence,
      cookieName,
      storageKey,
      availableLanguages
    );
    if (saved && saved !== language) {
      setLanguageState(saved);
    }
    // Intentionally run once on mount to avoid hydration mismatches
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync <html lang="..." dir="...">
  useEffect(() => {
    if (!isBrowser) return;
    const isRTL = isRTLLanguage(language, rtlLanguages);
    document.documentElement.setAttribute("lang", language);
    document.documentElement.setAttribute("dir", isRTL ? "rtl" : "ltr");
  }, [language, rtlLanguages]);

  // Fetch or resolve translations when language / config changes
  useEffect(() => {
    const cacheKey = sort ? `${language}_sorted` : language;

    const resolvePending = (key: string) => {
      const resolvers = pendingResolversRef.current.get(key);
      if (resolvers) {
        pendingResolversRef.current.delete(key);
        resolvers.forEach((fn) => fn());
      }
    };

    if (enableCaching && cacheRef.current.has(cacheKey)) {
      setTranslations(cacheRef.current.get(cacheKey)!);
      setLoading(false);
      setError(null);
      resolvePending(cacheKey);
      return;
    }

    if (isLocalOnly) {
      const localData = resolveLocalTranslations(
        resolvedLocalModules,
        language,
        moduleNames,
        defaultLanguage
      );
      if (enableCaching) cacheRef.current.set(cacheKey, localData);
      setTranslations(localData);
      setLoading(false);
      setError(null);
      resolvePending(cacheKey);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);

      try {
        let data: TranslationDictionary;

        if (customLoader) {
          data = await customLoader({
            lang: language,
            modules: moduleNames,
            sort,
            signal: controller.signal,
          });
        } else if (sort) {
          const list =
            moduleNames.length > 0
              ? moduleNames
              : Object.keys(resolvedLocalModules ?? {});

          const results = await Promise.all(
            list.map(async (mod) => {
              const endpoint = `${apiEndpoint}/${mod}?lang=${encodeURIComponent(language)}`;
              try {
                const res = await fetch(endpoint, { signal: controller.signal });
                if (!res.ok) throw new Error(`Failed to fetch ${mod} (${res.status})`);
                const json = (await res.json()) as TranslationDictionary;
                return { mod, json };
              } catch (err) {
                if (controller.signal.aborted) throw err;
                const localFallback =
                  resolvedLocalModules?.[mod]?.[language] ??
                  resolvedLocalModules?.[mod]?.[defaultLanguage] ??
                  {};
                return { mod, json: localFallback };
              }
            })
          );

          data = results.reduce<TranslationDictionary>((acc, { mod, json }) => {
            acc[mod] = json;
            return acc;
          }, {});
        } else {
          try {
            const res = await fetch(
              `${apiEndpoint}?lang=${encodeURIComponent(language)}`,
              { signal: controller.signal }
            );
            if (!res.ok) throw new Error(`Failed to fetch translations (${res.status})`);
            data = (await res.json()) as TranslationDictionary;
          } catch (err) {
            if (controller.signal.aborted) throw err;
            data = resolveLocalTranslations(
              resolvedLocalModules,
              language,
              moduleNames,
              defaultLanguage
            );
          }
        }

        if (cancelled) return;
        if (enableCaching) cacheRef.current.set(cacheKey, data);
        setTranslations(data);
      } catch (err) {
        if (cancelled || controller.signal.aborted) return;
        const message = err instanceof Error ? err.message : String(err);
        setError(message);
      } finally {
        if (!cancelled) {
          setLoading(false);
          resolvePending(cacheKey);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    language,
    apiEndpoint,
    customLoader,
    isLocalOnly,
    sort,
    moduleNames,
    resolvedLocalModules,
    defaultLanguage,
    enableCaching,
  ]);

  const changeLanguage = useCallback(
    async (newLang: string): Promise<void> => {
      if (persistence === "cookie" || persistence === "both") {
        safeCookieStorage.set(cookieName, newLang, cookieOptions);
      }
      if (persistence === "localStorage" || persistence === "both") {
        safeLocalStorage.set(storageKey, newLang);
      }

      if (newLang === language) return;

      const cacheKey = sort ? `${newLang}_sorted` : newLang;
      const alreadyCached =
        isLocalOnly || (enableCaching && cacheRef.current.has(cacheKey));

      if (alreadyCached) {
        setLanguageState(newLang);
        return;
      }

      await new Promise<void>((resolve) => {
        const list = pendingResolversRef.current.get(cacheKey) ?? [];
        list.push(resolve);
        pendingResolversRef.current.set(cacheKey, list);
        setLanguageState(newLang);
      });
    },
    [
      persistence,
      cookieName,
      cookieOptions,
      storageKey,
      language,
      sort,
      isLocalOnly,
      enableCaching,
    ]
  );

  const t = useCallback<TranslateFn>(
    (key, params, moduleName = null) =>
      translate(translations, key, params, moduleName, sort),
    [translations, sort]
  );

  const isRTL = useMemo(
    () => isRTLLanguage(language, rtlLanguages),
    [language, rtlLanguages]
  );

  const dir: "rtl" | "ltr" = isRTL ? "rtl" : "ltr";

  const value = useMemo<TranslationContextValue>(
    () => ({
      translations,
      lang: language,
      language,
      changeLanguage,
      setLanguage: changeLanguage,
      loading,
      isLoading: loading,
      error,
      t,
      isRTL,
      dir,
      availableLanguages,
      languageNames,
    }),
    [
      translations,
      language,
      changeLanguage,
      loading,
      error,
      t,
      isRTL,
      dir,
      availableLanguages,
      languageNames,
    ]
  );

  return (
    <TranslationContext.Provider value={value}>
      {loading && fallback !== undefined ? fallback : children}
    </TranslationContext.Provider>
  );
}

export function useTranslation(): TranslationContextValue {
  const context = useContext(TranslationContext);
  if (!context) {
    throw new Error("useTranslation must be used within TranslationProvider");
  }
  return context;
}
