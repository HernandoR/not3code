# Maintaining the Not3 Code fork

The fork is a thin layer on `pingdotgg/t3code`. Its rule is simple: **put fork logic in fork-owned
files, and touch upstream files only with small, tagged hooks.** That keeps upstream merges
mostly conflict-free, and when a conflict does happen it is small and easy to find.

## Layout

| Path                                       | What it is                                                                                                                                                         |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `scripts/lib/fork/brand.ts`                | The fork's name, link scheme, data folder and URLs, plus `rebrandText` / `rehomeText` / `rebrandDeep`. To rename the fork, edit this file.                         |
| `scripts/lib/fork/vite-rebrand.ts`         | Build plugin for the web, desktop and server bundles: rewrites "T3 Code" and `~/.t3`, and re-keys translations to match. Upstream's source stays untouched in git. |
| `scripts/fork-export-icons.ts`             | Draws the fork's icons (PNG/ICO) and DMG art over upstream's, at the same paths and sizes. The sync script re-runs it.                                             |
| `scripts/lib/fork/offline.ts`              | Env keys for the hosted relay, Clerk and trace collectors. The build drops them all.                                                                               |
| `scripts/fork-build-installers.ts`         | Writes the fork's `install.sh` / `install.ps1` from upstream's at release time (`not3`, `~/.not3`, the fork's releases).                                           |
| `fork/runners.ts`                          | Moves every workflow job off Blacksmith onto GitHub-hosted runners (macOS jobs: `macos-26`). Sync re-runs it.                                                      |
| `fork/removed-paths.txt`                   | Upstream paths the fork deletes (relay service, its deploy workflows).                                                                                             |
| `fork/check.ts`                            | Guard: hook counts, key facts, removed paths, no upload hosts, no live upstream fetches. CI runs it (`.github/workflows/fork-guard.yml`).                          |
| `fork/migration-ceiling.json`              | Highest database migration the Tauri client's Ferrum supports; the guard fails above it.                                                                           |
| `fork/sync-upstream.sh`                    | Merge upstream and settle the expected conflicts automatically.                                                                                                    |
| `.github/workflows/fork-release.yml`       | Tag `v*` → desktop apps and CLI archives (macOS arm64, Linux and Windows arm64 + x64) → GitHub Release on the fork.                                                |
| `.github/workflows/fork-release-retry.yml` | Re-runs a Fork release's macOS build when GitHub cancelled it for lack of a runner (up to three times).                                                            |
| `fork/assets/`                             | The fork's own logo.                                                                                                                                               |
| `apps/server/src/fork/`                    | Fork-owned server code (the no-op analytics and npm release layers).                                                                                               |

## Hooks into upstream files

Every edit to an upstream file carries a `FORK(<kind>)` comment: `git grep -n 'FORK('` lists them all.

**no-relay**: the hosted relay (T3 Connect) is gone.

- `scripts/lib/public-config.ts` strips every relay, Clerk and collector key from `.env`,
  `.env.local` and the shell before the web, desktop, server and mobile builds read them. With no
  relay URL or Clerk key, every Connect code path and UI entry stays off.
- `apps/server/src/cloud/publicConfig.ts` turns Connect off at runtime too: `hasCloudPublicConfig`
  is `false` (no `t3 connect` commands, no Connect at `t3 up`), and the relay URL and Clerk OAuth
  configs always fail. Setting `T3CODE_RELAY_URL` cannot bring it back.
- `infra/relay` and its deploy and preview workflows are deleted (`fork/removed-paths.txt`).
  The `knip.jsonc` entry for it is gone, and so is the `@alchemy.run/test` patch in
  `pnpm-workspace.yaml`, which only the relay used. pnpm fails on unused patches. Two `packages/shared`
  exports only the relay imported (`DPOP_MAX_CLOCK_SKEW_SECONDS`, `importRelayPublicKey`) are
  module-private now, so knip stays clean.

**no-telemetry**: nothing is uploaded to upstream.

- `apps/server/src/server.ts` provides `apps/server/src/fork/NoTelemetry.ts` in place of
  `AnalyticsService.layer`. Product events, install-owner records and agent feedback reports are
  all dropped before they are buffered or identified. No install id is created for analytics.
- `apps/server/src/cloud/relayTracing.ts` sets the relay trace exporter config to `null`.
- `apps/mobile/app.config.ts` has no default trace collector. Mobile crash reports went only
  through the relay, so with no relay URL they have nowhere to go.
- A user's own OTLP export (Settings → Maintenance → Diagnostics, `T3CODE_OTLP_*`) is unchanged.

**no-upstream**: nothing upstream publishes changes what a running fork build does.

- `apps/server/src/provider/ModelManifest.ts` refreshes the model manifest from the fork's `main`,
  not upstream's. Upstream manifest changes arrive with a merge.
- The triage agent (`not3 triage`, in-app triage) fetches its playbook, clones source and files
  issues against the fork: `TriageService.ts`, `triagePrompt.ts` and `.github/triage/PLAYBOOK.md`
  (the last two must stay byte-identical).
- `apps/server/src/ws.ts` provides `apps/server/src/fork/NoNpmRelease.ts`: npm's `t3` package is
  upstream's, so release lookups answer "not found" and the update-track switch finds no release.
- No links to upstream's hosted app (`app.t3.codes`): its pages are upstream's code and would read
  whatever the link carries. Pairing links go straight to the server (`pairingUrls.ts`), copied
  thread links are in-app `t3-thread://v2/` links that paste back as chips (`threadLinks.ts`),
  "Copy prompt link" is gone (`copyPromptLink.ts`), and a Codex sign-in returns only to loopback
  origins (`providerAuthReturnUrl.ts`). `DEFAULT_HOSTED_APP_URL` stays so pasted upstream links
  still read as threads.

**brand**

- `apps/{web,server,desktop}/vite.config.ts` add `forkRebrandPlugin()` (`apps/web/tsconfig.json`
  lists `scripts/lib/fork` for it). Built bundles say "Not3 Code" (and "Not3" for upstream's
  "T3 home", "T3 server" and the like, except "T3 Chat") and keep data in `~/.not3`,
  including the paths the SSH and WSL launcher scripts use on other machines.
- `scripts/build-desktop-artifact.ts` passes the electron-builder config and staged package
  metadata through `rebrandDeep`: names, artifact names, and the `not3code` link scheme.
- Link scheme `not3code://`: `ElectronProtocol.ts`, `electron-launcher.mjs`, the server's renderer
  origin in `httpCors.ts`, and the auth-return checks in `packages/shared` (`codexAuthHandoff.ts`,
  `providerAuthReturnUrl.ts`). Dev builds keep `t3code-dev://`.
- `apps/desktop/src/app/DesktopUserData.ts`: Electron profile folder `not3code`.
- App id `io.github.hernandor.not3code` and Linux desktop name `io.github.hernandor.Not3Code`:
  the installer config (`build-desktop-artifact.ts`) and the matching runtime ids in
  `DesktopEnvironment.ts` and `DesktopEarlyElectronStartup.ts`. The fork installs next to
  official T3 Code instead of over it.
- `packages/shared/src/cliRelease.ts`: `t3 update`, pinned runtimes and remote SSH installs
  download from this fork's releases. The desktop updater follows the repository it was built in
  (`GITHUB_REPOSITORY`), so fork CI builds update from the fork.
- Release links (update toasts, release notes, startup recovery, "Download" buttons) open the
  fork's GitHub releases: `desktopUpdate.logic.ts`, `DesktopStartupRecovery.ts`, `branding.ts`,
  `bootError.ts`, all through `CLI_RELEASES_PAGE_URL` (the boot error page spells the URL out: it
  runs before any shared chunk loads, so it cannot import it; the guard checks the copy).
- `apps/web/src/index.css`: the stock theme's primary is the fork's purple (`#7e22ce` light,
  `#b27ae2` dark). Named themes keep their own colors.
- Other projects' names: the "T3 Chat" theme is called "Blossom" (`packages/shared/src/themePalettes.ts`;
  its id stays `t3-chat`, so saved choices keep working). The T3 Chat account-linking screens sit
  behind T3 Connect, which the fork removed, so nobody sees them.
