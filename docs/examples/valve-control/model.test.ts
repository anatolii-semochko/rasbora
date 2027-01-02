import assert from "node:assert/strict";
import { test } from "node:test";
import { valveOpen } from "./model.ts";

test("the valve keeps its state inside the band", () => {
  assert.equal(valveOpen(20.4, 21, 0.5, false), true);
  assert.equal(valveOpen(21.2, 21, 0.5, true), true);
  assert.equal(valveOpen(21.6, 21, 0.5, true), false);
});
