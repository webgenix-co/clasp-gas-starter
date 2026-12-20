import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DEFAULT_CONFIG, loadConfig, saveConfig } from '../src/services/sample-svc.ts';
import { createFakePropertiesService, stubGlobal } from './helpers/gas.ts';

const CONFIG_KEY = 'APP_CONFIG';

function installProperties(seed: Record<string, string> = {}): () => void {
  return stubGlobal('PropertiesService', createFakePropertiesService(seed));
}

test('loadConfig returns defaults when nothing is stored', (t) => {
  t.after(installProperties());
  assert.deepEqual(loadConfig(), DEFAULT_CONFIG);
});

test('saveConfig round-trips through loadConfig', (t) => {
  t.after(installProperties());
  saveConfig({ greeting: 'Kumusta', sheetId: 'sheet-123' });
  assert.deepEqual(loadConfig(), { greeting: 'Kumusta', sheetId: 'sheet-123' });
});

test('loadConfig rejects malformed JSON', (t) => {
  t.after(installProperties({ [CONFIG_KEY]: '{not json' }));
  assert.throws(() => loadConfig(), /Invalid config JSON/);
});

test('loadConfig falls back field-wise on wrong shapes', (t) => {
  t.after(installProperties({ [CONFIG_KEY]: JSON.stringify({ greeting: 42, sheetId: 'abc' }) }));
  assert.deepEqual(loadConfig(), { greeting: DEFAULT_CONFIG.greeting, sheetId: 'abc' });
});

test('loadConfig rejects an empty stored value as invalid JSON', (t) => {
  t.after(installProperties({ [CONFIG_KEY]: '' }));
  assert.throws(() => loadConfig(), /Invalid config JSON/);
});

test('loadConfig rejects JSON null', (t) => {
  t.after(installProperties({ [CONFIG_KEY]: 'null' }));
  assert.throws(() => loadConfig(), /Invalid config JSON/);
});

test('loadConfig returns defaults for a JSON array', (t) => {
  t.after(installProperties({ [CONFIG_KEY]: '[]' }));
  assert.deepEqual(loadConfig(), DEFAULT_CONFIG);
});

test('loadConfig keeps the default for a missing sheetId', (t) => {
  t.after(installProperties({ [CONFIG_KEY]: JSON.stringify({ greeting: 'Hi' }) }));
  assert.deepEqual(loadConfig(), { greeting: 'Hi', sheetId: null });
});
