'use strict';

// Model output is untrusted. Everything is coerced to a known shape and size here.

const SECTIONS = ['schedule', 'budget', 'checklist'];
const MAX_ITEMS = 40;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const PRIORITIES = ['high', 'medium', 'low'];

function clean(value, max = 200) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function pickArray(section, data) {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.items)) return data.items;
  if (data && Array.isArray(data[section])) return data[section];
  return [];
}

function percentOf(amount, total) {
  return total > 0 ? Math.round((amount / total) * 1000) / 10 : 0;
}

function sanitizeSection(section, data, ctx) {
  const raw = pickArray(section, data).slice(0, MAX_ITEMS);

  if (section === 'schedule') {
    return raw
      .map((i) => ({ time: clean(i && i.time, 5), activity: clean(i && i.activity, 120), notes: clean(i && i.notes, 200) }))
      .filter((i) => TIME_PATTERN.test(i.time) && i.activity)
      .sort((a, b) => a.time.localeCompare(b.time));
  }

  if (section === 'budget') {
    return raw
      .map((i) => ({
        category: clean(i && i.category, 80),
        amount: Math.round(Number(i && i.amount)),
        note: clean(i && i.note, 200),
      }))
      .filter((i) => i.category && Number.isFinite(i.amount) && i.amount >= 0)
      .map((i) => ({ ...i, percent: percentOf(i.amount, ctx.budget) }));
  }

  if (section === 'checklist') {
    return raw
      .map((i) => ({
        task: clean(i && i.task, 160),
        due: clean(i && i.due, 10),
        priority: PRIORITIES.includes(clean(i && i.priority, 10).toLowerCase()) ? clean(i.priority, 10).toLowerCase() : 'medium',
        category: clean(i && i.category, 60),
      }))
      .filter((i) => i.task)
      .sort((a, b) => a.due.localeCompare(b.due));
  }

  return [];
}

module.exports = { SECTIONS, clean, sanitizeSection, percentOf };
