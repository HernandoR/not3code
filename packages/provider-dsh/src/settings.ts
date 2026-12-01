/**
 * dsh (DeepSeek Harness) instance settings. Shared by the server driver and
 * the client settings form, so it holds only browser-safe schema code.
 *
 * @module provider-dsh/settings
 */
import {
  CustomModelSetting,
  makeBinaryPathSetting,
  makeProviderSettingsSchema,
} from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

export const DSH_DEFAULT_PROFILE = "acp";

export const DshSettings = makeProviderSettingsSchema(
  {
    enabled: Schema.Boolean.pipe(
      Schema.withDecodingDefault(Effect.succeed(false)),
      Schema.annotateKey({ providerSettingsForm: { hidden: true } }),
    ),
    binaryPath: makeBinaryPathSetting("dsh").pipe(
      Schema.annotateKey({
        title: "Binary path",
        description: "Path to the dsh binary.",
        providerSettingsForm: { placeholder: "dsh", clearWhenEmpty: "omit" },
      }),
    ),
    // Same shape as a binary path: trimmed, and blank falls back to the default.
    profile: makeBinaryPathSetting(DSH_DEFAULT_PROFILE).pipe(
      Schema.annotateKey({
        title: "Profile",
        description: "dsh profile that serves ACP. Defaults to the shipped acp profile.",
        providerSettingsForm: { placeholder: DSH_DEFAULT_PROFILE, clearWhenEmpty: "omit" },
      }),
    ),
    customModels: Schema.Array(CustomModelSetting).pipe(
      Schema.withDecodingDefault(Effect.succeed([])),
      Schema.annotateKey({ providerSettingsForm: { hidden: true } }),
    ),
  },
  {
    order: ["binaryPath", "profile"],
  },
);
export type DshSettings = typeof DshSettings.Type;
