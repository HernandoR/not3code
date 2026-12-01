import { gtFallback } from "gt-react";
import { describe, expect, it } from "vite-plus/test";

import { resolveWebLocaleSelection } from "./locales";
import ru from "./translations/ru.json";

// FORK(locales): the fork ships English and Simplified Chinese only, so cases use zh.
describe("resolveWebLocaleSelection", () => {
  it.each([
    ["system", ["en-GB"], "en", undefined],
    ["system", ["zh-TW", "en-GB"], "en", undefined],
    ["en", ["en-GB"], "en", undefined],
    ["en", ["de-DE"], "en", "en"],
    ["zh", ["en-US"], "zh", "zh"],
  ] as const)("%s with browser languages %j", (language, browserLocales, catalog, formatting) => {
    expect(resolveWebLocaleSelection(language, browserLocales)).toEqual({
      catalogLocale: catalog,
      formattingLocale: formatting,
    });
  });

  it("system follows the desktop OS languages over the pinned browser list", () => {
    const pinned = ["en-US", "zh-CN", "zh"];
    expect(resolveWebLocaleSelection("system", pinned, ["zh-CN", "zh"])).toEqual({
      catalogLocale: "zh",
      formattingLocale: undefined,
    });
    expect(resolveWebLocaleSelection("system", pinned, [])).toEqual({
      catalogLocale: "en",
      formattingLocale: undefined,
    });
    expect(resolveWebLocaleSelection("zh", pinned, ["en-GB"])).toEqual({
      catalogLocale: "zh",
      formattingLocale: "zh",
    });
  });
});

describe("ru catalog", () => {
  it.each([
    [
      1,
      "Промпт восстановлен или удалён до сохранения 1 изображения. Прикрепите его снова, если оно ещё нужно.",
    ],
    [
      21,
      "Промпт восстановлен или удалён до сохранения 21 изображения. Прикрепите их снова, если они ещё нужны.",
    ],
  ])("asks to reattach the stash images that did not save (%i)", (count, expected) => {
    expect(gtFallback(ru["7a4f60ec9438cac3"], { count, $locale: "ru" })).toBe(expected);
  });
});
