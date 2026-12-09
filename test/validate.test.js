'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateInput } = require('../src/validate');
const { isValidISODate, daysBetween, addDays } = require('../src/dates');

const TODAY = '2026-12-09';
const good = { eventType: 'Birthday party', date: '2026-12-20', budget: 50000, guests: 40 };

test('accepts a valid request and normalises it', () => {
  const r = validateInput({ ...good, eventType: '  Birthday   party ', budget: '50000', guests: '40' }, TODAY);
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, good);
});

test('accepts an event today', () => {
  assert.equal(validateInput({ ...good, date: TODAY }, TODAY).ok, true);
});

test('rejects a past date', () => {
  const r = validateInput({ ...good, date: '2026-12-08' }, TODAY);
  assert.equal(r.ok, false);
  assert.ok(r.errors.date);
});

test('rejects impossible and badly formatted dates', () => {
  for (const date of ['2026-02-30', '20-12-2026', 'tomorrow', '', null]) {
    assert.ok(validateInput({ ...good, date }, TODAY).errors.date, `date ${date}`);
  }
});

test('rejects a date more than 3 years away', () => {
  assert.ok(validateInput({ ...good, date: '2031-01-01' }, TODAY).errors.date);
});

test('rejects bad budgets', () => {
  for (const budget of [-5, 0, 999, 'abc', '', null, NaN, Infinity, 2e9]) {
    assert.ok(validateInput({ ...good, budget }, TODAY).errors.budget, `budget ${budget}`);
  }
});

test('rejects bad guest counts', () => {
  for (const guests of [0, -1, 1.5, 10001, 'many', '', null]) {
    assert.ok(validateInput({ ...good, guests }, TODAY).errors.guests, `guests ${guests}`);
  }
});

test('rejects markup and prompt-injection style event types', () => {
  for (const eventType of ['<script>alert(1)</script>', 'Party {"ignore":"all"}', 'a', 'x'.repeat(61), '']) {
    assert.ok(validateInput({ ...good, eventType }, TODAY).errors.eventType, `type ${eventType}`);
  }
});

test('accepts non-English event types', () => {
  assert.equal(validateInput({ ...good, eventType: 'शादी समारोह' }, TODAY).ok, true);
});

test('handles a missing or non-object body', () => {
  for (const body of [undefined, null, 'x', 5, []]) {
    const r = validateInput(body, TODAY);
    assert.equal(r.ok, false);
    assert.equal(Object.keys(r.errors).length, 4);
  }
});

test('date helpers', () => {
  assert.equal(isValidISODate('2028-02-29'), true);
  assert.equal(isValidISODate('2027-02-29'), false);
  assert.equal(daysBetween('2026-12-09', '2026-12-20'), 11);
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
});
