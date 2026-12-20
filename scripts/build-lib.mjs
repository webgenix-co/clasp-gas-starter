import { runInNewContext } from 'node:vm';

export const ENTRY_POINTS = ['doGet', 'hello', 'today'];

/** Footer of real top-level function declarations; Apps Script only lists these. */
export function buildFooter(entryPoints) {
  return entryPoints
    .map((name) => `function ${name}(...args) { return GasApp.${name}(...args); }`)
    .join('\n');
}

/** Fails when the entry module's exported functions and the footer list diverge. */
export function assertEntryPoints(exportedNames, entryPoints) {
  const exported = new Set(exportedNames);
  const declared = new Set(entryPoints);
  const missingFooter = [...exported].filter((name) => !declared.has(name));
  const missingExport = [...declared].filter((name) => !exported.has(name));
  if (missingFooter.length > 0) {
    throw new Error(`Exports missing from ENTRY_POINTS: ${missingFooter.join(', ')}`);
  }
  if (missingExport.length > 0) {
    throw new Error(`ENTRY_POINTS not exported by src/Code.ts: ${missingExport.join(', ')}`);
  }
}

/** Evaluates the built bundle and confirms GasApp plus each top-level entry exists. */
export function verifyBundle(bundle, entryPoints) {
  const sandbox = {};
  runInNewContext(bundle, sandbox);
  const gasApp = sandbox.GasApp;
  if (typeof gasApp !== 'object' || gasApp === null) {
    throw new Error('Build output does not define the GasApp bundle');
  }
  for (const name of entryPoints) {
    if (typeof gasApp[name] !== 'function') {
      throw new Error(`GasApp.${name} is not a function in the build output`);
    }
    if (typeof sandbox[name] !== 'function') {
      throw new Error(`Missing top-level function ${name} in the build output`);
    }
  }
}

/** Fails when a template the web app requests was not copied. */
export function assertTemplatePresent(files, required) {
  if (!files.includes(required)) {
    throw new Error(`Template ${required} was not found in src/templates`);
  }
}
