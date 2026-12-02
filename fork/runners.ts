#!/usr/bin/env node
// Fork-owned: the fork runs CI only on GitHub's infrastructure. Upstream's workflows ask for
// Blacksmith runners, which never pick up this repo's jobs, so this rewrites every runner label
// under .github to a GitHub-hosted one.
// fork/sync-upstream.sh runs it after each merge; fork/check.ts fails if a Blacksmith label is back.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

/** GitHub-hosted Apple Silicon; Blacksmith's macOS versions can be newer than GitHub offers. */
const GITHUB_MACOS_RUNNER = "macos-26";

const ROOT = NodePath.resolve(import.meta.dirname, "..");
const BLACKSMITH = /\bblacksmith-\d+vcpu-(ubuntu-2404(?:-arm)?|windows-2025|macos-\d+)\b/g;

export function githubRunner(blacksmithOs: string): string {
  if (blacksmithOs === "ubuntu-2404") return "ubuntu-24.04";
  if (blacksmithOs === "ubuntu-2404-arm") return "ubuntu-24.04-arm";
  if (blacksmithOs === "windows-2025") return "windows-2025";
  return GITHUB_MACOS_RUNNER;
}

export function rewriteRunners(text: string): string {
  return text.replace(BLACKSMITH, (_label, os: string) => githubRunner(os));
}

const yamlFiles = (dir: string): string[] =>
  NodeFS.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = NodePath.join(dir, entry.name);
    if (entry.isDirectory()) return yamlFiles(path);
    return /\.ya?ml$/.test(entry.name) ? [path] : [];
  });

export function workflowFiles(): string[] {
  return yamlFiles(NodePath.join(ROOT, ".github"));
}

if (import.meta.main) {
  for (const file of workflowFiles()) {
    const text = NodeFS.readFileSync(file, "utf8");
    const next = rewriteRunners(text);
    if (next === text) continue;
    NodeFS.writeFileSync(file, next);
    console.log(`fork/runners: ${NodePath.relative(ROOT, file)}`);
  }
}
