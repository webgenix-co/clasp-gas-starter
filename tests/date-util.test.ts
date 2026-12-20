import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, daysBetween, formatDate } from '../src/utils/date-util.ts';

test('formatDate pads month and day', () => {
  assert.equal(formatDate(new Date(2026, 0, 5)), '2026-01-05');
  assert.equal(formatDate(new Date(2026, 11, 31)), '2026-12-31');
});

test('addDays crosses month and year boundaries', () => {
  assert.equal(formatDate(addDays(new Date(2026, 11, 31), 1)), '2027-01-01');
  assert.equal(formatDate(addDays(new Date(2026, 0, 31), 1)), '2026-02-01');
  assert.equal(formatDate(addDays(new Date(2026, 0, 1), -1)), '2025-12-31');
});

test('addDays does not mutate its input', () => {
  const original = new Date(2026, 5, 15);
  addDays(original, 7);
  assert.equal(formatDate(original), '2026-06-15');
});

test('daysBetween counts calendar days and may be negative', () => {
  assert.equal(daysBetween(new Date(2026, 0, 1), new Date(2026, 0, 31)), 30);
  assert.equal(daysBetween(new Date(2026, 0, 31), new Date(2026, 0, 1)), -30);
  assert.equal(daysBetween(new Date(2026, 0, 1), new Date(2027, 0, 1)), 365);
});
