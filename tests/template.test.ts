import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const HTML = readFileSync(new URL('../src/templates/Index.html', import.meta.url), 'utf8');

const TAILWIND_URL = 'https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.3.5/dist/index.global.js';
const TAILWIND_SRI = 'sha384-t+qLIxS5zM/KF99/doWY+dxTsavdvgayaZt8A9ntLsUjEkiXzYl5M3Ij8zVFPL9j';

const REQUIRED_THEME_TOKENS = [
  '--color-background',
  '--color-card',
  '--color-foreground',
  '--color-secondary',
  '--color-muted',
  '--color-muted-foreground',
  '--color-border',
  '--color-primary',
  '--color-on-primary',
  '--color-accent',
  '--color-accent-hover',
  '--color-accent-soft',
  '--color-on-accent',
  '--color-ring',
  '--color-success',
  '--color-danger',
] as const;

function tailwindCss(html = HTML): string {
  const match = html.match(/<style type="text\/tailwindcss">([\s\S]*?)<\/style>/);
  assert.ok(match, 'missing Tailwind style block');
  return match[1] ?? '';
}

function themeBlock(html: string): string {
  const match = tailwindCss(html).match(/@theme\s*\{([\s\S]*?)\n\s*\}/);
  assert.ok(match, 'missing @theme block');
  return match[1] ?? '';
}

function darkThemeBlock(html: string): string {
  const css = tailwindCss(html);
  const media = css.search(/@media \(prefers-color-scheme: dark\)/);
  assert.ok(media >= 0, 'missing dark override');
  const match = css.slice(media).match(/:root\s*\{([\s\S]*?)\n\s*\}/);
  assert.ok(match, 'missing dark :root block');
  return match[1] ?? '';
}

function assertThemeTokens(html: string): void {
  const theme = themeBlock(html);
  for (const token of REQUIRED_THEME_TOKENS) {
    assert.match(theme, new RegExp(`${token}:`), `missing token ${token} in @theme`);
  }
}

function assertDarkOverrides(html: string): void {
  const dark = darkThemeBlock(html);
  for (const token of REQUIRED_THEME_TOKENS) {
    assert.match(dark, new RegExp(`${token}:`), `missing dark override ${token}`);
  }
}

function importMap(html = HTML): Record<string, string> {
  const match = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
  assert.ok(match, 'missing import map');
  const parsed = JSON.parse(match[1] ?? '') as { imports?: Record<string, string> };
  assert.ok(parsed.imports, 'import map has no imports');
  return parsed.imports;
}

function moduleSource(html = HTML): string {
  const match = html.match(/<script type="module">([\s\S]*?)<\/script>/);
  assert.ok(match, 'missing module script');
  return match[1] ?? '';
}

function tailwindScriptTag(html: string): string {
  const match = html.match(/<script\b[^>]*src="[^"]*@tailwindcss\/browser[^"]*"[^>]*>/);
  assert.ok(match, 'missing Tailwind script tag');
  return match[0];
}

function assertTailwindScript(html: string): void {
  const tag = tailwindScriptTag(html);
  assert.ok(tag.includes(TAILWIND_URL), 'wrong Tailwind URL');
  assert.match(tag, /integrity="[^"]+"/);
  assert.ok(tag.includes(`integrity="${TAILWIND_SRI}"`), 'wrong integrity hash');
  assert.match(tag, /crossorigin="anonymous"/);
}

