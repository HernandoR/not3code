// Fork-owned (see fork/README.md). This fork sends no product analytics and no agent feedback
// reports: every event is dropped here, before it is buffered, identified, or sent anywhere.
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { AnalyticsService } from "../telemetry/AnalyticsService.ts";

export const layer = Layer.succeed(
  AnalyticsService,
  AnalyticsService.of({
    record: Effect.fn("NoTelemetry.record")(() => Effect.succeed(false)),
    flush: Effect.void,
    recordOwners: Effect.fn("NoTelemetry.recordOwners")(() => Effect.void),
  }),
);
