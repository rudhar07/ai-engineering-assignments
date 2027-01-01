import { test } from "node:test";
import assert from "node:assert/strict";
import { inclusiveDays, checkPlanWindow, budgetFor } from "../utils/planDates.js";

const now = new Date("2026-03-10T18:30:00Z");

test("deadline four days after today gives 5 inclusive days", () => {
  assert.equal(inclusiveDays(new Date("2026-03-14T00:00:00Z"), now), 5);
});

test("deadline today gives 1 day, yesterday gives 0", () => {
  assert.equal(inclusiveDays(new Date("2026-03-10T00:00:00Z"), now), 1);
  assert.equal(inclusiveDays(new Date("2026-03-09T00:00:00Z"), now), 0);
});

test("counting works across a month boundary", () => {
  assert.equal(inclusiveDays(new Date("2026-03-02T00:00:00Z"), new Date("2026-02-27T23:59:00Z")), 4);
});

test("plan window rejects past deadlines and plans over 30 days", () => {
  assert.match(checkPlanWindow(0), /passed/);
  assert.match(checkPlanWindow(31), /30 days/);
  assert.equal(checkPlanWindow(1), null);
  assert.equal(checkPlanWindow(30), null);
});

test("budget multiplies days by hours per day", () => {
  const goal = { deadline: new Date("2026-03-14T00:00:00Z"), hoursPerDay: 1.5 };
  assert.deepEqual(budgetFor(goal, now), { days: 5, availableHours: 7.5 });
});
