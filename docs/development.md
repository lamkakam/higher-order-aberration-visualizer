# Development

Common commands are defined in [`package.json`](../package.json).

## Frontend Commands

Install dependencies:

```sh
npm ci
```

Run the Vite dev server:

```sh
npm run dev
```

`npm run dev` first builds the internal Python wheel into `public/pyodide` through the `predev` npm lifecycle hook.

Build the production bundle:

```sh
npm run build
```

`npm run build` first builds the internal Python wheel into `public/pyodide` through the `prebuild` npm lifecycle hook.

Prepare the Cloudflare Pages upload directory after a root-based production build:

```sh
npm run build
npm run prepare:cloudflare
```

The preparation command removes any existing `cloudflare-pages` directory, copies the contents of `dist` directly to `cloudflare-pages`, and writes a root-wide Cloudflare `_headers` file. It does not create a redirect or SPA fallback.

Preview the production bundle locally:

```sh
npm run preview
```

Run TypeScript type checking:

```sh
npm run typecheck
```

Run Biome lint checks for JavaScript and TypeScript files:

```sh
npm run lint
```

Apply Biome's safe lint fixes:

```sh
npm run lint:fix
```

Biome is configured for linting only. It does not format files or organize imports.

Run Vitest once:

```sh
npm test
```

`npm test` runs Vitest first, then runs the Python test suite.

Run Vitest in watch mode:

```sh
npm run test:watch
```

Run Playwright tests:

```sh
npm run e2e
```

Playwright configuration is in [`playwright.config.ts`](../playwright.config.ts), and end-to-end tests live in [`e2e/`](../e2e).

## CI/CD

GitHub Actions uses one required check named `Quality gates` (job `ci`) in [`.github/workflows/ci-cd.yml`](../.github/workflows/ci-cd.yml) for pull requests targeting `main`. The workflow also matches pull requests targeting `v*` branches; this repository does not use such branches. Full CI runs `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and `npm run e2e` with Node.js 24, Python 3.11, npm caching, and Playwright Chromium installed.

Every matching pull request creates the same `Quality gates` job. After checkout with `fetch-depth: 2`, [`scripts/detect-docs-only.mjs`](../scripts/detect-docs-only.mjs) compares the PR merge commit with its first parent using `git diff --name-only --no-renames -z HEAD^1 HEAD`. A nonempty diff containing only paths ending in `.md`, at the root or in nested directories, skips environment setup, dependency installation, and full CI, prints a short explanation, and passes the gate. The comparison includes all PR changes, uses null-delimited paths, and treats renames as deletions and additions, so renaming code to Markdown still runs full CI. Empty diffs run full CI, and detection errors fail the job.

Branch pushes, including merges into `main`, do not trigger CI/CD, and the workflow has no manual dispatch option. Pull requests run checks only and cannot deploy either hosting target. The branch ruleset targets only `main` and requires the `Quality gates` check. Version tags are governed by separate tag rulesets.

Pushing a tag that matches `v*` runs the release workflow with the same quality gates. It first builds root-based `dist`, packages that build as a zip archive, and prepares the same build as the `cloudflare-pages` artifact. It then rebuilds `dist` with `STATIC_SUBPATH_DEPLOYMENT=true` and uploads that build as the `github-pages` artifact before creating the GitHub Release with generated release notes and the root-based build attached. If a release for the tag already exists, for example because the tag was created from the GitHub Releases page, the workflow keeps its notes and attaches the build to it instead. After the release job succeeds, dependent environment jobs deploy the host-specific artifacts to GitHub Pages and to the `higher-order-aberration-visualizer` Cloudflare Pages Direct Upload project with Wrangler. The tag promotes its exact commit to both hosts even when that commit is not on `main`; non-version tags, branch pushes, pull requests, and `workflow_dispatch` runs cannot trigger either deployment.

Repository Settings → Pages must use `GitHub Actions` as the Pages source. The GitHub Pages build uses `/higher-order-aberration-visualizer/` as the Vite base path and writes `dist/404.html` from `dist/index.html` so direct visits to client routes such as `/higher-order-aberration-visualizer/en/basic` load the app shell.

Repository Settings → Environments → `github-pages` → Deployment branches and tags must allow version tags: keep deployment restrictions enabled and add a **tag** rule matching `v*`, preserving the existing `main` branch rule and other environment settings. A branch rule does not authorize tags pointing to that branch, so allowing `main` alone still blocks version-tag deployments.

Cloudflare Pages uses the root-based Vite build and serves routes such as `/en/basic` from `cloudflare-pages` without a generated `404.html` or `_redirects` file. Wrangler deploys the tagged commit with `--branch=main` because `main` is the Pages project's configured production branch. GitHub Actions requires `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Forks must provide their own Cloudflare account, Pages project, project name, repository secrets, custom-domain configuration, and deployment URL.

