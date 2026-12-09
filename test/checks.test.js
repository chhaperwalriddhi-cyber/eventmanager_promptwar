'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeBudget } = require('../src/budget');
const { autoChecks, repair } = require('../src/checks');
const { sanitizeSection } = require('../src/sanitize');

const ctx = { today: '2026-12-09', date: '2026-12-20', budget: 100000, guests: 50 };
const sum = (items) => items.reduce((s, i) => s + i.amount, 0);

const goodSections = () => ({
  schedule: ['09:00', '10:00', '12:00', '15:00'].map((time) => ({ time, activity: 'x', notes: '' })),
  budget: [
    { category: 'Venue', amount: 30000, percent: 30, note: '' },
    { category: 'Catering', amount: 40000, percent: 40, note: '' },
    { category: 'Decor', amount: 20000, percent: 20, note: '' },
    { category: 'Contingency', amount: 10000, percent: 10, note: '' },
  ],
  checklist: Array.from({ length: 6 }, (_, i) => ({ task: `t${i}`, due: '2026-12-15', priority: 'high', category: 'c' })),
});

test('normalizeBudget makes amounts add up exactly', () => {
  for (const total of [100000, 99999, 12345, 7]) {
    const items = [{ category: 'a', amount: 3333 }, { category: 'b', amount: 6667 }, { category: 'c', amount: 1 }];
    assert.equal(sum(normalizeBudget(items, total)), total);
  }
});

test('normalizeBudget handles all-zero amounts and empty input', () => {
  assert.equal(sum(normalizeBudget([{ category: 'a', amount: 0 }, { category: 'b', amount: 0 }], 1001)), 1001);
  assert.deepEqual(normalizeBudget([], 100), []);
});

test('a correct plan has no automated issues', () => {
  assert.deepEqual(autoChecks(goodSections(), ctx), []);
});

test('flags a budget that does not add up', () => {
  const s = goodSections();
  s.budget[0].amount = 40000;
  const issues = autoChecks(s, ctx);
  assert.ok(issues.some((i) => i.code === 'budget-sum'));
});

test('flags missing contingency', () => {
  const s = goodSections();
  s.budget[3].category = 'Misc';
  assert.ok(autoChecks(s, ctx).some((i) => i.code === 'budget-contingency'));
});

test('flags checklist dates in the past, after the event, or invalid', () => {
  for (const due of ['2026-12-01', '2026-12-25', 'soon']) {
    const s = goodSections();
    s.checklist[0].due = due;
    assert.ok(autoChecks(s, ctx).some((i) => i.code === 'checklist-dates'), due);
  }
});

test('repair fixes the budget and the dates', () => {
  const s = goodSections();
  s.budget[0].amount = 55555;
  s.checklist[0].due = '2026-12-01';
  s.checklist[1].due = '2027-01-01';
  s.checklist[2].due = 'nope';
  const fixes = repair(s, ctx);
  assert.equal(fixes.length, 2);
  assert.deepEqual(autoChecks(s, ctx), []);
});

test('sanitizeSection drops junk and coerces types', () => {
  const budget = sanitizeSection(
    'budget',
    { items: [{ category: ' Venue ', amount: '1234.6' }, { category: '', amount: 5 }, { category: 'Bad', amount: -1 }, null] },
    ctx,
  );
  assert.equal(budget.length, 1);
  assert.equal(budget[0].amount, 1235);

  const schedule = sanitizeSection('schedule', [{ time: '25:00', activity: 'x' }, { time: '14:00', activity: 'b' }, { time: '09:00', activity: 'a' }], ctx);
  assert.deepEqual(schedule.map((i) => i.time), ['09:00', '14:00']);

  const checklist = sanitizeSection('checklist', { items: [{ task: 'A<b>', due: '2026-12-10', priority: 'URGENT' }] }, ctx);
  assert.equal(checklist[0].priority, 'medium');

  assert.deepEqual(sanitizeSection('checklist', 'not json', ctx), []);
});
