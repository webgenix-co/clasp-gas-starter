import assert from 'node:assert/strict';
import { test } from 'node:test';

import { doGet, hello, today } from '../src/Code.ts';
import { formatDate } from '../src/utils/date-util.ts';
import { createFakeHtmlService, createFakePropertiesService, stubGlobal } from './helpers/gas.ts';

test('doGet renders Index and sets a title', (t) => {
  t.after(stubGlobal('HtmlService', createFakeHtmlService()));
  const output = doGet({} as GoogleAppsScript.Events.DoGet);
  assert.equal((output as unknown as { fileName: string }).fileName, 'Index');
  assert.equal(output.getTitle(), 'clasp-gas-starter');
});

test('hello uses the configured greeting', (t) => {
  t.after(
    stubGlobal(
      'PropertiesService',
      createFakePropertiesService({
        APP_CONFIG: JSON.stringify({ greeting: 'Kumusta', sheetId: null }),
      }),
    ),
  );
  assert.equal(hello('Juan'), 'Kumusta, Juan');
});

test('hello defaults to the world', (t) => {
  t.after(stubGlobal('PropertiesService', createFakePropertiesService()));
  assert.equal(hello(), 'Hello from Apps Script, world');
});

test('today returns the formatted current date', () => {
  assert.equal(today(), formatDate(new Date()));
});
