import assert from "node:assert/strict";
import test from "node:test";

import { validateWorkItemStatusUpdate } from "../../src/core/work-items.mjs";

function item(overrides = {}) {
  return {
    deliveryStatus: "ready",
    assuranceLevel: "unverified",
    ...overrides,
  };
}

test("delivery transitions are explicit and idempotent", () => {
  const expected = [
    ["planned", "ready"],
    ["ready", "in_progress"],
    ["in_progress", "implemented"],
    ["implemented", "integrated"],
    ["integrated", "closed"],
  ];
  for (const [from, to] of expected) {
    assert.equal(validateWorkItemStatusUpdate(item({ deliveryStatus: from }), { deliveryStatus: to }).deliveryStatus, to);
    assert.equal(validateWorkItemStatusUpdate(item({ deliveryStatus: from }), { deliveryStatus: from }).deliveryStatus, from);
  }
  assert.throws(
    () => validateWorkItemStatusUpdate(item({ deliveryStatus: "ready" }), { deliveryStatus: "implemented" }),
    /Illegal delivery transition/,
  );
  assert.throws(
    () => validateWorkItemStatusUpdate(item({ deliveryStatus: "implemented" }), { deliveryStatus: "in_progress" }),
    /Illegal delivery transition/,
  );
});

test("closed and cancelled are terminal", () => {
  for (const deliveryStatus of ["closed", "cancelled"]) {
    assert.throws(
      () => validateWorkItemStatusUpdate(item({ deliveryStatus }), { deliveryStatus: "ready" }),
      /terminal/,
    );
    assert.equal(
      validateWorkItemStatusUpdate(item({ deliveryStatus }), { deliveryStatus }).deliveryStatus,
      deliveryStatus,
    );
  }
});

test("assurance is monotonic and independent from delivery", () => {
  const upgraded = validateWorkItemStatusUpdate(
    item({ deliveryStatus: "in_progress", assuranceLevel: "static_checked" }),
    { assuranceLevel: "integration_tested" },
  );
  assert.equal(upgraded.deliveryStatus, "in_progress");
  assert.equal(upgraded.assuranceLevel, "integration_tested");

  const deliveryOnly = validateWorkItemStatusUpdate(
    item({ deliveryStatus: "in_progress", assuranceLevel: "unit_tested" }),
    { deliveryStatus: "implemented" },
  );
  assert.equal(deliveryOnly.assuranceLevel, "unit_tested");
  assert.throws(
    () => validateWorkItemStatusUpdate(item({ assuranceLevel: "integration_tested" }), { assuranceLevel: "unit_tested" }),
    /cannot downgrade/,
  );
  assert.equal(
    validateWorkItemStatusUpdate(item({ assuranceLevel: "unit_tested" }), { assuranceLevel: "unit_tested" }).assuranceLevel,
    "unit_tested",
  );
});

test("a status update requires at least one field and rejects unknown values", () => {
  assert.throws(() => validateWorkItemStatusUpdate(item(), {}), /At least one/);
  assert.throws(() => validateWorkItemStatusUpdate(item(), { assuranceLevel: "guessed" }), /Unknown assurance/);
  assert.throws(() => validateWorkItemStatusUpdate(item(), { deliveryStatus: "done" }), /Illegal delivery transition/);
});
