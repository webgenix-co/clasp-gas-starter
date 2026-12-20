# clasp-gas-starter

Google Apps Script web app starter. TypeScript sources are bundled with esbuild, pushed with
[clasp](https://github.com/google/clasp), type-checked by [tsrs](https://github.com/oxc-project/tsrs)
(a Rust port of the TypeScript 7 compiler), and tested with the Node.js built-in test runner — no
test framework required.

## Requirements

- Node.js >= 24 (runs `.ts` test files through native type stripping)
- pnpm 10
- A Google account with access to Apps Script
- The Apps Script API enabled: <https://script.google.com/home/usersettings>
- A modern browser: Chrome/Edge 111+, Firefox 128+, or Safari 16.4+ (Tailwind v4 baseline;
  import maps themselves need Chrome 89+)

## Setup

1. Install dependencies:

   ```sh
   pnpm install
   ```

2. Log in to clasp:

   ```sh
   pnpm exec clasp login
   ```

3. Connect this folder to a script.

   New script:

   ```sh
   pnpm exec clasp create-script --title "clasp-gas-starter" --type webapp --rootDir dist
   ```

   Existing script:

   ```sh
   pnpm exec clasp clone-script <scriptId> --rootDir dist
   ```

   Alternatively, copy `.clasp.json.example` to `.clasp.json` and replace `YOUR_SCRIPT_ID`. The
   `.clasp.json` file is gitignored because it identifies your script.

4. Build and push:

   ```sh
   pnpm push
   ```

## Commands

| Command             | What it does                                                  |
| ------------------- | ------------------------------------------------------------- |
| `pnpm build`        | Bundles `src/Code.ts` into `dist/Code.js` and copies assets   |
| `pnpm push`         | Builds, then uploads `dist/` with `clasp push`                |
| `pnpm deploy:gas`   | Builds, then creates a deployment version with `clasp deploy` |
| `pnpm typecheck`    | Type-checks `src/` and `tests/` with `tsrs --noEmit --fast`   |
| `pnpm test`         | Runs all `*.test.ts` files with `node --test`                 |
| `pnpm lint`         | Lints with oxlint                                             |
| `pnpm format`       | Formats the repo with prettier                                |
| `pnpm format:check` | Verifies formatting without writing                           |
| `pnpm check`        | Runs typecheck, lint, format check, and tests                 |

`deploy:gas` is not named `deploy` because `pnpm deploy` is a built-in pnpm command; `pnpm run
deploy:gas` works as well.

## Project layout

```text
.
├── src/
│   ├── Code.ts                # Apps Script entry points: doGet, hello, today
│   ├── services/
│   │   └── sample-svc.ts      # PropertiesService-backed config service
│   ├── utils/
│   │   └── date-util.ts       # Pure date helpers
│   └── templates/
│       └── Index.html         # React + Tailwind web app page
├── tests/
│   ├── helpers/
│   │   ├── gas.ts             # Fake Apps Script globals for tests
│   │   └── gas.test.ts
│   ├── build-lib.test.ts
│   ├── date-util.test.ts
│   ├── sample-svc.test.ts
│   ├── smoke.test.ts
│   └── template.test.ts       # Pins CDN, SRI, import map, tokens
├── scripts/
│   ├── build.mjs              # esbuild bundle + asset copy + self-checks
│   ├── build-lib.mjs          # Entry-point and artifact validation helpers
│   └── build-lib.d.mts
├── docs/                      # Design and implementation notes
├── appsscript.json            # Apps Script manifest
├── .clasp.json.example        # Copy to .clasp.json and fill in scriptId
├── tsconfig.json
├── .oxlintrc.json
├── .prettierrc.json
└── package.json
```

## How deployment works

Apps Script does not support ES modules and clasp 3 no longer transpiles TypeScript, so the repo
treats Apps Script as a deployment target:

1. `scripts/build.mjs` bundles `src/Code.ts` with esbuild into a single IIFE assigned to `GasApp`
   and writes `dist/Code.js`.
2. The build appends a footer of real top-level function declarations:

   ```js
   function doGet(...args) {
     return GasApp.doGet(...args);
   }
   ```

   Apps Script only recognizes triggers and web-app entry points declared this way at top level.

3. `appsscript.json` and every file in `src/templates/` are copied flat into `dist/`.
   `HtmlService.createHtmlOutputFromFile('Index')` resolves by remote file name, so `Index.html`
   must be pushed as a top-level file.
4. `.clasp.json` sets `"rootDir": "dist"`, so `clasp push` uploads only build output.

The build fails when an exported entry function is missing from `ENTRY_POINTS` (or a listed name
is not exported), when the built artifact does not expose every entry point as a callable top-level
function, when `Index.html` is missing from the templates, or when an `import`/`export` statement
survives bundling.

### Adding an entry point

1. Export the function from `src/Code.ts`.
2. Add its name to `ENTRY_POINTS` in `scripts/build-lib.mjs`.
3. Add a test that calls it.

## Client stack

The web app page is a React app styled with Tailwind, loaded from CDNs — there is no client build
step:

- **Tailwind CSS v4 browser build.** `@tailwindcss/browser@4.3.5` is pinned with an SRI hash and
  `crossorigin="anonymous"` in `src/templates/Index.html`. Tailwind compiles utilities at runtime
  in the browser, including classes React adds after mount. When changing the version, update both
  the URL and the `integrity` hash.
- **React + htm via import map.** `react` and `react-dom` are pinned to `19.2.0` on `esm.sh`, and
  `htm` to `3.1.1`. Components use `htm` tagged templates (`` html`...` ``) instead of JSX;
  `react-dom` entries set `?external=react` so a single React instance is shared. No bundler and no
  JSX transform.
- **Semantic tokens.** `@theme` defines `--color-background`, `--color-card`, `--color-accent`, and
  friends, so utilities read as intent (`bg-card`, `text-muted-foreground`). Dark mode is
  automatic: the same tokens are overridden inside `@media (prefers-color-scheme: dark)`. Add a
  token in both blocks.
- **One file.** All client code lives in `src/templates/Index.html`; the build copies it flat into
  `dist/`, so `HtmlService.createHtmlOutputFromFile('Index')` keeps working.
- **Integrity coverage.** Only the Tailwind script is SRI-pinned. Import maps cannot carry
  integrity metadata, so React, react-dom, and htm rely on exact version pins served by `esm.sh`.
  Self-host or prebundle those modules if your trust requirements change.
- **Network required.** The browser must reach `cdn.jsdelivr.net` and `esm.sh`; the GAS iframe
  allows both. This CDN pattern is validated in the daily-journal project; the automated tests here
  pin the URLs, SRI, tokens, import map, and module syntax but do not launch a browser.

## Testing

Tests are TypeScript and import the same source modules that get bundled, so they exercise the
exact code that ships.

- `node --test` discovers `*.test.ts` and runs it through Node's built-in type stripping. No
  transform step, no test framework.
- `tests/template.test.ts` pins the client CDN URLs and SRI, the import map, required Tailwind
  tokens, and parses the inline module script.
- Import source files with explicit `.ts` extensions; that is what Node resolves.
- Only erasable TypeScript syntax is allowed in test-reachable code (`erasableSyntaxOnly` in
  `tsconfig.json`); avoid enums, parameter properties, and runtime namespaces.
- Apps Script globals do not exist in Node. Use `stubGlobal()` and the fakes in
  `tests/helpers/gas.ts`; each fake is removed after its test.
- `pnpm typecheck` runs the TypeScript 7 type checker through `tsrs`. It is pinned to an RC
  (`7.1.0-rc.2`); bump it deliberately. `tsrs` exits non-zero when it reports type errors.
- `tsconfig.json` uses `"types": ["google-apps-script", "node"]`, so Node globals such as
  `process` and `Buffer` also type-check inside `src/`. They do not exist in Apps Script and fail
  at runtime; avoid them in source files (or split the tsconfig later if that becomes a problem).

## Editor setup

`tsrs` ships a language server that can replace the editor's TypeScript server. See
<https://github.com/oxc-project/tsrs/blob/main/docs/LSP.md#editor-setup>.

## Notes

- `clasp push` replaces the entire remote project; local `dist/` is the source of truth.
- The client fetches Tailwind, React, and htm from public CDNs at runtime; offline use is not
  supported.
- `.clasp.json` is gitignored. Keep the example file committed for reference.
- If `pnpm exec clasp` reports that the Apps Script API is disabled, enable it at the URL above
  and retry after a minute.