## Translations

The app uses [`src/i18n.ts`](../src/i18n.ts) for client-side i18next setup. Locale files live under `public/locales/<language>/translation.json`, including [`public/locales/en/translation.json`](../public/locales/en/translation.json), [`public/locales/zh-Hant/translation.json`](../public/locales/zh-Hant/translation.json), and [`public/locales/zh-Hans/translation.json`](../public/locales/zh-Hans/translation.json), and are loaded lazily in the browser from the current Vite base path plus `/locales/{{lng}}/{{ns}}.json`. The header language selector shows concrete supported languages only; first-load browser locale matching is handled in code rather than by a visible browser-default option.

[`public/sw.js`](../public/sw.js) registers in both local development and production, and serves supported translation JSON files network-first with a versioned cached fallback. The committed `prysm` wheel remains cache-first. When translation files change for a release, bump the service worker `CACHE_VERSION` so the precached fallback updates too. During local development, edited translation JSON should be fetched from the network when available; stale cached fallback responses can still appear while offline or before the updated service worker activates.

Supported languages are English (`en`), Traditional Chinese (`zh-Hant`, labelled `繁體中文`), and Simplified Chinese (`zh-Hans`, labelled `简体中文`). The resolver maps `en-*` locales to English; maps `zh-Hant`, `zh-TW`, `zh-HK`, and `zh-MO` to Traditional Chinese; and maps `zh-Hans`, `zh-CN`, `zh-SG`, and generic `zh` to Simplified Chinese.

Language and display mode are also represented in the client URL as `/:lang/:mode`, for example `/en/basic` or `/zh-Hans/advanced` in local development and on Cloudflare Pages. GitHub Pages client routes include its base path, for example `/higher-order-aberration-visualizer/en/basic`. Tests that depend on a specific language or display mode should render the app at the matching route instead of changing i18next directly.

To add a future language, add a matching `public/locales/<language>/translation.json`, add the language code to `supportedLngs` in `src/i18n.ts`, and expose it through `language.options.<language>` in each locale file. Keep translation keys stable and update React/Vitest and Playwright coverage when user-visible labels or accessible names change.

## Python Commands

Run the Python test suite:

```sh
scripts/test-python.sh
```

The script creates `.venv` if needed, installs the package in editable mode, and runs `pytest` against [`src/hoa_visualizer_utils/tests/python`](../src/hoa_visualizer_utils/tests/python). Python package metadata is in [`pyproject.toml`](../pyproject.toml).

Build the internal Python wheel into `public/pyodide`:

```sh
scripts/build-pyodide-wheel.sh
```

This is for the app's own `hoa_visualizer_utils` wheel. The committed `prysm` wheel is documented separately in [`public/pyodide/README.md`](../public/pyodide/README.md).

## Test Layout

- React unit tests: [`src/components/ApplicationShell/test/ApplicationShell.test.tsx`](../src/components/ApplicationShell/test/ApplicationShell.test.tsx) and colocated `*.test.ts` files
- Worker unit tests: [`src/workers/test/optics.worker.test.ts`](../src/workers/test/optics.worker.test.ts)
- Shared test setup and mocks: [`src/test`](../src/test)
- Browser tests: [`e2e`](../e2e)
- Python tests: [`src/hoa_visualizer_utils/tests/python`](../src/hoa_visualizer_utils/tests/python)
