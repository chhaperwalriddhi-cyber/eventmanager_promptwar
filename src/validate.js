'use strict';

const { isValidISODate, daysBetween } = require('./dates');

const LIMITS = {
  typeMin: 2,
  typeMax: 60,
  budgetMin: 1000,
  budgetMax: 1_000_000_000,
  guestsMin: 1,
  guestsMax: 10000,
  maxDaysAhead: 1095, // about 3 years
};

// Letters (any language), digits, spaces and a little punctuation. Blocks markup and prompt tricks.
const EVENT_TYPE_PATTERN = /^[\p{L}\p{M}\p{N} .,'&()/-]+$/u;

function toNumber(value) {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.trim() !== '') return Number(value.trim());
  return NaN;
}

/**
 * Validate and normalise the request body.
 * Returns { ok: true, value } or { ok: false, errors: { field: message } }.
 */
function validateInput(body, today) {
  const src = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const errors = {};

  const eventType = typeof src.eventType === 'string' ? src.eventType.trim().replace(/\s+/g, ' ') : '';
  if (eventType.length < LIMITS.typeMin || eventType.length > LIMITS.typeMax) {
    errors.eventType = `Enter an event type between ${LIMITS.typeMin} and ${LIMITS.typeMax} characters.`;
  } else if (!EVENT_TYPE_PATTERN.test(eventType)) {
    errors.eventType = 'Use letters, numbers and basic punctuation only.';
  }

  const date = typeof src.date === 'string' ? src.date.trim() : '';
  if (!isValidISODate(date)) {
    errors.date = 'Enter a valid date.';
  } else if (date < today) {
    errors.date = 'The event date cannot be in the past.';
  } else if (daysBetween(today, date) > LIMITS.maxDaysAhead) {
    errors.date = 'Choose a date within the next 3 years.';
  }

  const budgetRaw = toNumber(src.budget);
  if (!Number.isFinite(budgetRaw) || budgetRaw < LIMITS.budgetMin || budgetRaw > LIMITS.budgetMax) {
    errors.budget = `Enter a budget between ₹${LIMITS.budgetMin.toLocaleString('en-IN')} and ₹${LIMITS.budgetMax.toLocaleString('en-IN')}.`;
  }

  const guests = toNumber(src.guests);
  if (!Number.isInteger(guests) || guests < LIMITS.guestsMin || guests > LIMITS.guestsMax) {
    errors.guests = `Enter a whole number of guests between ${LIMITS.guestsMin} and ${LIMITS.guestsMax}.`;
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { eventType, date, budget: Math.round(budgetRaw), guests } };
}

module.exports = { validateInput, LIMITS };
