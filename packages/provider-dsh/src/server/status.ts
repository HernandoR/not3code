import { type ModelCapabilities, type ServerProviderModel } from "@t3tools/contracts";
import type { DshSettings } from "../settings.ts";
import { createModelCapabilities } from "@t3tools/shared/model";
import { resolveSpawnCommand } from "@t3tools/shared/shell";
import type * as SecureRandom from "effect/crypto/SecureRandom";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import { ChildProcess, type ChildProcessSpawner } from "effect/process";
import type * as EffectAcpSchema from "effect-acp/compat";

import { findModelConfigOption } from "@t3tools/provider-acp/server/runtimeModel";
import {
  acpProviderOptionDescriptors,
  flattenSelectChoices,
} from "@t3tools/provider-acp/server/sessionConfig";
import {
  AUTH_PROBE_TIMEOUT_MS,
  buildServerProvider,
  isCommandMissingCause,
  parseCliVersionResult,
  type ProviderProbeResult,
  providerModelsFromSettings,
  providerProbeEnvironment,
  resolveProviderProbeTimeoutMs,
  type ServerProviderDraft,
  spawnAndCollect,
} from "@t3tools/provider-core/server/snapshotProbe";
import { DSH_DRIVER_KIND, DSH_SUPPORTED_RUNTIME_MODES, makeDshAcpRuntime } from "./acpSupport.ts";

const DSH_PRESENTATION = {
  displayName: "dsh",
  showInteractionModeToggle: false,
  supportedRuntimeModes: DSH_SUPPORTED_RUNTIME_MODES,
} as const;
const EMPTY_CAPABILITIES: ModelCapabilities = createModelCapabilities({ optionDescriptors: [] });
const DSH_DEFAULT_MODEL: ServerProviderModel = {
  slug: "default",
  name: "dsh default",
  isCustom: false,
  isDefault: true,
  capabilities: EMPTY_CAPABILITIES,
};
const VERSION_PROBE_TIMEOUT_MS = 10_000;
const encodeJson = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

/**
 * The account's models, from the `model` option of a new session. dsh's other
 * options (reasoning effort) apply to every model, so each model carries them.
 * No model option keeps "dsh default", which leaves dsh on its own default.
 */
export function dshModelsFromConfigOptions(
  configOptions: ReadonlyArray<EffectAcpSchema.SessionConfigOption> | null | undefined,
): ReadonlyArray<ServerProviderModel> {
  const modelOption = findModelConfigOption(configOptions);
  const choices = modelOption === undefined ? [] : flattenSelectChoices(modelOption.options);
  if (choices.length === 0) return [DSH_DEFAULT_MODEL];
  const descriptors = acpProviderOptionDescriptors({ configOptions, modeState: undefined });
  const capabilities =
    descriptors.length === 0
      ? EMPTY_CAPABILITIES
      : createModelCapabilities({ optionDescriptors: descriptors });
  return choices.map((choice) => ({
    slug: choice.value,
    name: choice.name.trim() || choice.value,
    isCustom: false,
    ...(choice.value === modelOption?.currentValue ? { isDefault: true } : {}),
    capabilities,
  }));
}

const snapshot = (
  settings: DshSettings,
  checkedAt: string,
  probe: ProviderProbeResult,
  listed: ReadonlyArray<ServerProviderModel> = [DSH_DEFAULT_MODEL],
) =>
  buildServerProvider({
    driver: DSH_DRIVER_KIND,
    presentation: DSH_PRESENTATION,
    enabled: settings.enabled,
    checkedAt,
    models: providerModelsFromSettings(listed, settings.customModels, EMPTY_CAPABILITIES),
    probe,
  });

export const buildInitialDshProviderSnapshot = Effect.fn(
  "DshProvider.buildInitialDshProviderSnapshot",
)(function* (settings: DshSettings): Effect.fn.Return<ServerProviderDraft> {
  const now = yield* DateTime.now;
  return snapshot(settings, DateTime.formatIso(now), {
    installed: settings.enabled,
    version: null,
    status: "warning",
    auth: { status: "unknown" },
    message: settings.enabled
      ? "Checking dsh availability..."
      : "dsh is disabled in T3 Code settings.",
  });
});

