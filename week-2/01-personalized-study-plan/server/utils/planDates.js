export const MAX_PLAN_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

function utcMidnight(date) {
  const d = new Date(date);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

// Number of calendar days from today to the deadline, counting both ends (UTC).
// Deadline today = 1, deadline tomorrow = 2, deadline yesterday = 0.
export function inclusiveDays(deadline, now = new Date()) {
  return Math.round((utcMidnight(deadline) - utcMidnight(now)) / DAY_MS) + 1;
}

// Returns an error message if the goal cannot get an AI plan, otherwise null.
export function checkPlanWindow(days) {
  if (days < 1) return "The goal deadline has already passed";
  if (days > MAX_PLAN_DAYS) return `AI plans support at most ${MAX_PLAN_DAYS} days`;
  return null;
}

export function budgetFor(goal, now = new Date()) {
  const days = inclusiveDays(goal.deadline, now);
  const availableHours = Math.round(days * goal.hoursPerDay * 100) / 100;
  return { days, availableHours };
}
