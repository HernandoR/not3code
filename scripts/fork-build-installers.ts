#!/usr/bin/env node
// Fork-owned: writes the fork's install.sh and install.ps1 from upstream's, so those stay
// untouched in git. fork-release.yml attaches them to every release (CLI_INSTALL_SCRIPT_URL):
//   node scripts/fork-build-installers.ts <out-dir>
// @effect-diagnostics nodeBuiltinImport:off globalConsole:off - Standalone tool, no Effect runtime.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import {
  CLI_COMMAND_NAME,
  CLI_INSTALL_SCRIPT_URL,
  CLI_RELEASE_REPOSITORY,
} from "@t3tools/shared/cliRelease";

import { FORK_BRAND, rebrandText, rehomeText } from "./lib/fork/brand.ts";

export type InstallerName = "install.sh" | "install.ps1";

/** Each must match upstream's script; a miss means upstream changed it and the rewrite needs a look. */
const REWRITES: Readonly<Record<InstallerName, ReadonlyArray<readonly [RegExp, string]>>> = {
  "install.sh": [
    [/https:\/\/t3\.codes\/install\.sh/g, CLI_INSTALL_SCRIPT_URL.posix],
    [/^repo="pingdotgg\/t3code"$/m, `repo="${CLI_RELEASE_REPOSITORY}"`],
    // npm's `t3` package is upstream's, and the fork ships no Intel Mac desktop app.
    [/; use the desktop app or npm"/, `; use the desktop app"`],
    [/Install the desktop app from https:\/\/t3\.codes\/download, or run /, "Run "],
    [/; releases before the self-contained CLI [^"]*"/, `"`],
  ],
  "install.ps1": [
    [/https:\/\/t3\.codes\/install\.ps1/g, CLI_INSTALL_SCRIPT_URL.windows],
    [/^\$repo = "pingdotgg\/t3code"$/m, `$repo = "${CLI_RELEASE_REPOSITORY}"`],
    [/Join-Path \$HOME "\.t3"/, `Join-Path $HOME "${FORK_BRAND.homeDirName}"`],
    [/~\\\.t3\b/, `~\\${FORK_BRAND.homeDirName}`],
    [/; releases before the self-contained CLI [^"]*"/, `"`],
  ],
};

/** Upstream channels the fork's installers must never point at. */
const UPSTREAM_ONLY = [/t3\.codes/, /pingdotgg/, /npm install/];

/** The fork's installer: upstream's with the fork's repository, home, name and `not3` command. */
export function forkInstaller(name: InstallerName, upstreamSource: string): string {
  let source = upstreamSource;
  for (const [pattern, replacement] of REWRITES[name]) {
    if (!pattern.test(source)) {
      throw new Error(
        `${name}: upstream no longer has ${pattern}; update fork-build-installers.ts`,
      );
    }
    pattern.lastIndex = 0;
    source = source.replace(pattern, replacement);
  }
  for (const pattern of UPSTREAM_ONLY) {
    const match = pattern.exec(source);
    if (match) throw new Error(`${name}: still names ${match[0]}; add a rewrite for it`);
  }
  // The command, its executable and archives (`t3`, `t3.exe`, `t3-<version>-...`, printf's
  // `%st3%s`). Identifiers such as `t3_home`, `$t3Home` and T3CODE_* have no word boundary there.
  return rehomeText(rebrandText(source)).replace(/(?<=^|\W|%s)t3\b/gm, CLI_COMMAND_NAME);
}

if (import.meta.main) {
  const outDir = process.argv[2];
  if (!outDir) {
    console.error("usage: node scripts/fork-build-installers.ts <out-dir>");
    process.exit(2);
  }
  NodeFS.mkdirSync(outDir, { recursive: true });
  for (const name of ["install.sh", "install.ps1"] as const) {
    const upstream = NodeFS.readFileSync(NodePath.join(import.meta.dirname, name), "utf8");
    NodeFS.writeFileSync(NodePath.join(outDir, name), forkInstaller(name, upstream), {
      mode: name === "install.sh" ? 0o755 : 0o644,
    });
    console.log(`[fork-installers] wrote ${NodePath.join(outDir, name)}`);
  }
}
