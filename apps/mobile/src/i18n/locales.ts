import gtConfig from "../../gt.config.json";

export const DEFAULT_LOCALE = gtConfig.defaultLocale;
// FORK(locales): English and Simplified Chinese only.
export const SUPPORTED_LOCALES: ReadonlyArray<string> = [
  DEFAULT_LOCALE,
  ...gtConfig.locales.filter((locale) => locale === "zh"),
];
