<p align="center">
  <img src="./fork/assets/logo.svg" width="80" height="80" alt="Not3 Code logo: a not-equal sign and a 3" />
</p>

<h1 align="center">Not3 Code</h1>

<p align="center"><strong>This is not T3 Code.</strong> It says so in the name.</p>

> **Not3 Code is an unofficial community fork of the [T3 Code](https://github.com/pingdotgg/t3code) source code.**
> It is not affiliated with, endorsed by, or maintained by T3 Tools, Inc. If you want the real thing,
> it lives at [github.com/pingdotgg/t3code](https://github.com/pingdotgg/t3code). Please don't file
> bugs for this fork there.

## Why the name

T3 Code is good software, and its maintainers made it MIT licensed. Their own README invites you to
fork it "under your own name and branding" if they ever go in the wrong direction. Thank you, sincerely.

The trademark part comes with less warmth. When a community fork turned up, it was called
**"temu3"**: a cheap knockoff, confusing people about the brand. Fair enough. Nobody wants a
knockoff mistaken for the original.

So this fork makes the line impossible to miss. It is **Not3**: not T3, not official, not pretending.
The logo is a not-equal sign followed by a 3. If anyone still confuses the two after that, the
confusion is theirs to keep.

Every line of code that makes this app good comes from the T3 Code team and contributors. The fork
deletes a few things and renames the rest. Credit goes upstream; complaints come here.

## What is different

|                                                                        | T3 Code                           | Not3 Code                                                  |
| ---------------------------------------------------------------------- | --------------------------------- | ---------------------------------------------------------- |
| Name, logo, app icons                                                  | T3 Code                           | Not3 Code, `≠3` mark                                       |
| Data folder                                                            | `~/.t3`                           | `~/.not3` (installs next to T3 Code without sharing state) |
| Desktop link scheme, app id                                            | `t3code://`, `com.t3tools.t3code` | `not3code://`, `io.github.hernandor.not3code`              |
| UI languages                                                           | 11                                | English and Simplified Chinese (简体中文)                  |
| Updates                                                                | T3 Code releases                  | This fork's releases                                       |
| T3 Connect relay (hosted tunnel, Clerk sign-in, push via relay)        | Yes                               | **Removed**                                                |
| Product usage events to `ingest.t3.codes`                              | On by default (opt-out)           | **Removed**: no events are sent                            |
| Agent feedback reports                                                 | Opt-in upload                     | **Removed**: nothing is uploaded                           |
| Relay connection traces and mobile crash reports (Axiom, via relay)    | On by default (opt-out)           | **Removed**                                                |
| Your own OpenTelemetry endpoint (Settings → Maintenance → Diagnostics) | Yes                               | Yes, unchanged: it goes where _you_ point it               |
| Local network, Tailscale, SSH remote access                            | Yes                               | Yes, unchanged                                             |

Everything else tracks upstream. The fork is kept as a thin layer on top of `pingdotgg/t3code` so it
can merge upstream releases without a fight. [fork/README.md](./fork/README.md) explains how.

## Get it

Desktop builds for macOS (Apple Silicon only), Windows and Linux (arm64 and x64) are on this fork's
[Releases](https://github.com/HernandoR/not3code/releases) page. They are unsigned, so macOS and
Windows will warn on first launch. The official installers, package manager entries and app store
apps all install the real T3 Code, not this fork.

To build from source:

```bash
pnpm install
pnpm dev
```

See the upstream [development runbook](./docs/operations/00_development.md#first-checkout). Most of
the [docs](./docs/README.md) apply as written; read `~/.not3` wherever they say `~/.t3`. Ignore
everything about T3 Connect: it is not here.

## License and trademarks

The source code is MIT licensed, see [LICENSE](./LICENSE). The copyright of upstream code stays with
its authors.

"T3 Code", "T3 Connect", "T3 Tools", the T3 wordmark and the T3 icons are trademarks of
T3 Tools, Inc. This fork does not use their logos or icons and uses their names only to say, as
[TRADEMARK.md](./TRADEMARK.md) asks, that it is an unofficial fork of T3 Code. If something in this
repository still looks like official T3 branding, it is a bug in the rebrand. Please open an issue.