- The CLI executable and command are `not3` (`CLI_COMMAND_NAME` in `packages/shared/src/cliRelease.ts`),
  so the fork never starts official T3 Code's `t3` or the other way round. Every place that names,
  installs, finds or starts the executable reads it: release archives (`build-cli-archive.ts`), the
  SSH and WSL remote runners, pinned runtimes and their launchers, `not3 install`/`update`, the
  service launcher (`serviceLauncher.ts` spells it out: its bootstrap takes no shared imports), and
  the desktop's PATH link. Release archives are `not3-<version>-<platform>`, so the release smoke
  test (`smoke-cli-archive.ts`) and the workflows' archive globs use `not3-*` too. Copy that
  mentions `t3` in text is not rewritten.
- `apps/desktop/package.json` `productName` (JSON has no comments; the guard checks it).
- `apps/{web,mobile}/src/components/T3Wordmark.tsx` draw the fork's `≠3` mark.
- `README.md` belongs to the fork entirely.

**locales**: `apps/web/src/i18n/locales.ts`, `apps/mobile/src/i18n/locales.ts` and
`apps/desktop/src/i18n/messages.ts` offer English and Simplified Chinese only. The other catalogs
stay in the tree untouched, so translation updates merge cleanly.

## CI runners

The fork uses only GitHub's infrastructure. Upstream's workflows ask for Blacksmith runners, which
never pick up this repository's jobs; `fork/runners.ts` maps them to GitHub-hosted ones (Linux,
Windows, and `macos-26` for macOS jobs).

