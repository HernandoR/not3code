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
  "knip.jsonc": 1,
  "pnpm-workspace.yaml": 1,
  // brand
  "apps/web/vite.config.ts": 2,
  "apps/web/tsconfig.json": 1,
  "apps/server/vite.config.ts": 2,
  "apps/desktop/vite.config.ts": 4,
  "scripts/build-desktop-artifact.ts": 8,
  "apps/web/src/components/T3Wordmark.tsx": 1,
  "apps/mobile/src/components/T3Wordmark.tsx": 1,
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
