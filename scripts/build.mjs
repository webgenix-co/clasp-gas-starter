import { cp, mkdir, readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';

import { build } from 'esbuild';

import {
  ENTRY_POINTS,
  assertEntryPoints,
  assertTemplatePresent,
  buildFooter,
  verifyBundle,
} from './build-lib.mjs';

const DIST = 'dist';
const REQUIRED_TEMPLATE = 'Index.html';

const entryModule = await import(new URL('../src/Code.ts', import.meta.url).href);
const exportedFunctions = Object.entries(entryModule)
  .filter(([, value]) => typeof value === 'function')
  .map(([name]) => name);
assertEntryPoints(exportedFunctions, ENTRY_POINTS);

const footer = buildFooter(ENTRY_POINTS);

await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });

await build({
  entryPoints: ['src/Code.ts'],
  outfile: join(DIST, 'Code.js'),
  bundle: true,
  format: 'iife',
  globalName: 'GasApp',
  platform: 'neutral',
  target: 'es2020',
  footer: { js: footer },
});

await cp('appsscript.json', join(DIST, 'appsscript.json'));

const templateFiles = await readdir('src/templates');
assertTemplatePresent(templateFiles, REQUIRED_TEMPLATE);

for (const file of templateFiles) {
  await cp(join('src/templates', file), join(DIST, file));
}

const bundle = await readFile(join(DIST, 'Code.js'), 'utf8');

if (/^\s*(import|export)\s/m.test(bundle)) {
  throw new Error('Build output contains import/export; Apps Script cannot load it');
}

verifyBundle(bundle, ENTRY_POINTS);