const runDshVersion = Effect.fn("DshProvider.runDshVersion")(function* (
  settings: DshSettings,
  environment: NodeJS.ProcessEnv,
) {
  const spawnCommand = yield* resolveSpawnCommand(settings.binaryPath, ["--version"], {
    env: environment,
  });
  return yield* spawnAndCollect(
    settings.binaryPath,
    ChildProcess.make(spawnCommand.command, spawnCommand.args, {
      env: environment,
      shell: spawnCommand.shell,
    }),
  );
});

/**
 * Opens one session to read its config options. dsh stores a session as soon
 * as `session/new` returns and offers no `session/delete`, so a `--patch`
 * overlay keeps the probe's history in a temporary directory.
 */
const probeDshModels = Effect.fn("DshProvider.probeDshModels")(function* (
  settings: DshSettings,
  environment: NodeJS.ProcessEnv,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const directory = yield* fs.makeTempDirectoryScoped({ prefix: "t3-dsh-probe-" });
  const patchPath = path.join(directory, "probe.json");
  yield* fs.writeFileString(
    patchPath,
    yield* encodeJson([
      { id: "session-persistence-jsonl", config: { root: path.join(directory, "sessions") } },
      { id: "session-projection-cache", disabled: true },
    ]),
  );
  const runtime = yield* makeDshAcpRuntime({
    settings,
    environment,
    sandboxMode: "read-only",
    launcherArgs: ["--patch", patchPath],
    cwd: directory,
    clientInfo: { name: "t3-code-provider-probe", version: "0.0.0" },
  });
  const started = yield* runtime.start();
  return dshModelsFromConfigOptions(started.sessionSetupResult.configOptions);
}, Effect.scoped);

export const checkDshProviderStatus = Effect.fn("checkDshProviderStatus")(function* (
  settings: DshSettings,
  environment: NodeJS.ProcessEnv,
): Effect.fn.Return<
  ServerProviderDraft,
  never,
  | ChildProcessSpawner.ChildProcessSpawner
  | SecureRandom.SecureRandom
  | FileSystem.FileSystem
  | Path.Path
> {
  const checkedAt = DateTime.formatIso(yield* DateTime.now);
  if (!settings.enabled) {
    return snapshot(settings, checkedAt, {
      installed: false,
      version: null,
      status: "warning",
      auth: { status: "unknown" },
      message: "dsh is disabled in T3 Code settings.",
    });
  }

  const probeEnvironment = providerProbeEnvironment(environment);
  const versionResult = yield* runDshVersion(settings, probeEnvironment).pipe(
    Effect.timeoutOption(
      resolveProviderProbeTimeoutMs("dsh", VERSION_PROBE_TIMEOUT_MS, environment),
    ),
    Effect.result,
  );
  if (Result.isFailure(versionResult) || Option.isNone(versionResult.success)) {
    const missing = Result.isFailure(versionResult) && isCommandMissingCause(versionResult.failure);
    return snapshot(settings, checkedAt, {
      installed: !missing,
      version: null,
      status: "error",
      auth: { status: "unknown" },
      message: missing
        ? "dsh is not installed or not on PATH. Install it with `npm i -g @deepseek-ai/dsh`."
        : "Failed to run `dsh --version`.",
    });
  }
  const versionOutput = versionResult.success.value;
  const version = parseCliVersionResult(versionOutput);
  if (versionOutput.code !== 0) {
    return snapshot(settings, checkedAt, {
      installed: true,
      version,
      status: "error",
      auth: { status: "unknown" },
      message: "dsh is installed but failed to run.",
    });
  }

  const listed = yield* probeDshModels(settings, probeEnvironment).pipe(
    Effect.timeoutOption(resolveProviderProbeTimeoutMs("dsh", AUTH_PROBE_TIMEOUT_MS, environment)),
    Effect.map(Option.getOrUndefined),
    Effect.orElseSucceed(() => undefined),
  );
  // dsh keeps its own credentials and names no sign-in method over ACP, so
  // sign-in problems surface on the first prompt.
  return listed === undefined
    ? snapshot(settings, checkedAt, {
        installed: true,
        version,
        status: "warning",
        auth: { status: "unknown" },
        message: `Could not open a dsh session with profile '${settings.profile}'. Run \`dsh --profile ${settings.profile}\` to check.`,
      })
    : snapshot(
        settings,
        checkedAt,
        { installed: true, version, status: "ready", auth: { status: "unknown" } },
        listed,
      );
});
