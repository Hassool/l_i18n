import { describe, expect, it, vi } from "vitest";
import {
  buildModuleConfig,
  createTranslator,
  deepEqual,
  deepMerge,
  getDirection,
  getLanguageFromCookies,
  getTranslations,
  isObject,
  isRTLLanguage,
  parseCookieHeader,
  serializeLanguageCookie,
  translate,
} from "../src/server";

describe("utils", () => {
  it("isObject distinguishes plain objects from arrays/null/primitives", () => {
    expect(isObject({})).toBe(true);
    expect(isObject({ a: 1 })).toBe(true);
    expect(isObject([])).toBe(false);
    expect(isObject(null)).toBe(false);
    expect(isObject("str")).toBe(false);
  });

  it("deepEqual compares nested objects regardless of key order", () => {
    expect(deepEqual({ a: 1, b: { c: 2, d: 3 } }, { b: { d: 3, c: 2 }, a: 1 })).toBe(true);
    expect(deepEqual({ a: 1 }, { a: 2 })).toBe(false);
    expect(deepEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false);
  });

  it("deepMerge merges nested objects without mutating base", () => {
    const base = { title: "Hello", nested: { a: "1", b: "2" } };
    const override = { nested: { b: "B" } };
    const merged = deepMerge(base, override);

    expect(merged).toEqual({ title: "Hello", nested: { a: "1", b: "B" } });
    expect(base.nested.b).toBe("2");
  });
});

describe("buildModuleConfig", () => {
  it("fills missing keys from English fallback", () => {
    const modules = buildModuleConfig({
      home: {
        en: { title: "Welcome", subtitle: "Subtitle" },
        ar: { title: "أهلاً" },
      },
    });

    expect(modules.home?.ar).toEqual({
      title: "أهلاً",
      subtitle: "Subtitle",
    });
  });
});

describe("translate & createTranslator", () => {
  const dict = {
    home: {
      title: "Hello {name}!",
      nested: { label: "Save" },
    },
  };

  it("translates nested keys and interpolates params", () => {
    expect(translate(dict, "home.title", { name: "Yacine" })).toBe("Hello Yacine!");
    expect(translate(dict, "home.nested.label")).toBe("Save");
  });

  it("returns fallback string when key is missing (fixes v1 bug)", () => {
    expect(translate(dict, "missing.key", "Default Text")).toBe("Default Text");
    expect(translate(dict, "home.missing", "Fallback")).toBe("Fallback");
  });

  it("returns key itself when missing and no fallback string is given", () => {
    expect(translate(dict, "missing.key")).toBe("missing.key");
  });

  it("keeps placeholder if param is missing", () => {
    expect(translate(dict, "home.title", {})).toBe("Hello {name}!");
  });

  it("supports RTL detection and module-scoped lookup", () => {
    const { t, isRTL, dir } = createTranslator(dict, {
      lang: "ar-DZ",
      sort: true,
    });
    expect(isRTL).toBe(true);
    expect(dir).toBe("rtl");
    expect(t("title", { name: "Ali" }, "home")).toBe("Hello Ali!");
    expect(getDirection("en")).toBe("ltr");
    expect(isRTLLanguage("he")).toBe(true);
  });
});

describe("cookies & server helpers", () => {
  const config = {
    AVAILABLE_LANGUAGES: ["en", "ar", "fr"],
    DEFAULT_LANGUAGE: "en",
    COOKIE_NAME: "site_lang",
  };

  it("parses and serializes cookies", () => {
    expect(parseCookieHeader("a=1; site_lang=ar; b=hello%20world")).toEqual({
      a: "1",
      site_lang: "ar",
      b: "hello world",
    });

    const cookie = serializeLanguageCookie("site_lang", "ar", {
      path: "/",
      maxAge: 3600,
      sameSite: "lax",
      secure: false,
    });
    expect(cookie).toContain("site_lang=ar");
    expect(cookie).toContain("Path=/");
    expect(cookie).toContain("Max-Age=3600");
    expect(cookie).toContain("SameSite=lax");
  });

  it("reads language from raw header, Headers, or Next.js cookies() store", () => {
    expect(getLanguageFromCookies("site_lang=fr", config)).toBe("fr");
    expect(getLanguageFromCookies(new Headers({ cookie: "site_lang=ar" }), config)).toBe("ar");
    expect(
      getLanguageFromCookies({ get: (name) => (name === "site_lang" ? { value: "fr" } : undefined) }, config)
    ).toBe("fr");
    // Falls back for unknown language
    expect(getLanguageFromCookies("site_lang=de", config)).toBe("en");
  });

  it("getTranslations resolves local modules on the server", async () => {
    const localModules = buildModuleConfig({
      common: {
        en: { greeting: "Hello {name}" },
        ar: { greeting: "مرحباً {name}" },
      },
    });

    const result = await getTranslations({
      lang: "ar",
      config,
      localModules,
    });

    expect(result.lang).toBe("ar");
    expect(result.isRTL).toBe(true);
    expect(result.dir).toBe("rtl");
    expect(result.t("common.greeting", { name: "Yacine" })).toBe("مرحباً Yacine");
  });

  it("getTranslations supports custom loader", async () => {
    const loader = vi.fn(async ({ lang }) => ({
      hero: { title: lang === "fr" ? "Bonjour" : "Hello" },
    }));

    const result = await getTranslations({
      lang: "fr",
      config: { ...config, loader },
    });

    expect(loader).toHaveBeenCalledTimes(1);
    expect(result.t("hero.title")).toBe("Bonjour");
  });
});
