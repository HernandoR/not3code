// Fork-owned: rewrites "T3 Code" and the `~/.t3` data folder at build time, so upstream's ~1,100
// strings and ~40 home paths stay untouched in git. Catalogs are keyed by a hash of the English
// source, so rewritten strings get re-keyed translations too (rekeyCatalog).
// @effect-diagnostics nodeBuiltinImport:off - Build plugin, no Effect runtime.
import * as NodeFS from "node:fs";
import * as NodeModule from "node:module";
import * as NodePath from "node:path";

import { rebrandText, rehomeText } from "./brand.ts";

const SOURCE_FILE = /\.(?:[cm]?[jt]sx?|json|html)$/;
const NEEDS_REWRITE = /T3[ -][A-Za-z]|\.t3\b/;
const CATALOG_FILE = /\/i18n\/translations\/[^/]+\.json$/;

type HashMessage = (message: string, options: { readonly $format: "ICU" }) => string;

const rewrite = (text: string) => rehomeText(rebrandText(text));

/** Never rewrite third-party code or the fork's own modules. */
function shouldTransform(path: string): boolean {
  return (
    SOURCE_FILE.test(path) &&
    !path.includes("/node_modules/") &&
    !path.includes("/fork/") &&
    !path.includes("\0")
  );
}

/** The hash GT keys catalogs with, resolved from the app being built (web gets it via gt-react). */
function loadHashMessage(fromFile: string): HashMessage {
  const require = NodeModule.createRequire(fromFile);
  try {
    return require("gt-i18n/internal").hashMessage;
  } catch {
    return NodeModule.createRequire(require.resolve("gt-react"))("gt-i18n/internal").hashMessage;
  }
}

/**
 * Adds an entry under the rewritten source's hash for every catalog entry whose English source
 * gets rewritten. Entries whose key is not a plain hash of the source (messages with a context)
 * cannot be re-keyed, and those few show the rewritten English instead.
 */
function rekeyCatalog(code: string, path: string): string {
  const english: Record<string, unknown> = JSON.parse(
    NodeFS.readFileSync(NodePath.join(NodePath.dirname(path), "en.json"), "utf8"),
  );
  const catalog: Record<string, unknown> = JSON.parse(code);
  const hashMessage = loadHashMessage(path);
  for (const [key, source] of Object.entries(english)) {
    // JSX (<T>) entries are structured, not strings; they keep upstream's text.
    const value = catalog[key];
    if (typeof source !== "string" || typeof value !== "string") continue;
    const rewritten = rewrite(source);
    if (rewritten === source) continue;
    if (hashMessage(source, { $format: "ICU" }) !== key) continue;
    catalog[hashMessage(rewritten, { $format: "ICU" })] = rewrite(value);
  }
  return JSON.stringify(catalog);
}

export function forkRebrandPlugin() {
  return {
    name: "fork:rebrand",
    enforce: "pre" as const,
    transform(code: string, id: string) {
      const path = id.split("?", 1)[0] ?? id;
      if (!shouldTransform(path)) return null;
      if (CATALOG_FILE.test(path)) return { code: rekeyCatalog(code, path), map: null };
      if (!NEEDS_REWRITE.test(code)) return null;
      const rewritten = rewrite(code);
      return rewritten === code ? null : { code: rewritten, map: null };
    },
    transformIndexHtml(html: string) {
      return rebrandText(html);
    },
  };
}
