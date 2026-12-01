import { assert, describe, it } from "@effect/vitest";
import * as Schema from "effect/Schema";
import type * as EffectAcpSchema from "effect-acp/compat";

import { DshSettings } from "../settings.ts";
import { buildDshAcpSpawnInput, dshSandboxMode } from "./acpSupport.ts";
import { dshModelsFromConfigOptions } from "./status.ts";

const decodeSettings = Schema.decodeUnknownSync(DshSettings);

// `configOptions` from `session/new` on dsh 0.2.2-rc.5 with the shipped acp profile. dsh names
// the model group with ACP v1's `group`; the compat type spells it `groupId`.
const DSH_CONFIG_OPTIONS: ReadonlyArray<EffectAcpSchema.SessionConfigOption> = [
  {
    id: "model",
    name: "Model",
    category: "model",
    type: "select",
    currentValue: '["deepseek-official","deepseek-v4-flash"]',
    options: [
      {
        groupId: "deepseek-official",
        name: "DeepSeek",
        options: [
          { value: '["deepseek-official","deepseek-v4-flash"]', name: "deepseek-v4-flash" },
          { value: '["deepseek-official","deepseek-v4-pro"]', name: "deepseek-v4-pro" },
        ],
      },
    ],
  },
  {
    id: "reasoning_effort",
    name: "Reasoning effort",
    category: "thought_level",
    type: "select",
    currentValue: "high",
    options: [
      { value: "off", name: "Off" },
      { value: "low", name: "Low" },
      { value: "high", name: "High" },
      { value: "max", name: "Max" },
    ],
  },
];

describe("DshDriver", () => {
  it("launches the configured profile with the thread's sandbox", () => {
    assert.deepEqual(
      buildDshAcpSpawnInput(
        decodeSettings({ profile: " " }),
        "/work",
        { PATH: "/bin" },
        "read-only",
      ),
      {
        command: "dsh",
        args: ["--profile", "acp"],
        cwd: "/work",
        env: { PATH: "/bin", DSH_PERMISSION_MODE: "read-only" },
      },
    );
    const custom = buildDshAcpSpawnInput(
      decodeSettings({ binaryPath: "/opt/dsh/bin/dsh", profile: "work-acp" }),
      "/work",
      {},
      "workspace-write",
      ["--patch", "/tmp/probe.json"],
    );
    assert.equal(custom.command, "/opt/dsh/bin/dsh");
    assert.deepEqual(custom.args, ["--profile", "work-acp", "--patch", "/tmp/probe.json"]);
  });

  it("maps permission modes onto dsh's sandbox, and overrides to read-only", () => {
    assert.equal(dshSandboxMode({ runtimeMode: "approval-required" }), "read-only");
    assert.equal(dshSandboxMode({ runtimeMode: "auto-accept-edits" }), "workspace-write");
    assert.equal(dshSandboxMode({ runtimeMode: "auto" }), "read-only");
    assert.equal(dshSandboxMode({ runtimeMode: "full-access" }), "danger-full-access");
    assert.equal(
      dshSandboxMode({ runtimeMode: "full-access", sandboxPolicy: "workspace-write" }),
      "read-only",
    );
  });

  it("lists the session's models with its reasoning levels", () => {
    const models = dshModelsFromConfigOptions(DSH_CONFIG_OPTIONS);
    assert.deepEqual(
      models.map(({ slug, name, isDefault }) => ({ slug, name, isDefault })),
      [
        {
          slug: '["deepseek-official","deepseek-v4-flash"]',
          name: "deepseek-v4-flash",
          isDefault: true,
        },
        {
          slug: '["deepseek-official","deepseek-v4-pro"]',
          name: "deepseek-v4-pro",
          isDefault: undefined,
        },
      ],
    );
    const effort = models[1]?.capabilities?.optionDescriptors?.[0];
    assert.equal(effort?.id, "reasoning_effort");
    assert.equal(effort?.type === "select" ? effort.role : undefined, "reasoning");
  });

  it("keeps dsh's own default when the session offers no model option", () => {
    assert.deepEqual(
      dshModelsFromConfigOptions([]).map((model) => model.slug),
      ["default"],
    );
  });
});
