// Fork-owned: everything the fork calls itself. Upstream files reach it through `FORK(brand)`
// hooks and the build plugin (see fork/README.md); change the brand by editing this file only.

export const FORK_BRAND = {
  /** Product name shown to people. */
  name: "Not3 Code",
  /** Desktop link scheme (`not3code://`); upstream's is `t3code`. */
  urlScheme: "not3code",
  /** Data folder under the home directory; upstream's is `.t3`. */
  homeDirName: ".not3",
  /** Electron profile folder under the OS app-data directory; upstream's is `t3code-v2`. */
  desktopProfileDirName: "not3code",
  /** Desktop app id (macOS bundle id, Windows AppUserModelID); upstream's is `com.t3tools.t3code`. */
  appId: "io.github.hernandor.not3code",
  /** Linux WM_CLASS and desktop-entry name; upstream's is `com.t3tools.T3Code`. */
  linuxDesktopName: "io.github.hernandor.Not3Code",
  repositoryUrl: "https://github.com/HernandoR/not3code",
} as const;

/** Case-sensitive, so the fork's own name ("Not3 Code", lowercase "t3") is never rewritten twice. */
const UPSTREAM_PRODUCT_NAME = /\bT3([ -])Code\b/g;
/**
 * "T3" as a name in copy ("T3 home", "T3 server", "the T3 team"). A space never sits inside an
 * identifier, so this only meets strings and comments. "T3 Chat" is another product.
 */
const UPSTREAM_SHORT_NAME = /(?<![\w.$/-])T3(?= (?!Chat\b)[A-Za-z])/g;
const FORK_SHORT_NAME = FORK_BRAND.name.split(" ", 1)[0] ?? FORK_BRAND.name;

/** Rewrites upstream's product name in user-facing copy to the fork's. */
export function rebrandText(text: string): string {
  // Keeps upstream's separator: "T3-Code-x64.AppImage" and German "T3-Code-Server" use a hyphen.
  return text
    .replace(UPSTREAM_PRODUCT_NAME, (_match, separator: string) =>
      FORK_BRAND.name.replace(" ", separator),
    )
    .replace(UPSTREAM_SHORT_NAME, FORK_SHORT_NAME);
}

// The home data folder, only where code names it under a home directory. A repo-relative `.t3/`
// (project config such as `.t3/sparse-checkout`) is left alone, so projects stay compatible.
const HOME_DATA_DIR_IN_SHELL = /(\$HOME|\$\{HOME\}|~)\/\.t3(?=[/"'`\s:;)]|$)/g;
const HOME_DATA_DIR_IN_JOIN = /\b(homedir\(\)|homeDirectory|HomeDirectory|home),(\s*)(["'])\.t3\3/g;
const HOME_WORKTREES_SEGMENT = /\/\.t3\/worktrees\//g;

/** Points upstream's `~/.t3` data folder at the fork's, so the two never share state. */
export function rehomeText(text: string): string {
  const dir = FORK_BRAND.homeDirName;
  return text
    .replace(HOME_DATA_DIR_IN_SHELL, `$1/${dir}`)
    .replace(HOME_DATA_DIR_IN_JOIN, `$1,$2$3${dir}$3`)
    .replace(HOME_WORKTREES_SEGMENT, `/${dir}/worktrees/`);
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
      Object.entries(value).map(([key, entry]) => [
        key,
        // Link-scheme lists (`protocols[].schemes`) name the scheme itself, not copy.
        key === "schemes" && Array.isArray(entry)
          ? entry.map((scheme) => (scheme === "t3code" ? FORK_BRAND.urlScheme : scheme))
          : rebrandDeep(entry),
      ]),
    ) as T;
  }
  return value;
}
