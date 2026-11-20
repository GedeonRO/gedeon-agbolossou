export const locales = ["fr", "en"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "fr";

// Remembers the language picked with the switcher, read by the proxy.
export const LOCALE_COOKIE = "NEXT_LOCALE";

export const hasLocale = (value: string): value is Locale =>
  (locales as readonly string[]).includes(value);

// A piece of content written in every supported language.
export type Localized<T = string> = Record<Locale, T>;
