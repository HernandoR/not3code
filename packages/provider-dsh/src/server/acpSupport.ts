import { ProviderDriverKind, type ProviderSandboxMode, type RuntimeMode } from "@t3tools/contracts";
import type { DshSettings } from "../settings.ts";
import type * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import type * as Scope from "effect/Scope";
import type * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import type * as EffectAcpErrors from "effect-acp/errors";

import * as AcpSessionRuntime from "@t3tools/provider-acp/server/AcpSessionRuntime";
import type * as ProviderAdapter from "@t3tools/provider-core/server/ProviderAdapter";

export const DSH_DRIVER_KIND = ProviderDriverKind.make("dsh");

/**
 * dsh enforces file and shell access with its own sandbox, chosen at launch by
 * `DSH_PERMISSION_MODE`, and asks over ACP only to leave it. Supervised starts
 * read-only so every write reaches T3's approval policy; Auto-accept edits lets
 * dsh write inside the workspace; Full access lifts the sandbox.
 */
export const DSH_SUPPORTED_RUNTIME_MODES = [
  "approval-required",
  "auto-accept-edits",
  "full-access",
] as const satisfies ReadonlyArray<RuntimeMode>;

const DSH_SANDBOX_BY_RUNTIME_MODE: Record<RuntimeMode, ProviderSandboxMode> = {
  "approval-required": "read-only",
  "auto-accept-edits": "workspace-write",
  auto: "read-only",
  "full-access": "danger-full-access",
};

/** An explicit approval or sandbox override keeps dsh read-only, so T3's policy sees each write. */
export function dshSandboxMode(
  policy: Pick<
    ProviderAdapter.ProviderAdapterV2RuntimePolicy,
    "runtimeMode" | "approvalPolicy" | "sandboxPolicy"
  >,
): ProviderSandboxMode {
  return policy.approvalPolicy === undefined && policy.sandboxPolicy === undefined
    ? DSH_SANDBOX_BY_RUNTIME_MODE[policy.runtimeMode]
    : "read-only";
}

type DshAcpRuntimeSettings = Pick<DshSettings, "binaryPath" | "profile">;

export function buildDshAcpSpawnInput(
  settings: DshAcpRuntimeSettings,
  cwd: string,
  environment: NodeJS.ProcessEnv,
  sandboxMode: ProviderSandboxMode,
  launcherArgs: ReadonlyArray<string> = [],
): AcpSessionRuntime.AcpSpawnInput {
  return {
    command: settings.binaryPath,
    args: ["--profile", settings.profile, ...launcherArgs],
    cwd,
    env: { ...environment, DSH_PERMISSION_MODE: sandboxMode },
  };
}

export interface DshAcpRuntimeInput extends Omit<
  AcpSessionRuntime.AcpSessionRuntimeOptions,
  "authMethodId" | "spawn"
> {
  readonly settings: DshAcpRuntimeSettings;
  readonly environment: NodeJS.ProcessEnv;
  readonly sandboxMode: ProviderSandboxMode;
  /** dsh launcher flags such as `--patch`, placed after the profile. */
  readonly launcherArgs?: ReadonlyArray<string>;
}

export const makeDshAcpRuntime = Effect.fn("DshAcpSupport.makeDshAcpRuntime")(function* (
  input: DshAcpRuntimeInput,
): Effect.fn.Return<
  AcpSessionRuntime.AcpSessionRuntime["Service"],
  EffectAcpErrors.AcpError,
  ChildProcessSpawner.ChildProcessSpawner | SecureRandom.SecureRandom | Scope.Scope
> {
  const { settings, environment, sandboxMode, launcherArgs, ...runtimeOptions } = input;
  const context = yield* Layer.build(
    AcpSessionRuntime.layer({
      ...runtimeOptions,
      spawn: buildDshAcpSpawnInput(settings, input.cwd, environment, sandboxMode, launcherArgs),
    }),
  );
  return yield* Effect.service(AcpSessionRuntime.AcpSessionRuntime).pipe(Effect.provide(context));
});
