import assert from "node:assert/strict";
import test from "node:test";
import { assertExecutionTransition, canTransitionExecution, canTransitionWorkItem, validateTransitionHistory } from "../../src/core/lifecycle.mjs";

test("legal transitions are accepted", () => {
  assert.equal(canTransitionWorkItem("ready", "in_progress"), true);
  assert.equal(canTransitionExecution("running", "evidence_returned"), true);
  assert.equal(validateTransitionHistory([{ from: "registered", to: "running" }, { from: "running", to: "failed" }], "execution"), true);
});

test("illegal transitions are rejected", () => {
  assert.equal(canTransitionWorkItem("planned", "closed"), false);
  assert.equal(canTransitionExecution("registered", "verified"), false);
  assert.throws(() => assertExecutionTransition("closed", "running"), /Illegal execution transition/);
  assert.throws(() => canTransitionExecution("invented", "running"), /Unknown execution status/);
  assert.equal(validateTransitionHistory([{ from: "registered", to: "running" }, { from: "evidence_returned", to: "verification_pending" }], "execution"), false);
});
