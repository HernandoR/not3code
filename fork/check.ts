#!/usr/bin/env node
// Fork-owned: fails when an upstream merge undid the fork (lost hook, removed path back, upload host).
// HOOKS counts the `FORK(<kind>)` comments each upstream file must keep; update it with the hook.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

const ROOT = NodePath.resolve(import.meta.dirname, "..");

const HOOKS: Readonly<Record<string, number>> = {
  // no-relay / no-telemetry
  "scripts/lib/public-config.ts": 2,
  "scripts/lib/public-config.test.ts": 1,
  "apps/server/src/cloud/publicConfig.ts": 4,
  "apps/server/src/cloud/relayTracing.ts": 1,
  "apps/server/src/server.ts": 2,
  "apps/mobile/app.config.ts": 1,
  "knip.jsonc": 2,
  "packages/shared/src/dpop.ts": 1,
  "packages/shared/src/relayJwt.ts": 1,
  "pnpm-workspace.yaml": 1,
  // brand: build plugin, installer, wordmark
  "apps/web/vite.config.ts": 2,
  "apps/web/tsconfig.json": 1,
  "apps/server/vite.config.ts": 2,
  "apps/desktop/vite.config.ts": 4,
  "apps/web/src/components/T3Wordmark.tsx": 1,
  "apps/mobile/src/components/T3Wordmark.tsx": 1,
  // brand: update source, link scheme, Electron profile
  "packages/shared/src/cliRelease.ts": 1,
  "apps/desktop/src/electron/ElectronProtocol.ts": 1,
  "apps/desktop/scripts/electron-launcher.mjs": 1,
  "apps/server/src/httpCors.ts": 1,
  "packages/shared/src/codexAuthHandoff.ts": 1,
  "packages/shared/src/providerAuthReturnUrl.ts": 1,
  "apps/desktop/src/app/DesktopUserData.ts": 1,
  "apps/desktop/src/app/DesktopEarlyElectronStartup.ts": 1,
  "apps/desktop/src/app/DesktopEnvironment.ts": 1,
  // brand: release links, primary color
  "apps/web/src/components/desktopUpdate.logic.ts": 1,
  "apps/desktop/src/app/DesktopStartupRecovery.ts": 1,
  "apps/web/src/branding.ts": 1,
  "apps/web/src/lib/bootError.ts": 1,
  "apps/web/src/index.css": 1,
  // brand: other projects' names ("T3 Chat" theme)
  "packages/shared/src/themePalettes.ts": 1,
  // brand: the CLI executable and command are `not3` (CLI_COMMAND_NAME in cliRelease.ts)
  "packages/ssh/src/tunnel.ts": 1,
  "apps/server/src/binCli.ts": 1,
  "apps/server/src/serviceLauncher.ts": 1,
  "apps/server/src/cloud/pinnedRuntime.ts": 1,
  "apps/server/src/cloud/serviceLauncherClient.ts": 1,
  "apps/server/src/cli/install.ts": 1,
  "apps/server/src/cli/update.ts": 1,
  "apps/server/src/cli/invocation.ts": 1,
  "apps/desktop/src/app/DesktopCliCommand.ts": 1,
  "apps/desktop/src/app/DesktopCliShim.ts": 1,
  "apps/desktop/src/backend/DesktopBackendConfiguration.ts": 1,
  "apps/desktop/src/wsl/DesktopWslEnvironment.ts": 1,
  "scripts/build-cli-archive.ts": 1,
  "scripts/build-desktop-artifact.ts": 10,
  "scripts/smoke-cli-archive.ts": 1,
  "scripts/release-smoke.ts": 2,
  "apps/web/src/components/mcp/mcpApps.ts": 1,
  ".github/workflows/release-desktop.yml": 2,
  // ci: GitHub-hosted runners instead of Blacksmith
  ".github/workflows/ci.yml": 2,
  ".github/workflows/mobile-fingerprint-check.yml": 1,
  // locales
  "apps/web/src/i18n/locales.ts": 1,
  "apps/mobile/src/i18n/locales.ts": 1,
  "apps/desktop/src/i18n/messages.ts": 1,
  // upstream tests updated for the fork's values
  "packages/shared/src/providerAuthReturnUrl.test.ts": 1,
  "apps/desktop/src/app/DesktopClerk.test.ts": 1,
  "apps/desktop/src/app/DesktopUserData.test.ts": 1,
  "scripts/build-desktop-artifact.test.ts": 4,
  // tests for the `not3` executable name
  "apps/desktop/src/app/DesktopCliCommand.test.ts": 1,
  "apps/desktop/src/backend/DesktopBackendConfiguration.test.ts": 1,
  "apps/desktop/src/wsl/DesktopWslEnvironment.test.ts": 1,
  "apps/server/src/cli/install.test.ts": 1,
  "apps/server/src/cli/invocation.test.ts": 1,
  "apps/server/src/cli/pair.test.ts": 1,
  "apps/server/src/cli/uninstall.test.ts": 1,
  "apps/server/src/cli/up.test.ts": 1,
  "apps/server/src/cli/update.test.ts": 1,
  "apps/server/src/cloud/bootService.test.ts": 1,
  "apps/server/src/cloud/pinnedRuntime.test.ts": 1,
  "apps/server/src/cloud/selfUpdate.test.ts": 1,
  "apps/server/src/cloud/serviceLauncherClient.test.ts": 1,
  "apps/server/src/serviceLauncher.test.ts": 1,
  "packages/ssh/src/launcherTestHarness.ts": 1,
  "packages/ssh/src/tunnel.test.ts": 1,
  "apps/web/src/i18n/locales.test.ts": 1,
  "apps/web/src/components/desktopUpdate.logic.test.ts": 1,
  "apps/desktop/src/app/DesktopAppIdentity.test.ts": 1,
  "apps/desktop/src/app/DesktopLifecycle.test.ts": 1,
  "apps/desktop/src/app/DesktopLinuxUrlHandler.test.ts": 1,
  "apps/desktop/src/app/DesktopPreReadyPlatform.test.ts": 1,
  "apps/mobile/src/features/settings/environment-maintenance.test.ts": 1,
  "apps/server/src/auth/EnvironmentAuth.test.ts": 1,
  "apps/server/src/cloud/CliTokenManager.test.ts": 1,
  "apps/server/src/cloud/CloudLink.lifecycle.test.ts": 1,
  // tests moved off locales the fork does not ship
  "apps/mobile/src/features/threads/customSnoozeDate.test.ts": 1,
  "apps/web/src/components/chat/TerminalContextInlineChip.browser.test.tsx": 1,
  "apps/web/src/components/pullRequest/PullRequestLinkPreview.browser.test.tsx": 1,
  "apps/web/src/lib/resourceTelemetryState.browser.test.tsx": 1,
};

