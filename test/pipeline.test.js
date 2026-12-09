'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { runPipeline } = require('../src/pipeline');
const { createDemoEngine } = require('../src/demo');
const { autoChecks } = require('../src/checks');

const TODAY = '2026-12-09';
const input = { eventType: 'Birthday party', date: '2026-12-20', budget: 100000, guests: 50 };
const sum = (items) => items.reduce((s, i) => s + i.amount, 0);

const tasks = ['schedule', 'budget', 'checklist'].map((section) => ({ section, instruction: `do ${section}` }));
const schedule = ['09:00', '10:00', '12:00', '15:00'].map((time) => ({ time, activity: 'x', notes: '' }));
const checklist = Array.from({ length: 6 }, (_, i) => ({ task: `t${i}`, due: '2026-12-15', priority: 'high', category: 'c' }));
const budget = (venue) => [
  { category: 'Venue', amount: venue },
  { category: 'Catering', amount: 40000 },
  { category: 'Decor', amount: 20000 },
  { category: 'Contingency', amount: 10000 },
];

/** Fake agents: the Workhorse gets the budget wrong until the reviewer sends it back. */
function fakeEngine({ fixesOnFeedback }) {
  return {
    mode: 'test',
    assign: async () => ({ summary: 'plan', tasks }),
    draft: async (ctx, task, feedback = []) => {
      if (task.section === 'schedule') return { items: schedule };
      if (task.section === 'checklist') return { items: checklist };
      const fixed = fixesOnFeedback && feedback.length > 0;
      return { items: budget(fixed ? 30000 : 45000) };
    },
    review: async () => ({ issues: [] }),
  };
}

test('Devil\'s Advocate catches a bad budget and the Workhorse fixes it', async () => {
  const r = await runPipeline({ input, engine: fakeEngine({ fixesOnFeedback: true }), today: TODAY });
  assert.equal(sum(r.plan.budget), input.budget);
  assert.equal(r.stats.revisionRounds, 1);
  assert.equal(r.stats.issuesFound, 1);
  assert.equal(r.stats.issuesFixed, 1);
  assert.deepEqual(r.unresolved, []);
  assert.ok(r.log.some((l) => l.agent === "Devil's Advocate" && /problem/.test(l.text)));
  assert.ok(r.log.some((l) => l.agent === 'Workhorse' && /Revising/.test(l.text)));
});

test('if the Workhorse never fixes it, code repairs it after the last round', async () => {
  const r = await runPipeline({ input, engine: fakeEngine({ fixesOnFeedback: false }), today: TODAY });
  assert.equal(r.stats.revisionRounds, 2);
  assert.equal(sum(r.plan.budget), input.budget);
  assert.ok(r.log.some((l) => l.agent === 'System'));
  assert.deepEqual(autoChecks(r.plan, r.input), []);
});

test('model-reported issues that stay open are returned honestly', async () => {
  const engine = fakeEngine({ fixesOnFeedback: true });
  engine.review = async () => ({ issues: [{ section: 'schedule', problem: 'Dinner is before setup.', fix: 'Reorder.', source: 'devil' }] });
  const r = await runPipeline({ input, engine, today: TODAY });
  assert.equal(r.unresolved.length, 1);
  assert.equal(r.unresolved[0].section, 'schedule');
});

test('the rule-based engine produces a valid plan with no issues', async () => {
  for (const eventType of ['Wedding', 'Corporate conference', 'Birthday party', 'Book club']) {
    const r = await runPipeline({ input: { ...input, eventType }, engine: createDemoEngine(), today: TODAY });
    assert.equal(r.stats.issuesFound, 0, eventType);
    assert.equal(sum(r.plan.budget), input.budget, eventType);
    assert.deepEqual(autoChecks(r.plan, r.input), [], eventType);
  }
});

test('short notice and same-day events still produce valid due dates', async () => {
  for (const date of [TODAY, '2026-12-10', '2026-12-14']) {
    const r = await runPipeline({ input: { ...input, date }, engine: createDemoEngine(), today: TODAY });
    assert.deepEqual(autoChecks(r.plan, r.input), [], date);
  }
});

test('low budget per guest shifts money toward food', async () => {
  const rich = await runPipeline({ input: { ...input, budget: 1000000, guests: 100 }, engine: createDemoEngine(), today: TODAY });
  const lean = await runPipeline({ input: { ...input, budget: 30000, guests: 100 }, engine: createDemoEngine(), today: TODAY });
  const share = (r) => r.plan.budget.find((b) => /food/i.test(b.category)).percent;
  assert.ok(share(lean) > share(rich));
});
