import { ProviderDriverKind } from "@t3tools/contracts";
import { defineProviderClient } from "@t3tools/provider-core/client";

import { DshSettings } from "./settings.ts";

const TILE =
  "M260 0H940A260 260 0 0 1 1200 260V940A260 260 0 0 1 940 1200H260A260 260 0 0 1 0 940V260A260 260 0 0 1 260 0Z";
// A shell prompt (`>_`), cut out of the tile so a monochrome icon still shows it.
const PROMPT = "M300 380L540 600L300 820L370 890L680 600L370 310ZM620 800H900V900H620Z";

export const dshClient = defineProviderClient({
  driverKind: ProviderDriverKind.make("dsh"),
  label: "dsh",
  modelFamilies: ["deepseek-"],
  featured: false,
  settingsSchema: DshSettings,
  environmentFields: [
    {
      name: "DSH_HOME",
      label: "dsh home",
      description: "Optional. Gives this instance its own dsh profiles, credentials and sessions.",
      placeholder: "~/.dsh",
    },
  ],
  icon: {
    viewBox: "0 0 1200 1200",
    fill: { light: "#4D6BFE", dark: "#4D6BFE" },
    paths: [{ d: `${TILE}${PROMPT}`, fillRule: "evenodd" }],
  },
});
