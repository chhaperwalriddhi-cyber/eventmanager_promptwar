'use strict';

const { percentOf } = require('./sanitize');

/**
 * Scale budget amounts so they add up to exactly `total`.
 * Proportional scaling; the rounding remainder goes to the largest category.
 */
function normalizeBudget(items, total) {
  if (!items.length) return items;
  const sum = items.reduce((s, i) => s + i.amount, 0);
  if (sum === total) return items;

  let scaled;
  if (sum <= 0) {
    const even = Math.floor(total / items.length);
    scaled = items.map((i) => ({ ...i, amount: even }));
  } else {
    scaled = items.map((i) => ({ ...i, amount: Math.floor((i.amount * total) / sum) }));
  }

  const remainder = total - scaled.reduce((s, i) => s + i.amount, 0);
  let largest = 0;
  scaled.forEach((i, idx) => {
    if (i.amount > scaled[largest].amount) largest = idx;
  });
  scaled[largest].amount += remainder;

  return scaled.map((i) => ({ ...i, percent: percentOf(i.amount, total) }));
}

module.exports = { normalizeBudget };