function assertMappedSpecifiers(html: string): void {
  const map = importMap(html);
  const source = moduleSource(html);
  const patterns = [
    /\bfrom\s*['"]([^'"]+)['"]/g,
    /\bimport\s*['"]([^'"]+)['"]/g,
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  const specifiers = patterns.flatMap((pattern) =>
    [...source.matchAll(pattern)].map((match) => match[1] ?? ''),
  );
  assert.ok(specifiers.length > 0, 'no imports found in module script');
  for (const specifier of specifiers) {
    if (specifier.startsWith('./') || specifier.startsWith('../') || specifier.startsWith('http')) {
      continue;
    }
    assert.ok(specifier in map, `unmapped specifier: ${specifier}`);
  }
}

function assertImportMapOrder(html: string): void {
  const mapIndex = html.search(/<script type="importmap">/);
  const moduleIndex = html.search(/<script type="module">/);
  assert.ok(mapIndex >= 0, 'missing import map');
  assert.ok(moduleIndex >= 0, 'missing module script');
  assert.ok(mapIndex < moduleIndex, 'import map must appear before module scripts');
}

test('tailwind browser CDN is pinned with SRI and crossorigin', () => {
  assert.doesNotThrow(() => assertTailwindScript(HTML));
});

test('tailwind theme defines semantic tokens, dark overrides, and base layer', () => {
  assert.match(tailwindCss(), /@theme\s*\{/);
  assert.doesNotThrow(() => assertThemeTokens(HTML));
  assert.doesNotThrow(() => assertDarkOverrides(HTML));
  assert.match(tailwindCss(), /@layer base\s*\{/);
});

test('import map pins React, react-dom, and htm', () => {
  assert.deepEqual(importMap(), {
    react: 'https://esm.sh/react@19.2.0',
    'react-dom': 'https://esm.sh/react-dom@19.2.0?external=react',
    'react-dom/client': 'https://esm.sh/react-dom@19.2.0/client?external=react',
    htm: 'https://esm.sh/htm@3.1.1',
  });
});

test('every bare module specifier resolves through the import map', () => {
  assert.doesNotThrow(() => assertMappedSpecifiers(HTML));
});

test('inline module script parses as an ES module', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gas-template-'));
  try {
    const file = join(dir, 'module.mjs');
    writeFileSync(file, moduleSource());
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('page boots React into a root element with a noscript fallback', () => {
  assert.match(HTML, /<div id="root"><\/div>/);
  assert.match(HTML, /<noscript>/);
  assert.ok(moduleSource().includes('htm.bind(React.createElement)'));
  assert.match(moduleSource(), /createRoot\(document\.getElementById\('root'\)\)/);
});

test('critical body style follows theme tokens', () => {
  assert.match(HTML, /background:\s*var\(--color-background,\s*#f8fafc\)/);
  assert.match(HTML, /color:\s*var\(--color-foreground,\s*#020617\)/);
  assert.match(HTML, /background:\s*var\(--color-background,\s*#0b1220\)/);
  assert.match(HTML, /color:\s*var\(--color-foreground,\s*#e8eef7\)/);
});

test('theme guard rejects a token missing from @theme while the dark override keeps it', () => {
  const drifted = HTML.replace(/\s*--color-card:\s*#ffffff;/, '');
  assert.notEqual(drifted, HTML);
  assert.throws(() => assertThemeTokens(drifted), /--color-card/);
});

test('theme guard rejects a token missing from the dark override', () => {
  const drifted = HTML.replace(
    /(@media \(prefers-color-scheme: dark\)[\s\S]*?)\s*--color-ring:\s*#7dd3fc;/,
    '$1',
  );
  assert.notEqual(drifted, HTML);
  assert.throws(() => assertDarkOverrides(drifted), /--color-ring/);
});

test('SRI guard only accepts attributes on the Tailwind script tag', () => {
  const drifted = HTML.replace(`integrity="${TAILWIND_SRI}"`, '').replace(
    '<link rel="icon"',
    `<link integrity="${TAILWIND_SRI}" rel="icon"`,
  );
  assert.notEqual(drifted, HTML);
  assert.throws(() => assertTailwindScript(drifted), /integrity/);
});

test('specifier guard catches side-effect and double-quoted imports', () => {
  const drifted = HTML.replace(
    /import htm from 'htm';/,
    `import htm from "htm";\n      import "unmapped";`,
  );
  assert.notEqual(drifted, HTML);
  assert.throws(() => assertMappedSpecifiers(drifted), /unmapped/);
});

test('import map must appear before module scripts', () => {
  assert.doesNotThrow(() => assertImportMapOrder(HTML));
  const mapBlock = HTML.match(/<script type="importmap">[\s\S]*?<\/script>/)?.[0] ?? '';
  const moduleBlock = HTML.match(/<script type="module">[\s\S]*?<\/script>/)?.[0] ?? '';
  assert.notEqual(mapBlock, '');
  assert.notEqual(moduleBlock, '');
  const swapped = HTML.replace(mapBlock, '__MAP__')
    .replace(moduleBlock, mapBlock)
    .replace('__MAP__', moduleBlock);
  assert.notEqual(swapped, HTML);
  assert.throws(() => assertImportMapOrder(swapped), /before/);
});
