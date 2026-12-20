# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```sh
pnpm install          # setup (pnpm 10, Node >= 24)
pnpm build            # esbuild bundle + asset copy into dist/
pnpm test             # node --test, discovers *.test.ts (no framework)
pnpm typecheck        # tsrs --noEmit --fast (TypeScript 7 RC checker)
pnpm lint             # oxlint
pnpm format           # prettier --write .
pnpm format:check     # prettier --check .
pnpm check            # typecheck + lint + format:check + test (same as CI)
pnpm push             # build, then clasp push
pnpm run deploy:gas   # build, then clasp deploy (not "deploy": pnpm built-in)
```

Run a single test file: `node --test tests/date-util.test.ts`. Filter by name: `node --test --test-name-pattern "pads month"`.

## Architecture

This repo treats Google Apps Script as a deployment target, not a runtime you develop in. clasp 3 no longer transpiles TypeScript and Apps Script has no ES modules, so `src/` is bundled and pushed from `dist/`.

**Build pipeline (`scripts/build.mjs`).** esbuild bundles `src/Code.ts` into a single IIFE assigned to global `GasApp` and writes `dist/Code.js`. The build appends a footer of real top-level declarations (`function doGet(...args) { return GasApp.doGet(...args); }`) because Apps Script only recognizes triggers and web-app entry points declared at top level. `appsscript.json` and every file in `src/templates/` are copied flat into `dist/`. `.clasp.json` uses `"rootDir": "dist"`, so `clasp push` uploads only build output.

**Build self-checks.** `scripts/build-lib.mjs` is imported by both the build and its tests. The build fails when `ENTRY_POINTS` and the actual exports of `src/Code.ts` diverge in either direction, when the bundle lacks `GasApp` or a callable top-level entry, when `Index.html` is missing from templates, or when an `import`/`export` statement survives bundling.

**Adding a GAS entry point** requires three coordinated edits: export it from `src/Code.ts`, add its name to `ENTRY_POINTS` in `scripts/build-lib.mjs`, and add a test that calls it. `tests/build-lib.test.ts` asserts the exact `ENTRY_POINTS` list, so update that assertion too.

**Client (`src/templates/Index.html`).** Entire client app is one file with no build step: React 19.2.0 + `htm` tagged templates (no JSX) via an import map to esm.sh, Tailwind v4 browser build via jsDelivr. The Tailwind script is SRI-pinned with `crossorigin="anonymous"`; bumping its version means updating both the URL and `integrity`. Import maps cannot carry SRI, so React/react-dom/htm rely on exact version pins, and `react-dom` entries use `?external=react` to share one React instance. The import map must appear before the module script. `tests/template.test.ts` pins URLs, SRI hash, import map contents, required theme tokens, `@theme`/dark-mode parity, and parses the inline module.

**Design tokens.** Semantic tokens (`--color-background`, `--color-card`, `--color-accent`, etc.) are defined in `@theme` and overridden inside `@media (prefers-color-scheme: dark)`. Adding a token means adding it to both blocks; the template test requires every token in both places. Keep the critical inline `body` styles in sync with the tokens.

## Conventions and caveats

- Tests import source with explicit `.ts` extensions — that is what Node resolves under type stripping. Only erasable TypeScript syntax is allowed in test-reachable code (`erasableSyntaxOnly`): no enums, parameter properties, or runtime namespaces.
- `tsconfig.json` includes `["google-apps-script", "node"]` types, so Node globals (`process`, `Buffer`) type-check inside `src/` but do not exist in Apps Script. Do not use them in source files.
- Apps Script globals are absent under Node. Install fakes with `stubGlobal()` from `tests/helpers/gas.ts` and restore via `t.after(...)`; add new fakes there rather than mutating `globalThis` ad hoc.
- `appsscript.json` declares explicit `oauthScopes`; a new Google service call needs its scope added, otherwise it fails at runtime. The manifest sets `timeZone: Asia/Manila`, V8 runtime, and a web app deployed as `USER_DEPLOYING`, accessible to `ANYONE`.
- `dist/` and `.clasp.json` are gitignored; `dist/` is the pushed source of truth and `clasp push` replaces the entire remote project. `.clasp.json.example` is the committed reference.
- `tsrs` is pinned to an RC (`7.1.0-rc.2`); bump deliberately.
- CI (`.github/workflows/ci.yml`) runs `pnpm check` then `pnpm build` on push to `main` and on PRs.
- `docs/superpowers/specs/` and `docs/superpowers/plans/` hold the design and implementation notes for the boilerplate and the CDN client.