Job timeouts in `ci.yml` are raised for GitHub's smaller runners.

A release the owner did not start (a tag push, dispatch or re-run by someone else) waits for
approval in the `macos-self-hosted` environment, whose required reviewer is the owner. GitHub
sometimes finds no `macos-26` runner and cancels the macOS build ("not acquired by Runner");
`.github/workflows/fork-release-retry.yml` re-runs those jobs up to three times. It reacts only to
that cancellation, not to build failures.

## Releasing

Push a tag: `git tag v0.1.0 && git push origin v0.1.0` (or run **Fork release** by hand with a
version). The workflow runs the guard, builds the JS bundle once, then calls upstream's own
per-target job (`release-desktop.yml`) for macOS on Apple Silicon (arm64 only: there is no
Intel Mac build) and for Linux and Windows on arm64 and x64, on GitHub-hosted runners. Upstream's
manifest merge needs both macOS architectures, so the workflow merges only the Windows pair. It publishes installers, updater manifests and CLI archives with
`SHA256SUMS`. Builds are unsigned unless you add upstream's signing secrets (`CSC_LINK`, Apple
API keys, Azure Trusted Signing) to the fork. A version with a suffix (`v0.1.0-beta.1`) is a
prerelease.

## Syncing with upstream

```bash
fork/sync-upstream.sh            # merges upstream/main
fork/sync-upstream.sh v1.2.3     # or a tag
```

The script settles removed paths, `README.md`, `pnpm-lock.yaml` and icons, redraws the icons, then
runs `node fork/check.ts`.
If something else conflicts, upstream changed a line next to a hook. Take upstream's version,
re-apply the hook with its `FORK(...)` comment, and re-run the guard. If the guard says a hook count
changed after a clean merge, upstream rewrote that hunk: find it with `git grep -n 'FORK(' <file>`.

Merge, don't rebase: the fork's history stays a straight line of merges, so `git log --first-parent`
shows exactly what the fork did.

## Migration ceiling

The fork shares `~/.not3` with the Tauri client, whose pinned Ferrum refuses a database migrated
past the `database_migration` in its `ferrum.pin.toml`. `fork/migration-ceiling.json` holds that
number, and `fork/check.ts` fails when the highest id in `apps/server/src/persistence/Migrations.ts`
is above it (or when no id can be parsed). Tests: `node --test fork/migration-ceiling.test.ts`.

To raise it: first bump the Ferrum pin in the Tauri client so it supports the new migration, then
set `ceiling` to the client's new `database_migration`. Never raise it first to make the guard pass.

## Known gaps

- **i18n**: a few rewritten strings (messages with a context, JSX `<T>` blocks) show English in
  Chinese, because their catalog keys are not a plain hash of the source and cannot be re-keyed.
- **Names that stay upstream's**: the `t3` CLI command, the `T3CODE_*` env vars, and dev builds'
  ids and `t3code-dev://` scheme. Don't put the fork's `t3` on `PATH` next to the official one.
- **macOS `.icon` bundles** in `assets/*/app-icon.icon` are upstream's Icon Composer sources. Builds
  don't ship them (they use the PNGs), but `scripts/export-brand-icons.ts` would restore T3 icons
  from them: use `scripts/fork-export-icons.ts` instead.
- **Mobile**: the app config still names upstream's EAS project and bundle ids, and Metro does not
  run the rebrand plugin. The fork does not ship a mobile app.
