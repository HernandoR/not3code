// Fork-owned. Run with `node --test fork/migration-ceiling.test.ts`.
import * as NodeAssert from "node:assert/strict";
import * as NodeTest from "node:test";

import { checkMigrationCeiling } from "./migration-ceiling.ts";

const source = (...ids: number[]) =>
  ids.map((id) => `  [${id}, "Name${id}", Migration${String(id).padStart(4, "0")}],`).join("\n");

NodeTest.test("head equal to the ceiling passes", () => {
  NodeAssert.equal(checkMigrationCeiling(source(118, 119), 119), null);
});

NodeTest.test("head above the ceiling fails and names both numbers", () => {
  const message = checkMigrationCeiling(source(119, 120), 119);
  NodeAssert.ok(message !== null);
  NodeAssert.match(message, /120/);
  NodeAssert.match(message, /119/);
});

NodeTest.test("no migration ids found fails", () => {
  NodeAssert.ok(checkMigrationCeiling("export const x = 1;", 119) !== null);
});
