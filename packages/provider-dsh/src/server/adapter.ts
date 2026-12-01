import * as HostProcess from "@t3tools/shared/HostProcess";
import { resolveSelfInvocation } from "@t3tools/shared/nodeRuntime";
import { type OrchestrationV2ProviderCapabilities } from "@t3tools/contracts";
import { DshSettings } from "../settings.ts";
import type * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import type * as FileSystem from "effect/FileSystem";
import type * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import type * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import { makeAcpNativeLoggerFactory } from "@t3tools/provider-acp/server/nativeLogging";
import {
  AcpProviderCapabilitiesV2,
  makeAcpAdapterV2,
  type AcpAdapterV2Flavor,
} from "@t3tools/provider-acp/server/adapter";
import {
  ProviderAdapterDriverCreateError,
  type ProviderAdapterDriver,
  type ProviderAdapterDriverCreateInput,
} from "@t3tools/provider-core/server/adapterDriver";
import type * as IdAllocator from "@t3tools/provider-core/server/IdAllocator";
import { mergeProviderInstanceEnvironment } from "@t3tools/provider-core/server/instanceEnvironment";
import type * as McpProviderSessions from "@t3tools/provider-core/server/McpProviderSessions";
import * as ProviderEventLoggers from "@t3tools/provider-core/server/ProviderEventLoggers";
import type * as ProviderHost from "@t3tools/provider-core/server/ProviderHost";
import { DSH_DRIVER_KIND, dshSandboxMode, makeDshAcpRuntime } from "./acpSupport.ts";

const DEFAULT_DSH_SETTINGS = Schema.decodeSync(DshSettings)({});

const DshProviderCapabilitiesV2 = {
  ...AcpProviderCapabilitiesV2,
  // dsh switches models through its `model` session config option.
  sessions: {
    ...AcpProviderCapabilitiesV2.sessions,
    supportsModelSwitchInSession: true,
  },
  tools: {
    ...AcpProviderCapabilitiesV2.tools,
    supportsMcpTools: true,
  },
} satisfies OrchestrationV2ProviderCapabilities;

function makeDshAcpAdapterFlavor(
  settings: DshSettings,
  environment: NodeJS.ProcessEnv,
): AcpAdapterV2Flavor {
  return {
    driver: DSH_DRIVER_KIND,
    runtimeHarness: "dsh",
    capabilities: DshProviderCapabilitiesV2,
    // dsh advertises `mcpCapabilities.http`, so T3's tools need no stdio bridge.
    mcpOverHttp: true,
    makeRuntime: ({ runtimePolicy, processEnvironment, ...input }) =>
      makeDshAcpRuntime({
        ...input,
        settings,
        environment: { ...environment, ...processEnvironment },
        sandboxMode: dshSandboxMode(runtimePolicy),
      }),
  };
}

export type DshAdapterV2DriverEnv =
  | ChildProcessSpawner.ChildProcessSpawner
  | SecureRandom.SecureRandom
  | FileSystem.FileSystem
  | IdAllocator.IdAllocatorV2
  | Path.Path
  | McpProviderSessions.McpProviderSessions
  | ProviderEventLoggers.ProviderEventLoggers
  | ProviderHost.ProviderHost;

export const DshAdapterV2Driver: ProviderAdapterDriver<DshSettings, DshAdapterV2DriverEnv> = {
  driverKind: DSH_DRIVER_KIND,
  configSchema: DshSettings,
  defaultConfig: (): DshSettings => DEFAULT_DSH_SETTINGS,
  create: Effect.fn("DshAdapterV2Driver.create")(
    function* (input: ProviderAdapterDriverCreateInput<DshSettings>) {
      const environment = yield* mergeProviderInstanceEnvironment(
        input.environment,
        yield* HostProcess.Environment,
      );
      const providerEventLoggers = yield* ProviderEventLoggers.ProviderEventLoggers;
      const makeNativeLogger = yield* makeAcpNativeLoggerFactory();
      return yield* makeAcpAdapterV2({
        instanceId: input.instanceId,
        flavor: makeDshAcpAdapterFlavor({ ...input.config, enabled: input.enabled }, environment),
        selfInvocation: yield* resolveSelfInvocation(),
        nativeLogging: (threadId) =>
          makeNativeLogger({
            nativeEventLogger: providerEventLoggers.native,
            provider: DSH_DRIVER_KIND,
            threadId,
          }),
      });
    },
    (effect, input) =>
      effect.pipe(
        Effect.mapError(
          (cause) =>
            new ProviderAdapterDriverCreateError({
              driver: DSH_DRIVER_KIND,
              instanceId: input.instanceId,
              detail: "Failed to create the dsh ACP adapter.",
              cause,
            }),
        ),
      ),
  ),
};
