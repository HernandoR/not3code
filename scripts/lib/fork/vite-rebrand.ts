// Fork-owned: rewrites "T3 Code" at build time so upstream's copy stays untouched in git.
// i18n keys hash the English source, so rebranded strings show English in other locales.

import { rebrandText } from "./brand.ts";

const SOURCE_FILE = /\.(?:[cm]?[jt]sx?|json|html)$/;

/** Never rewrite third-party code, and never rewrite the fork's own attribution text. */
function shouldTransform(id: string): boolean {
  const path = id.split("?", 1)[0] ?? id;
  return (
    SOURCE_FILE.test(path) &&
    !path.includes("/node_modules/") &&
    !path.includes("/fork/") &&
    !path.includes("\0")
  );
}

export function forkRebrandPlugin() {
  return {
    name: "fork:rebrand",
    enforce: "pre" as const,
    transform(code: string, id: string) {
      if (!shouldTransform(id) || !code.includes("T3 Code")) return null;
      return { code: rebrandText(code), map: null };
    },
    transformIndexHtml(html: string) {
      return rebrandText(html);
    },
  };
}
