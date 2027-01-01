import { CURRENCY } from "./data.js";

// Deterministic business logic. The LLM never does this arithmetic.

export function normaliseCategory(category) {
  return String(category ?? "").trim().toLowerCase();
}

function sum(expenses) {
  return expenses.reduce((total, e) => total + e.amount, 0);
}

export function getTotalExpenses(expenses) {
  return { currency: CURRENCY, total: sum(expenses), count: expenses.length };
}

export function getCategoryExpenses(expenses, category) {
  const wanted = normaliseCategory(category);
  const matches = expenses.filter((e) => e.category === wanted);

  if (matches.length === 0) {
    return {
      found: false,
      category: wanted,
      message: "No expenses are recorded in this category.",
      recordedCategories: [...new Set(expenses.map((e) => e.category))],
    };
  }
  return { found: true, currency: CURRENCY, category: wanted, total: sum(matches), count: matches.length };
}

export function getExpenseBreakdown(expenses) {
  const totals = {};
  for (const e of expenses) {
    totals[e.category] ??= { category: e.category, total: 0, count: 0 };
    totals[e.category].total += e.amount;
    totals[e.category].count += 1;
  }

  const grandTotal = sum(expenses);
  const categories = Object.values(totals)
    .map((c) => ({ ...c, sharePercent: grandTotal ? Math.round((c.total / grandTotal) * 1000) / 10 : 0 }))
    .sort((a, b) => b.total - a.total);

  const top = categories[0]?.total ?? 0;
  const highest = categories.filter((c) => c.total === top && top > 0).map((c) => c.category);

  return { currency: CURRENCY, total: grandTotal, categories, highest };
}

export function getBudgetStatus(expenses, budget, proposedAmount) {
  const totalSpent = sum(expenses);
  const remaining = budget - totalSpent;
  const status = {
    currency: CURRENCY,
    budget,
    totalSpent,
    remaining,
    percentUsed: Math.round((totalSpent / budget) * 1000) / 10,
    overBudget: remaining < 0,
  };

  if (proposedAmount !== undefined) {
    const remainingAfter = remaining - proposedAmount;
    status.proposedPurchase = {
      amount: proposedAmount,
      remainingAfter,
      fitsInBudget: remainingAfter >= 0,
      exceedsBudgetBy: remainingAfter < 0 ? -remainingAfter : 0,
    };
  }
  return status;
}

// In-memory store so the optional add_expense tool never touches the frozen starter array.
// Data resets every time the server restarts.
export function createExpenseStore(initial, budget) {
  const expenses = initial.map((e) => ({ ...e }));
  return {
    budget,
    list: () => expenses.map((e) => ({ ...e })),
    add({ category, amount }) {
      const entry = { id: Math.max(0, ...expenses.map((e) => e.id)) + 1, category: normaliseCategory(category), amount };
      expenses.push(entry);
      return { ...entry };
    },
  };
}
