import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  ENTRY_POINTS,
  assertEntryPoints,
  assertTemplatePresent,
  buildFooter,
  verifyBundle,
} from '../scripts/build-lib.mjs';

test('ENTRY_POINTS lists the GAS entry functions', () => {
  assert.deepEqual(ENTRY_POINTS, ['doGet', 'hello', 'today']);
});

test('assertEntryPoints rejects an export missing from the footer list', () => {
  assert.throws(
    () => assertEntryPoints(['doGet', 'hello', 'today', 'extra'], ENTRY_POINTS),
    /extra/,
  );
});

test('assertEntryPoints rejects a footer entry that is not exported', () => {
  assert.throws(() => assertEntryPoints(['doGet', 'hello'], ENTRY_POINTS), /today/);
});

test('assertEntryPoints accepts matching sets regardless of order', () => {
  assert.doesNotThrow(() => assertEntryPoints(['today', 'doGet', 'hello'], ENTRY_POINTS));
});

test('buildFooter declares one top-level function per entry point', () => {
  const footer = buildFooter(['doGet']);
  assert.match(footer, /^function doGet\(\.\.\.args\) \{ return GasApp\.doGet\(\.\.\.args\); \}$/m);
});

test('verifyBundle rejects a bundle without global entry points', () => {
  const bundle =
    'var GasApp = { doGet() { return 1; }, hello() { return 2; }, today() { return 3; } };';
  assert.throws(() => verifyBundle(bundle, ENTRY_POINTS), /doGet/);
});

test('verifyBundle accepts a bundle with global entry points', () => {
  const bundle = [
    'var GasApp = { doGet() { return 1; }, hello() { return 2; }, today() { return 3; } };',
    buildFooter(ENTRY_POINTS),
  ].join('\n');
  assert.doesNotThrow(() => verifyBundle(bundle, ENTRY_POINTS));
});

test('assertTemplatePresent requires the requested template file', () => {
  assert.doesNotThrow(() => assertTemplatePresent(['Index.html', 'Styles.html'], 'Index.html'));
  assert.throws(() => assertTemplatePresent(['Styles.html'], 'Index.html'), /Index\.html/);
});
