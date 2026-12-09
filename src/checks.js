'use strict';

const { isValidISODate } = require('./dates');
const { fmtINR } = require('./format');
const { normalizeBudget } = require('./budget');

/**
 * Deterministic checks that never depend on the model.
 * The Devil's Advocate agent reports these alongside its own findings.
 */
function autoChecks(sections, ctx) {
  const issues = [];
  const add = (section, code, problem, fix) => issues.push({ section, code, problem, fix, source: 'auto' });

  const budget = sections.budget || [];
  const sum = budget.reduce((s, i) => s + i.amount, 0);
  if (budget.length < 4) {
    add('budget', 'budget-count', `Only ${budget.length} budget categories were given.`, 'Use at least 4 categories.');
  }
  if (budget.length && sum !== ctx.budget) {
    add(
      'budget',
      'budget-sum',
      `Budget items add up to ${fmtINR(sum)} but the total budget is ${fmtINR(ctx.budget)}.`,
      `Change the amounts so they add up to exactly ${fmtINR(ctx.budget)}.`,
    );
  }
  if (budget.length && !budget.some((i) => /contingen/i.test(i.category))) {
    add('budget', 'budget-contingency', 'There is no contingency reserve.', 'Add a Contingency category of 5 to 10 percent.');
  }

  const checklist = sections.checklist || [];
  if (checklist.length < 5) {
    add('checklist', 'checklist-count', `Only ${checklist.length} checklist tasks were given.`, 'Provide at least 8 tasks.');
  }
  const badDates = checklist.filter((i) => !isValidISODate(i.due) || i.due < ctx.today || i.due > ctx.date);
  if (badDates.length) {
    add(
      'checklist',
      'checklist-dates',
      `${badDates.length} checklist task(s) have a due date that is invalid or outside ${ctx.today} to ${ctx.date} (for example: "${badDates[0].task}").`,
      `Give every task a YYYY-MM-DD due date between ${ctx.today} and ${ctx.date}.`,
    );
  }

  const schedule = sections.schedule || [];
  if (schedule.length < 4) {
    add('schedule', 'schedule-count', `Only ${schedule.length} schedule entries were given.`, 'Provide at least 6 entries covering the whole event day.');
  }

  return issues;
}

/**
 * Last-resort fixes applied by code when the agents could not resolve a problem.
 * Returns a list of human-readable descriptions of what was changed.
 */
function repair(sections, ctx) {
  const fixes = [];

  if (sections.budget && sections.budget.length) {
    const sum = sections.budget.reduce((s, i) => s + i.amount, 0);
    if (sum !== ctx.budget) {
      sections.budget = normalizeBudget(sections.budget, ctx.budget);
      fixes.push(`Rescaled the budget so it adds up to exactly ${fmtINR(ctx.budget)}.`);
    }
  }

  if (sections.checklist && sections.checklist.length) {
    let changed = 0;
    sections.checklist = sections.checklist
      .map((i) => {
        let due = i.due;
        if (!isValidISODate(due)) due = ctx.date;
        if (due < ctx.today) due = ctx.today;
        if (due > ctx.date) due = ctx.date;
        if (due !== i.due) changed += 1;
        return { ...i, due };
      })
      .sort((a, b) => a.due.localeCompare(b.due));
    if (changed) fixes.push(`Moved ${changed} checklist due date(s) into the allowed range.`);
  }

  return fixes;
}

module.exports = { autoChecks, repair };
