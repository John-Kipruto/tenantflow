import { test } from "node:test";
import assert from "node:assert/strict";
import { canTransition } from "../src/workflow";
test("approval lifecycle", () => {
  assert.ok(canTransition("DRAFT", "SUBMITTED"));
  assert.ok(canTransition("SUBMITTED", "APPROVED"));
  assert.ok(!canTransition("DRAFT", "APPROVED"));
  assert.ok(!canTransition("APPROVED", "DRAFT"));
});
