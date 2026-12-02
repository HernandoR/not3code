// Fork-owned (see fork/README.md). The fork publishes no npm package, and npm's `t3` is upstream's:
// release lookups answer "not found" instead of asking npm about upstream's versions.
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { NpmRelease } from "../cloud/npmRelease.ts";

export const layer = Layer.succeed(
  NpmRelease,
  NpmRelease.of({ get: Effect.fn("NoNpmRelease.get")(() => Effect.succeed(null)) }),
);
