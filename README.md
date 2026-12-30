# l_i18n

A lightweight, zero-dependency translation engine for **React 18+ (18 & 19)** and **Next.js App Router (14–16)** — written in TypeScript with **Server Component support**, **cookie persistence**, **automatic RTL**, and **instant language switching**.

## ✨ Features

- 🪶 **Zero Dependencies** — Pure TypeScript & React implementation
- 🧩 **Next.js App Router & RSC Ready** — Dedicated `l_i18n/server` and `l_i18n/client` exports
- 🍪 **Cookie + localStorage Persistence** — Server Components read the exact language set on the client
- 💧 **Hydration-Safe** — Deterministic initial render, zero SSR blocking loader, zero mismatch warnings
- ⚡ **Instant Switching** — In-memory caching (respects `ENABLE_CACHING`) and `AbortController` race protection
- 🌐 **RTL Support** — Automatic `dir="rtl"` / `lang` updates (`ar`, `he`, `fa`, `ur` and regional tags like `ar-DZ`)
- 🎯 **Full TypeScript Support** — Dual ESM/CJS builds with generated `.d.ts` / `.d.mts` types

## 📦 Installation

```bash
npm install l_i18n
# or
yarn add l_i18n
```

To generate a starter config (`lt.config.ts` if `tsconfig.json` exists, otherwise `lt.config.js`):

```bash
npx create-lite-translation
```

## 🚀 Quick Start

### 1. Configuration (`lt.config.ts`)

```ts
import type { TranslationConfig } from "l_i18n";

export const TRANSLATION_CONFIG: TranslationConfig = {
  AVAILABLE_LANGUAGES: ["en", "ar", "fr"],
  DEFAULT_LANGUAGE: "en",
  RTL_LANGUAGES: ["ar", "he", "fa", "ur"],
  ENABLE_CACHING: true,
  COOKIE_NAME: "app_language",
  STORAGE_KEY: "app_language",
  PERSISTENCE: "both", // "cookie" | "localStorage" | "both" | "none"
  // API_ENDPOINT: "/api/translations", // Optional remote endpoint
  LANGUAGE_NAMES: {
    en: "English",
    ar: "العربية",
    fr: "Français",
  },
};
```

### 2. Define Translations

```ts
// src/translations/index.ts
import { buildModuleConfig } from "l_i18n/server";

export const modules = buildModuleConfig({
  home: {
    en: {
      title: "Welcome {name}!",
      subtitle: "A minimal and powerful translation engine.",
    },
    ar: {
      title: "أهلاً بك يا {name}!",
      subtitle: "محرك ترجمة بسيط وقوي.",
    },
  },
});
```

### 3. Next.js App Router (Server Component + Cookie)

Keep `<html>` inside your Server Component `app/layout.tsx`, resolve the language from cookies on the server, and pass `initialLanguage` + `initialTranslations` into `<TranslationProvider>`:

```tsx
// app/layout.tsx (Server Component)
import { cookies } from "next/headers";
import { TranslationProvider } from "l_i18n/client";
import { getLanguageFromCookies, getTranslations } from "l_i18n/server";
import { TRANSLATION_CONFIG } from "@/lt.config";
import { modules } from "@/src/translations";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const lang = getLanguageFromCookies(cookieStore, TRANSLATION_CONFIG);

  const { translations, dir } = await getTranslations({
    lang,
    config: TRANSLATION_CONFIG,
    localModules: modules,
  });

  return (
    <html lang={lang} dir={dir}>
      <body>
        <TranslationProvider
          config={TRANSLATION_CONFIG}
          localModules={modules}
          initialLanguage={lang}
          initialTranslations={translations}
        >
          {children}
        </TranslationProvider>
      </body>
    </html>
  );
}
```

### 4. Use in Server Components

```tsx
// app/page.tsx (Server Component)
import { cookies } from "next/headers";
import { getLanguageFromCookies, getTranslations } from "l_i18n/server";
import { TRANSLATION_CONFIG } from "@/lt.config";
import { modules } from "@/src/translations";

export default async function HomePage() {
  const cookieStore = await cookies();
  const lang = getLanguageFromCookies(cookieStore, TRANSLATION_CONFIG);
  const { t } = await getTranslations({
    lang,
    config: TRANSLATION_CONFIG,
    localModules: modules,
  });

  return <h1>{t("home.title", { name: "Yacine" })}</h1>;
}
```

### 5. Use in Client Components

```tsx
"use client";

import { useTranslation } from "l_i18n/client";

export function LanguageSwitcher() {
  const { t, lang, dir, changeLanguage } = useTranslation();

  return (
    <div dir={dir}>
      <p>{t("home.subtitle")}</p>
      <p>{t("home.missing", "Fallback text")}</p>
      <button onClick={() => changeLanguage(lang === "en" ? "ar" : "en")}>
        Switch to {lang === "en" ? "العربية" : "English"}
      </button>
    </div>
  );
}
```

## 📦 Package Exports

| Subpath | Environment | Exports |
|---------|-------------|---------|
| `l_i18n` | Client | `TranslationProvider`, `useTranslation`, plus all core & cookie helpers |
| `l_i18n/client` | Client (`"use client"`) | `TranslationProvider`, `useTranslation` |
| `l_i18n/server` | Server / Node / RSC | `getLanguageFromCookies`, `getTranslations`, `createTranslator`, `buildModuleConfig`, `translate`, `isRTLLanguage`, `getDirection`, `parseCookieHeader`, `serializeLanguageCookie`, `deepMerge`, `deepEqual`, `isObject` |

## 🧠 `t()` Function

```ts
t(key: string, params?: Record<string, string | number | boolean | null | undefined> | string, moduleName?: string | null): string
```

- `t("home.title", { name: "Yacine" })` → interpolation
- `t("missing.key", "Default Text")` → fallback string when key is missing
- `t("title", { name: "Yacine" }, "home")` → module-scoped lookup when `sort` is `true`

## 🛠️ Development

```bash
npm run typecheck
npm run build
npm test
```

## 📄 License

MIT © Hassool
