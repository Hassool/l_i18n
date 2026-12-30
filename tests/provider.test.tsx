import "@testing-library/jest-dom/vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TranslationProvider, useTranslation } from "../src/client";
import { buildModuleConfig } from "../src/core/buildConfig";
import type { TranslationConfig } from "../src/types";

const localModules = buildModuleConfig({
  home: {
    en: { title: "Welcome {name}", onlyEn: "English only" },
    ar: { title: "أهلاً {name}" },
  },
});

const baseConfig: TranslationConfig = {
  AVAILABLE_LANGUAGES: ["en", "ar", "fr"],
  DEFAULT_LANGUAGE: "en",
  RTL_LANGUAGES: ["ar"],
  ENABLE_CACHING: true,
  COOKIE_NAME: "app_language",
  STORAGE_KEY: "app_language",
};

function Consumer() {
  const { t, lang, isRTL, dir, loading, changeLanguage } = useTranslation();
  return (
    <div>
      <span data-testid="lang">{lang}</span>
      <span data-testid="rtl">{String(isRTL)}</span>
      <span data-testid="dir">{dir}</span>
      <span data-testid="loading">{String(loading)}</span>
      <h1 data-testid="title">{t("home.title", { name: "Yacine" })}</h1>
      <p data-testid="fallback">{t("home.missing", "Fallback text")}</p>
      <p data-testid="only-en">{t("home.onlyEn")}</p>
      <button onClick={() => void changeLanguage("ar")}>Switch AR</button>
      <button onClick={() => void changeLanguage("en")}>Switch EN</button>
    </div>
  );
}

describe("TranslationProvider", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.cookie = "app_language=; Path=/; Max-Age=0";
    document.documentElement.removeAttribute("lang");
    document.documentElement.removeAttribute("dir");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders immediately in local-only mode using localModules prop", () => {
    render(
      <TranslationProvider config={baseConfig} localModules={localModules}>
        <Consumer />
      </TranslationProvider>
    );

    expect(screen.getByTestId("loading")).toHaveTextContent("false");
    expect(screen.getByTestId("lang")).toHaveTextContent("en");
    expect(screen.getByTestId("title")).toHaveTextContent("Welcome Yacine");
    expect(screen.getByTestId("fallback")).toHaveTextContent("Fallback text");
  });

  it("switches language, toggles RTL, and persists cookie + localStorage", async () => {
    render(
      <TranslationProvider config={baseConfig} localModules={localModules}>
        <Consumer />
      </TranslationProvider>
    );

    await act(async () => {
      fireEvent.click(screen.getByText("Switch AR"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("lang")).toHaveTextContent("ar");
    });

    expect(screen.getByTestId("rtl")).toHaveTextContent("true");
    expect(screen.getByTestId("dir")).toHaveTextContent("rtl");
    expect(screen.getByTestId("title")).toHaveTextContent("أهلاً Yacine");
    expect(screen.getByTestId("only-en")).toHaveTextContent("English only");
    expect(document.documentElement.getAttribute("lang")).toBe("ar");
    expect(document.documentElement.getAttribute("dir")).toBe("rtl");
    expect(window.localStorage.getItem("app_language")).toBe("ar");
    expect(document.cookie).toContain("app_language=ar");
  });

  it("renders initialTranslations from server immediately with zero loader flash", () => {
    render(
      <TranslationProvider
        config={{ ...baseConfig, API_ENDPOINT: "/api/translations" }}
        initialLanguage="ar"
        initialTranslations={{ home: { title: "مرحباً {name}" } }}
        fallback={<div data-testid="loader">Loading...</div>}
      >
        <Consumer />
      </TranslationProvider>
    );

    expect(screen.queryByTestId("loader")).not.toBeInTheDocument();
    expect(screen.getByTestId("lang")).toHaveTextContent("ar");
    expect(screen.getByTestId("title")).toHaveTextContent("مرحباً Yacine");
  });

  it("respects ENABLE_CACHING = true (does not refetch cached language)", async () => {
    const loader = vi.fn(async ({ lang }) => ({
      home: { title: lang === "ar" ? "أهلاً {name}" : "Welcome {name}" },
    }));

    render(
      <TranslationProvider config={{ ...baseConfig, ENABLE_CACHING: true, loader }}>
        <Consumer />
      </TranslationProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("title")).toHaveTextContent("Welcome Yacine");
    });
    expect(loader).toHaveBeenCalledTimes(1);

    await act(async () => {
      fireEvent.click(screen.getByText("Switch AR"));
    });
    await waitFor(() => {
      expect(screen.getByTestId("title")).toHaveTextContent("أهلاً Yacine");
    });
    expect(loader).toHaveBeenCalledTimes(2);

    await act(async () => {
      fireEvent.click(screen.getByText("Switch EN"));
    });
    await waitFor(() => {
      expect(screen.getByTestId("title")).toHaveTextContent("Welcome Yacine");
    });
    // Cached: still 2 calls
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("does not overwrite children with hardcoded loader when fallback is omitted", async () => {
    const loader = vi.fn(
      () => new Promise<{ home: { title: string } }>(() => {})
    );

    render(
      <TranslationProvider config={{ ...baseConfig, loader }}>
        <div data-testid="app-shell">App shell visible</div>
      </TranslationProvider>
    );

    expect(screen.getByTestId("app-shell")).toBeInTheDocument();
  });

  it("does not refetch in a loop when given an inline modules array", async () => {
    const loader = vi.fn(async () => ({ home: { title: "Loaded" } }));

    function Wrapper() {
      return (
        <TranslationProvider
          config={{ ...baseConfig, loader }}
          modules={["home"]}
        >
          <Consumer />
        </TranslationProvider>
      );
    }

    const { rerender } = render(<Wrapper />);
    await waitFor(() => {
      expect(screen.getByTestId("title")).toHaveTextContent("Loaded");
    });

    rerender(<Wrapper />);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("throws when useTranslation is called outside TranslationProvider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Consumer />)).toThrow(
      "useTranslation must be used within TranslationProvider"
    );
    spy.mockRestore();
  });
});