/** Facts a hook count alone cannot show. Each is [file, must-include, must-not-include?]. */
const ASSERTIONS: ReadonlyArray<readonly [string, string, string?]> = [
  ["apps/server/src/server.ts", "Layer.provideMerge(NoTelemetry.layer)", "AnalyticsService.layer"],
  ["apps/server/src/cloud/publicConfig.ts", "export const hasCloudPublicConfig: boolean = false;"],
  [
    "apps/server/src/cloud/publicConfig.ts",
    "export const relayUrlConfig = forkRelayRemoved<string>();",
  ],
  ["apps/desktop/package.json", '"productName": "Not3 Code (Beta)"'],
  ["README.md", "unofficial community fork"],
  ["packages/shared/src/cliRelease.ts", 'const CLI_RELEASE_REPOSITORY = "HernandoR/not3code";'],
  ["packages/shared/src/cliRelease.ts", 'export const CLI_COMMAND_NAME = "not3";'],
  // The boot error page cannot import cliRelease (no runtime imports before the app loads).
  ["apps/web/src/lib/bootError.ts", '"https://github.com/HernandoR/not3code/releases/latest"'],
  // The standalone service launcher cannot import CLI_COMMAND_NAME; it must match it.
  ["apps/server/src/serviceLauncher.ts", '"not3.exe" : "not3"'],
  ["apps/desktop/src/electron/ElectronProtocol.ts", 'DESKTOP_PRODUCTION_SCHEME = "not3code";'],
  ["apps/server/src/httpCors.ts", '"not3code://app"'],
  // Runtime ids must match the installer's (scripts/lib/fork/brand.ts appId / linuxDesktopName).
  ["apps/desktop/src/app/DesktopEnvironment.ts", '"io.github.hernandor.not3code"'],
  ["apps/desktop/src/app/DesktopEarlyElectronStartup.ts", '"io.github.hernandor.Not3Code.desktop"'],
  // The fork has no Blacksmith runners: jobs on its labels queue forever.
  [".github/workflows/ci.yml", "runs-on: ubuntu-24.04", "runs-on: blacksmith"],
  [
    ".github/workflows/mobile-fingerprint-check.yml",
    "runs-on: ubuntu-24.04",
    "runs-on: blacksmith",
  ],
  // macOS jobs run on the owner's self-hosted Mac; runs the owner did not start need approval.
  [".github/workflows/ci.yml", "&& 'macos-self-hosted' || '' }}"],
  [".github/workflows/fork-release.yml", "&& 'macos-self-hosted' || '' }}"],
  // Icons and DMG art come from scripts/fork-export-icons.ts; rerun it when this fails.
  ["apps/desktop/resources/dmg/dmg-background-latest.svg", "Not3 Code", "M33.4509"],
];

