#!/usr/bin/env node
// Fork-owned: fails when an upstream merge undid the fork (lost hook, removed path back, upload host,
// live upstream source, upstream runner label).
// HOOKS counts the `FORK(<kind>)` comments each upstream file must keep; update it with the hook.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import { checkMigrationCeiling } from "./migration-ceiling.ts";
import { rewriteRunners, workflowFiles } from "./runners.ts";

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
  // no-upstream: nothing upstream publishes changes a running fork build
  "apps/server/src/provider/ModelManifest.ts": 1,
  "apps/server/src/triage/TriageService.ts": 1,
  "apps/server/src/triage/triagePrompt.ts": 1,
  "apps/server/src/ws.ts": 1,
  "apps/server/src/cloud/npmRelease.ts": 1,
  // no-upstream: no pairing credential, prompt or thread link goes to upstream's hosted app
  "apps/web/src/components/settings/pairingUrls.ts": 1,
  "apps/web/src/components/promptLinks/copyPromptLink.ts": 1,
  "packages/shared/src/threadLinks.ts": 2,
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
  "packages/shared/src/providerAuthReturnUrl.ts": 2,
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
  // brand: install instructions name the fork's installer (scripts/fork-build-installers.ts)
  "apps/server/src/cloud/servicePreflight.ts": 1,
  "apps/web/src/components/InstallT3Commands.tsx": 1,
  "apps/server/src/cli/update.ts": 1,
  "apps/server/src/cli/invocation.ts": 1,
  "apps/desktop/src/app/DesktopCliCommand.ts": 1,
  "apps/desktop/src/app/DesktopCliShim.ts": 1,
  "apps/desktop/src/backend/DesktopBackendConfiguration.ts": 1,
  "apps/desktop/src/wsl/DesktopWslEnvironment.ts": 1,
  "scripts/build-cli-archive.ts": 2,
  "scripts/build-desktop-artifact.ts": 10,
  "scripts/smoke-cli-archive.ts": 1,
  "scripts/release-smoke.ts": 2,
  "apps/web/src/components/mcp/mcpApps.ts": 1,
  ".github/workflows/release-desktop.yml": 1,
  // ci: GitHub-hosted runners instead of Blacksmith
  ".github/workflows/ci.yml": 1,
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
  // tests for no-upstream
  "apps/web/src/components/settings/pairingUrls.test.ts": 1,
  "apps/server/src/cloud/servicePreflight.test.ts": 1,
  "apps/web/src/components/chat/MarkdownThreadLink.browser.test.tsx": 1,
  "apps/desktop/src/app/CodexAuthCallback.test.ts": 1,
  "apps/server/src/mcp/toolkits/project/handlers.test.ts": 1,
  "packages/client-runtime/src/threadReference.test.ts": 2,
  "packages/shared/src/codexAuthHandoff.test.ts": 1,
  "packages/shared/src/promptLinks.test.ts": 1,
  "packages/shared/src/threadLinks.test.ts": 1,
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
  ["apps/server/src/ws.ts", "Layer.provide(NoNpmRelease.layer)", "Layer.provide(NpmRelease.layer)"],
  // The triage agent follows whatever playbook it fetches, so it must fetch the fork's.
  [".github/triage/PLAYBOOK.md", "HernandoR/not3code", "pingdotgg/t3code"],
  // Pairing links carry a credential; they must never be built on a hosted app.
  ["apps/web/src/components/settings/pairingUrls.ts", "const FORK_NO_HOSTED_APP = true;"],
  ["packages/shared/src/threadLinks.ts", "const FORK_NO_HOSTED_APP = true;"],
  ["apps/web/src/components/promptLinks/copyPromptLink.ts", "const FORK_NO_HOSTED_APP = true;"],
  // The fork has no Blacksmith runners: jobs on its labels queue forever.
  [".github/workflows/ci.yml", "runs-on: ubuntu-24.04", "runs-on: blacksmith"],
  [
    ".github/workflows/mobile-fingerprint-check.yml",
    "runs-on: ubuntu-24.04",
    "runs-on: blacksmith",
  ],
  // A release the owner did not start waits for the owner's approval.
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
/** Upstream sources a running build would fetch, act on, or send users to. No shipped file may name them. */
const UPSTREAM_FETCHES = [
  "raw.githubusercontent.com/pingdotgg/",
  "registry.npmjs.org/t3/",
  // Upstream's hosted web app: links there hand it prompts, thread ids or pairing credentials.
  "https://app.t3.codes",
  // Upstream's installers install upstream's `t3`, not the fork's `not3`.
  "t3.codes/install",
];
const UPSTREAM_FETCH_ALLOWED: ReadonlyMap<string, string> = new Map([
  // Upstream's npm lookup: kept so its tests run, never provided (ws.ts uses NoNpmRelease).
  ["apps/server/src/cloud/npmRelease.ts", "registry.npmjs.org/t3/"],
  // Kept to recognize pasted upstream links and for removed Connect code; the fork never links to it.
  ["packages/shared/src/connectAuth.ts", "https://app.t3.codes"],
]);
const SCANNED_DIRS = ["apps", "packages", "scripts"];
const SCANNED_FILE = /\.(?:[cm]?[jt]sx?|json)$/;
// apps/marketing is upstream's own website; the fork does not deploy it.
const SKIPPED_FILE =
  /\.(?:test|spec)\.[cm]?[jt]sx?$|\/(?:node_modules|dist|dist-electron|\.turbo)\/|^apps\/marketing\//;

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
  const text = read(file);
  if (!UPLOAD_HOST_ALLOWED.has(file)) {
    for (const host of UPLOAD_HOSTS) {
      if (text.includes(host)) failures.push(`${file}: names upload host ${host}`);
    }
  }
  for (const source of UPSTREAM_FETCHES) {
    if (UPSTREAM_FETCH_ALLOWED.get(file) === source) continue;
    if (text.includes(source)) failures.push(`${file}: points at upstream ${source}`);
  }
}

// Upstream's Blacksmith runners never run this repo's jobs.
for (const file of workflowFiles()) {
  const text = NodeFS.readFileSync(file, "utf8");
  if (rewriteRunners(text) !== text) {
    failures.push(
      `${NodePath.relative(ROOT, file)}: Blacksmith runner label; run node fork/runners.ts`,
    );
  }
}

// The Tauri client's Ferrum opens only databases up to its pinned migration.
const { ceiling } = JSON.parse(read("fork/migration-ceiling.json")) as { ceiling: number };
const migrationFailure = checkMigrationCeiling(
  read("apps/server/src/persistence/Migrations.ts"),
  ceiling,
);
if (migrationFailure !== null) failures.push(migrationFailure);

if (failures.length > 0) {
  console.error(`fork/check: ${failures.length} problem(s)\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
console.log("fork/check: ok");
