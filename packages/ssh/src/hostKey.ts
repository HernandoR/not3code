import type { DesktopSshEnvironmentTarget } from "@t3tools/contracts";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import { ChildProcess, ChildProcessSpawner } from "effect/process";

import { sshTargetLogFields } from "./command.ts";
import { SshCommandError, type SshHostKeyChange } from "./errors.ts";

export interface SshHostKeyTrustRequest extends SshHostKeyChange {
  readonly destination: string;
}

/** Asks the user to trust a changed host key. False when they decline or cannot be asked. */
export class SshHostKeyPrompt extends Context.Service<
  SshHostKeyPrompt,
  {
    readonly request: (request: SshHostKeyTrustRequest) => Effect.Effect<boolean>;
  }
>()("@t3tools/ssh/hostKey/SshHostKeyPrompt") {}

const isSshCommandError = Schema.is(SshCommandError);

// Runs ssh-keygen directly with the values ssh reported, never the command line it printed.
const removeKnownHostsEntry = Effect.fn("ssh/hostKey.removeKnownHostsEntry")(function* (
  change: SshHostKeyChange,
): Effect.fn.Return<void, SshCommandError, ChildProcessSpawner.ChildProcessSpawner> {
  const command = (yield* HostProcess.Platform) === "win32" ? "ssh-keygen.exe" : "ssh-keygen";
  const args = ["-f", change.knownHostsFile, "-R", change.hostPattern];
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const fail = (exitCode: number | null, stderr: string, cause?: unknown) =>
    new SshCommandError({
      command: [command, ...args],
      exitCode,
      stderr,
      message: `Could not remove the old host key for ${change.hostPattern} from ${change.knownHostsFile}.${stderr.trim() ? `\n\n${stderr.trim()}` : ""}`,
      ...(cause === undefined ? {} : { cause }),
    });
  const [stderr, exitCode] = yield* Effect.scoped(
    Effect.gen(function* () {
      const child = yield* spawner.spawn(ChildProcess.make(command, args));
      return yield* Effect.all(
        [
          child.stderr.pipe(Stream.decodeText(), Stream.mkString),
          child.exitCode.pipe(Effect.map(Number)),
          child.stdout.pipe(Stream.runDrain),
        ],
        { concurrency: "unbounded" },
      );
    }),
  ).pipe(Effect.mapError((cause) => fail(null, "", cause)));
  if (exitCode !== 0) return yield* fail(exitCode, stderr);
});

/**
 * Under the "ask" policy, a changed host key asks the user once. A trusted key replaces the
 * old known_hosts entry and `attempt` runs again, recording the new key; any other failure,
 * including a second changed key, is returned unchanged.
 */
export const retryTrustingChangedHostKey = <A, E, R>(input: {
  readonly target: DesktopSshEnvironmentTarget;
  readonly attempt: (acceptNewHostKey: boolean) => Effect.Effect<A, E, R>;
}): Effect.Effect<A, E | SshCommandError, R | ChildProcessSpawner.ChildProcessSpawner> =>
  input.target.hostKeyPolicy !== "ask"
    ? input.attempt(false)
    : input.attempt(false).pipe(
        Effect.catchIf(
          (error): error is E & SshCommandError =>
            isSshCommandError(error) && error.hostKeyChange !== undefined,
          (error) =>
            Effect.gen(function* () {
              const change = error.hostKeyChange!;
              const prompt = yield* Effect.serviceOption(SshHostKeyPrompt);
              const trusted =
                prompt._tag === "Some" &&
                (yield* prompt.value.request({
                  ...change,
                  destination: input.target.alias.trim() || input.target.hostname.trim(),
                }));
              yield* Effect.logInfo("ssh.hostKey.changed", {
                ...sshTargetLogFields(input.target),
                ...change,
                trusted,
              });
              if (!trusted) return yield* error;
              yield* removeKnownHostsEntry(change);
              return yield* input.attempt(true);
            }),
        ),
      );
