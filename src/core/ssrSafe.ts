import type { CookieInput, CookieOptions } from "../types";

export const isBrowser = typeof window !== "undefined";

export const safeLocalStorage = {
  get(key: string): string | null {
    if (!isBrowser) return null;
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, val: string): void {
    if (!isBrowser) return;
    try {
      window.localStorage.setItem(key, val);
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  },
  remove(key: string): void {
    if (!isBrowser) return;
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore
    }
  },
};

export function parseCookieHeader(
  cookieHeader: string | null | undefined
): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;

  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const rawKey = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!rawKey) continue;
    try {
      cookies[rawKey] = decodeURIComponent(rawVal);
    } catch {
      cookies[rawKey] = rawVal;
    }
  }

  return cookies;
}

export function serializeLanguageCookie(
  name: string,
  value: string,
  options: CookieOptions = {}
): string {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  const path = options.path ?? "/";
  const maxAge = options.maxAge ?? 60 * 60 * 24 * 365;
  const sameSite = options.sameSite ?? "lax";

  parts.push(`Path=${path}`);
  parts.push(`Max-Age=${maxAge}`);
  parts.push(`SameSite=${sameSite}`);

  if (options.domain) {
    parts.push(`Domain=${options.domain}`);
  }

  if (options.secure ?? (isBrowser && window.location.protocol === "https:")) {
    parts.push("Secure");
  }

  return parts.join("; ");
}

export function getCookieFromInput(
  input: CookieInput,
  name: string
): string | null {
  if (!input) return null;

  if (typeof input === "string") {
    return parseCookieHeader(input)[name] ?? null;
  }

  if (typeof Headers !== "undefined" && input instanceof Headers) {
    return parseCookieHeader(input.get("cookie"))[name] ?? null;
  }

  if (typeof input === "object" && "get" in input && typeof input.get === "function") {
    const entry = input.get(name);
    if (typeof entry === "string") return entry;
    return entry?.value ?? null;
  }

  return null;
}

export const safeCookieStorage = {
  get(name: string): string | null {
    if (!isBrowser) return null;
    try {
      return parseCookieHeader(document.cookie)[name] ?? null;
    } catch {
      return null;
    }
  },
  set(name: string, value: string, options?: CookieOptions): void {
    if (!isBrowser) return;
    try {
      document.cookie = serializeLanguageCookie(name, value, options);
    } catch {
      // Ignore cookie write errors
    }
  },
};