/** Hosts that receive product data. Only these files may name them, and none of them is wired up. */
const UPLOAD_HOSTS = ["ingest.t3.codes", "api.axiom.co"];
const UPLOAD_HOST_ALLOWED = new Set([
  // Upstream's analytics service: kept so its tests run, never provided (server.ts uses NoTelemetry).
  "apps/server/src/telemetry/AnalyticsService.ts",
]);
const SCANNED_DIRS = ["apps", "packages", "scripts"];
const SCANNED_FILE = /\.(?:[cm]?[jt]sx?|json)$/;
const SKIPPED_FILE =
  /\.(?:test|spec)\.[cm]?[jt]sx?$|\/(?:node_modules|dist|dist-electron|\.turbo)\//;

const failures: string[] = [];
const read = (file: string) => NodeFS.readFileSync(NodePath.join(ROOT, file), "utf8");

for (const [file, expected] of Object.entries(HOOKS)) {
  if (!NodeFS.existsSync(NodePath.join(ROOT, file))) {
    failures.push(`${file}: missing (upstream moved or deleted it; re-home its FORK hooks)`);
    continue;
  }
  const found = read(file).split("FORK(").length - 1;
  if (found !== expected) failures.push(`${file}: ${found} FORK hooks, expected ${expected}`);
}

for (const [file, mustInclude, mustNotInclude] of ASSERTIONS) {
  const text = NodeFS.existsSync(NodePath.join(ROOT, file)) ? read(file) : "";
  if (!text.includes(mustInclude)) failures.push(`${file}: lost \`${mustInclude}\``);
  if (mustNotInclude && text.includes(mustNotInclude)) {
    failures.push(`${file}: upstream reintroduced \`${mustNotInclude}\``);
  }
}

for (const line of read("fork/removed-paths.txt").split("\n")) {
  const path = line.trim();
  if (path === "" || path.startsWith("#")) continue;
  if (NodeFS.existsSync(NodePath.join(ROOT, path))) failures.push(`${path}: removed path is back`);
}

const walk = (dir: string): string[] =>
  NodeFS.readdirSync(NodePath.join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const rel = `${dir}/${entry.name}`;
    if (SKIPPED_FILE.test(`${rel}/`) || SKIPPED_FILE.test(rel)) return [];
    if (entry.isDirectory()) return walk(rel);
    return SCANNED_FILE.test(entry.name) ? [rel] : [];
  });

for (const file of SCANNED_DIRS.flatMap(walk)) {
  if (UPLOAD_HOST_ALLOWED.has(file)) continue;
  const text = read(file);
  for (const host of UPLOAD_HOSTS) {
    if (text.includes(host)) failures.push(`${file}: names upload host ${host}`);
  }
}

if (failures.length > 0) {
  console.error(`fork/check: ${failures.length} problem(s)\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
console.log("fork/check: ok");
