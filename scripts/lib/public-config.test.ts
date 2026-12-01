// @effect-diagnostics nodeBuiltinImport:off - Tests exercise root env file precedence directly.
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import { afterEach, describe, expect, it } from "vite-plus/test";

import { CLOUD_PUBLIC_ENV_KEYS } from "./fork/offline.ts";
import { loadRepoEnv } from "./public-config.ts";

const temporaryDirectories: string[] = [];

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    NodeFS.rmSync(directory, { recursive: true, force: true });
  }
});

// FORK(no-relay): upstream checked that these keys pass through; the fork drops all of them.
describe("loadRepoEnv", () => {
  it("drops every hosted relay, Clerk and collector key from env files and the shell", () => {
    const repoRoot = makeTemporaryDirectory();
    const assignments = CLOUD_PUBLIC_ENV_KEYS.map((key) => `${key}=from-file`).join("\n");
    NodeFS.writeFileSync(NodePath.join(repoRoot, ".env"), `${assignments}\nKEPT_ROOT=root\n`);
    NodeFS.writeFileSync(
      NodePath.join(repoRoot, ".env.local"),
      `${assignments}\nKEPT_LOCAL=local\n`,
    );
    const baseEnv = Object.fromEntries(CLOUD_PUBLIC_ENV_KEYS.map((key) => [key, "from-shell"]));

    const env = loadRepoEnv({ baseEnv: { ...baseEnv, KEPT_SHELL: "shell" }, repoRoot });

    for (const key of CLOUD_PUBLIC_ENV_KEYS) expect(env[key]).toBeUndefined();
    expect(env).toMatchObject({ KEPT_ROOT: "root", KEPT_LOCAL: "local", KEPT_SHELL: "shell" });
  });
});

function makeTemporaryDirectory() {
  const directory = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "t3code-public-config-"));
  temporaryDirectories.push(directory);
  return directory;
}
