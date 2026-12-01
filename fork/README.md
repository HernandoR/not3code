# Maintaining the Not3 Code fork

The fork is a thin layer on `pingdotgg/t3code`. Its rule is simple: **put fork logic in fork-owned
files, and touch upstream files only with small, tagged hooks.** That keeps upstream merges
mostly conflict-free, and when a conflict does happen it is small and easy to find.

## Layout

| Path                               | What it is                                                                                                                                          |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/lib/fork/brand.ts`        | The fork's name, ids and URLs, plus `rebrandText` / `rebrandDeep`. To rename the fork, edit this file.                                              |
| `scripts/lib/fork/vite-rebrand.ts` | Build plugin that rewrites "T3 Code" to the fork name in the web, desktop and server bundles. The ~1,100 strings stay identical to upstream in git. |
| `scripts/lib/fork/offline.ts`      | Env keys for the hosted relay, Clerk and trace collectors. The build drops them all.                                                                |
| `fork/removed-paths.txt`           | Upstream paths the fork deletes (relay service, its deploy workflows).                                                                              |
| `fork/check.ts`                    | Guard: hook counts, key facts, removed paths, no upload hosts. CI runs it (`.github/workflows/fork-guard.yml`).                                     |
| `fork/sync-upstream.sh`            | Merge upstream and settle the expected conflicts automatically.                                                                                     |
| `fork/assets/`                     | The fork's own logo.                                                                                                                                |
| `apps/server/src/fork/`            | Fork-owned server code (the no-op analytics layer).                                                                                                 |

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
  `pnpm-workspace.yaml`, which only the relay used. pnpm fails on unused patches.

**no-telemetry**: nothing is uploaded to upstream.

- `apps/server/src/server.ts` provides `apps/server/src/fork/NoTelemetry.ts` in place of
  `AnalyticsService.layer`. Product events, install-owner records and agent feedback reports are
  all dropped before they are buffered or identified. No install id is created for analytics.
- `apps/server/src/cloud/relayTracing.ts` sets the relay trace exporter config to `null`.
- `apps/mobile/app.config.ts` has no default trace collector. Mobile crash reports went only
  through the relay, so with no relay URL they have nowhere to go.
- A user's own OTLP export (Settings → Maintenance → Diagnostics, `T3CODE_OTLP_*`) is unchanged.

**brand**

- `apps/{web,server,desktop}/vite.config.ts` add `forkRebrandPlugin()`.
- `scripts/build-desktop-artifact.ts` passes the electron-builder config and staged package
  metadata through `rebrandDeep`, and names artifacts after the fork.
- `apps/desktop/package.json` `productName` (JSON has no comments; the guard checks it).
- `apps/{web,mobile}/src/components/T3Wordmark.tsx` draw the fork's `≠3` mark.
- `README.md` belongs to the fork entirely.

## Syncing with upstream

```bash
fork/sync-upstream.sh            # merges upstream/main
fork/sync-upstream.sh v1.2.3     # or a tag
```

The script settles removed paths, `README.md` and `pnpm-lock.yaml`, then runs `node fork/check.ts`.
If something else conflicts, upstream changed a line next to a hook. Take upstream's version,
re-apply the hook with its `FORK(...)` comment, and re-run the guard. If the guard says a hook count
changed after a clean merge, upstream rewrote that hunk: find it with `git grep -n 'FORK(' <file>`.

Merge, don't rebase: the fork's history stays a straight line of merges, so `git log --first-parent`
shows exactly what the fork did.

## Known gaps

- **i18n**: strings containing "T3 Code" fall back to English (rebranded) in non-English locales,
  because translation keys are hashes of the English source. Everything else stays translated.
- **Bundle ids, URL scheme, state dir**: the desktop app id (`com.t3tools.t3code`), the `t3code://`
  scheme, the `t3` CLI name and `~/.t3` are unchanged. They are coded in many runtime places, so
  changing them is a separate, larger change. Don't install the fork next to official T3 Code
  until that is done: the two would share state.
- **Updates**: the desktop updater, `t3 update` and the npm self-update still point at upstream's
  releases. A fork build that updates itself becomes official T3 Code. Don't use in-app updates.
- **App icons**: the PNG/ICO/`.icon` sets in `assets/` and app resources are still upstream's.
  `scripts/export-brand-icons.ts` needs macOS Icon Composer. Regenerate them from
  `fork/assets/logo.svg` on a Mac before distributing builds.
- **Mobile**: the app config still names upstream's EAS project and bundle ids. The fork does not
  ship a mobile app.
