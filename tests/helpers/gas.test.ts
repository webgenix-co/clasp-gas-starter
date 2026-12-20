import assert from 'node:assert/strict';
import { test } from 'node:test';

import { stubGlobal } from './gas.ts';

test('stubGlobal installs a fake and restores absence', () => {
  const restore = stubGlobal('PropertiesService', { marker: 1 });
  const installed = (globalThis as unknown as { PropertiesService: { marker: number } })
    .PropertiesService;
  assert.equal(installed.marker, 1);
  restore();
  assert.equal('PropertiesService' in globalThis, false);
});

test('stubGlobal restores a previous value', () => {
  const store = globalThis as unknown as Record<string, unknown>;
  const original = { marker: 'original' };
  store.PropertiesService = original;
  const restore = stubGlobal('PropertiesService', { marker: 'fake' });
  restore();
  assert.equal(store.PropertiesService, original);
  delete store.PropertiesService;
});
