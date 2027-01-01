import { test } from "node:test";
import assert from "node:assert/strict";
import { starterExpenses, monthlyBudget } from "../src/data.js";
import {
  getTotalExpenses,
  getCategoryExpenses,
  getExpenseBreakdown,
  getBudgetStatus,
  createExpenseStore,
} from "../src/expenses.js";

test("total matches the reference value", () => {
  assert.deepEqual(getTotalExpenses(starterExpenses), { currency: "INR", total: 13500, count: 10 });
});

test("category totals match the reference table", () => {
  const expected = { food: 2200, travel: 1800, shopping: 5500, entertainment: 2200, utilities: 1800 };
  for (const [category, total] of Object.entries(expected)) {
    assert.equal(getCategoryExpenses(starterExpenses, category).total, total, category);
  }
  assert.equal(getCategoryExpenses(starterExpenses, "  Food ").total, 2200);
});

test("unknown category is reported as not found, not zero", () => {
  const rent = getCategoryExpenses(starterExpenses, "rent");
  assert.equal(rent.found, false);
  assert.equal(rent.total, undefined);
  assert.ok(rent.recordedCategories.includes("food"));
});

test("breakdown groups by amount (not count) and finds the highest category", () => {
  const b = getExpenseBreakdown(starterExpenses);
  assert.equal(b.total, 13500);
  assert.deepEqual(b.highest, ["shopping"]);
  assert.deepEqual(b.categories[0], { category: "shopping", total: 5500, count: 2, sharePercent: 40.7 });
  assert.equal(b.categories.reduce((s, c) => s + c.total, 0), 13500);
});

test("budget status: remaining 6,500 and INR 8,000 exceeds by 1,500", () => {
  const status = getBudgetStatus(starterExpenses, monthlyBudget, 8000);
  assert.equal(status.remaining, 6500);
  assert.equal(status.overBudget, false);
  assert.deepEqual(status.proposedPurchase, { amount: 8000, remainingAfter: -1500, fitsInBudget: false, exceedsBudgetBy: 1500 });
  assert.equal(getBudgetStatus(starterExpenses, monthlyBudget, 6500).proposedPurchase.fitsInBudget, true);
});

test("edge cases: empty data and an already exceeded budget", () => {
  assert.equal(getTotalExpenses([]).total, 0);
  assert.deepEqual(getExpenseBreakdown([]).highest, []);
  const over = getBudgetStatus([{ id: 1, category: "rent", amount: 25000 }], 20000);
  assert.equal(over.remaining, -5000);
  assert.equal(over.overBudget, true);
  assert.equal(over.proposedPurchase, undefined);
});

test("store copies the starter data, so adds never mutate it", () => {
  const store = createExpenseStore(starterExpenses, monthlyBudget);
  store.add({ category: " Food ", amount: 100 });
  assert.equal(starterExpenses.length, 10);
  assert.equal(store.list().length, 11);
  assert.deepEqual(store.list().at(-1), { id: 11, category: "food", amount: 100 });
});
