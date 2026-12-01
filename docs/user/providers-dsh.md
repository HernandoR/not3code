# dsh (DeepSeek Harness)

Run [dsh](https://www.npmjs.com/package/@deepseek-ai/dsh) in Not3 Code with your own dsh profiles, credentials and models. Not3 Code starts dsh's ACP profile for each thread.

## Set up dsh

1. Install dsh on the server machine: `npm i -g @deepseek-ai/dsh`.
2. Sign in and pick your models in dsh itself, for example with `dsh web` or `dsh tui`.
3. Open **Settings → Providers → Add provider**, choose **dsh**, and refresh. Set **Binary path** if `dsh` isn't on `PATH`.

## Profiles and homes

- **Profile**: Not3 Code runs `dsh --profile acp` by default. Set **Profile** to use another profile that serves ACP, for example a copy made with `dsh my-acp --from-default-profile acp`.
- **dsh home**: Set `DSH_HOME` on an instance to give it its own profiles, credentials and sessions. Two instances with different homes can use different accounts.

## Models

The model list comes from a test session of the instance's profile, so it shows the providers and models you configured in dsh. **Reasoning effort** offers dsh's levels (Off, Low, High, Max). Refresh the provider after you change models in dsh.

The test session uses a temporary history, so it never appears in dsh's own session list.

## Permission modes

dsh enforces file and shell access with its own sandbox. Not3 Code chooses the sandbox from the thread's permission mode when it starts dsh:

| Mode                  | dsh sandbox          | Behavior                                                                   |
| --------------------- | -------------------- | -------------------------------------------------------------------------- |
| **Supervised**        | `read-only`          | dsh reads freely. Every write or command that leaves the sandbox asks you. |
| **Auto-accept edits** | `workspace-write`    | dsh writes inside the project without asking. Anything outside asks.       |
| **Full access**       | `danger-full-access` | No sandbox and no prompts.                                                 |

**Auto** is not supported and runs as Supervised. Changing the mode restarts the dsh session.

A profile that sets `sandbox-policy` itself overrides the mode Not3 Code picks.
