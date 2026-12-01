// Fork-owned. Upstream never touches this directory, so edits here never conflict on sync.
//
// Everything the fork calls itself lives here. Upstream files reach it through `FORK(brand)`
// hooks (see fork/README.md); change the brand by editing this file only.

export const FORK_BRAND = {
  /** Product name shown to people. */
  name: "Not3 Code",
  /** Short name for tight spaces (dock, tray, mobile title). */
  shortName: "Not3",
  /** Reverse-DNS id. Differs from upstream's so an official install and this fork never collide. */
  appId: "io.github.hernandor.not3code",
  /** Linux executable / desktop-entry name. */
  executableName: "not3code",
  /** WM_CLASS on Linux. */
  startupWmClass: "io.github.hernandor.Not3Code",
  repositoryUrl: "https://github.com/HernandoR/t3code",
  upstream: {
    name: "T3 Code",
    owner: "T3 Tools, Inc.",
    repositoryUrl: "https://github.com/pingdotgg/t3code",
  },
} as const;

/**
 * The upstream product name as it appears in user-facing copy. Matched case-sensitively, so the
 * fork's own name ("Not3 Code", lowercase "t3") is never rewritten twice.
 */
const UPSTREAM_PRODUCT_NAME = /\bT3 Code\b/g;

/** Rewrites upstream's product name in user-facing copy to the fork's. */
export function rebrandText(text: string): string {
  return text.replace(UPSTREAM_PRODUCT_NAME, FORK_BRAND.name);
}

/** {@link rebrandText} over every string in a JSON-like value (plain objects and arrays). */
export function rebrandDeep<T>(value: T): T {
  if (typeof value === "string") return rebrandText(value) as T;
  if (Array.isArray(value)) return value.map(rebrandDeep) as T;
  if (
    value !== null &&
    typeof value === "object" &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, rebrandDeep(entry)]),
    ) as T;
  }
  return value;
}
