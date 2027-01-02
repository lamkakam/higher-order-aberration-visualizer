# Architecture

HOA Visualizer is a Vite React app that runs the optics computation in a Web Worker backed by Pyodide.

## App Flow

The browser entry point in [`src/main.tsx`](../src/main.tsx) imports the i18n setup and mounts [`src/App.tsx`](../src/App.tsx), which re-exports [`src/components/ApplicationShell/ApplicationShell.tsx`](../src/components/ApplicationShell/ApplicationShell.tsx), inside React `Suspense` so translation JSON can be lazy-loaded before visible UI renders. `ApplicationShell` owns the current optical inputs:

- aperture diameter in millimeters
- aperture settings for circle, square, or regular hexagon masks with optional central obstruction, spider vanes, and Gaussian apodization exposed in advanced mode
- target id
- Zernike coefficient values scoped by spectral wavelength
- FWHM seeing in arcseconds, seeing exposure, and short-exposure snapshot seed for advanced display mode
- spectral mode in advanced display mode
- wavefront legend unit
- comparison mode, which adds a second optical system
- display mode and worker diagnostics

Input controls keep fast-moving draft text and slider positions local so typing and dragging stay responsive on slower devices. Text inputs commit valid values to `ApplicationShell` after a short pause, blur, or Enter. Zernike sliders update their visible row while moving and commit to `ApplicationShell` on release through a shared committed-slider component. Basic Mode and Advanced Monochromatic Mode use the shared `550 nm` coefficient state. Advanced Polychromatic Mode exposes `550 nm`, `656 nm`, and `486 nm` tabbed aberration controls with fixed channel weights of `1`. Its coefficient edits are synchronized across wavelengths by default: changing one coefficient key writes that committed value into each wavelength map while leaving other coefficient keys untouched. Users can turn off `Sync wavelengths` for independent per-wavelength coefficient editing. When the experimental `document.modelContext` API is present, `ApplicationShell` registers one WebMCP Zernike coefficient patch tool for the current route mode and aborts the old registration as the mode changes. Registration is asynchronous: cleanup-driven `AbortError` rejections are ignored, while unexpected registration failures are reported in the browser console with the affected tool name. Both WebMCP contracts require an aperture diameter, a `wave` or `micron` coefficient unit, and a non-empty coefficient patch. Basic calls patch the shared `550 nm` map. Advanced calls accept a non-empty map containing any combination of `550`, `656`, and `486` nm patches, apply all supplied patches independently in one update regardless of the UI-selected tab or `Sync wavelengths` setting, and preserve omitted coefficients and wavelengths. Calls are fully validated and converted to internal wave values before aperture or coefficient state changes. Supplying `656` or `486` nm in Advanced Mode also selects polychromatic mode through the normal transition, which resets the diagnostic wavelength to `550 nm`; a `550`-only patch preserves the current spectral mode. The standard Zernike `Reset` action zeroes only the selected wavelength map, and `Reset all wavelengths` zeroes every wavelength map. The Advanced Mode FWHM seeing control is kept separate from those user coefficient maps; when seeing is nonzero, `ApplicationShell` sends the FWHM, exposure, and snapshot seed separately to `computeConvolvedImage` instead of mixing seeing into the telescope coefficients. The advanced aperture mask modal keeps edits local until Confirm, and requests a preview through the worker while the draft settings are valid. Shape rotation sliders use the same preview-then-commit slider behavior. After committed inputs change, `ApplicationShell` debounces the update and calls `computeConvolvedImage` on the worker API. The returned image URLs are passed to [`ResultViewerCard`](../src/components/ApplicationShell/ResultViewerCard.tsx), a sticky card that also holds the target selector. Image descriptions open in a dialog from its info button. In basic mode the UI shows the convolved target image. In advanced mode it also shows the PSF image and wavefront map, except `point_source` and `wide_point_source` omit the separate PSF image because their simulated image already is the display-normalized PSF. The advanced images appear side by side from the `sm` breakpoint up, and one at a time as tabs on smaller screens.

## Privacy Policy and About

The bottom of the Settings drawer opens the [`PrivacyPolicyDialog`](../src/components/SettingsDrawer/PrivacyPolicyDialog.tsx) and [`AboutDialog`](../src/components/SettingsDrawer/AboutDialog.tsx). About reads the version from `package.json` and the license from `LICENSE` at build time. When a third-party CDN, website host, analytics service, or item stored in the browser changes, update the privacy policy text and its last-updated date in every locale file.

## Comparison Mode

The shared settings card between the results and the optical system config holds the spectral mode (Advanced Mode only) and the `Compare two systems` switch, which works in both display modes. Comparison is not part of the URL.

Each system's aperture, mask, seeing, Zernike coefficients, and `Sync wavelengths` setting live in its own [`useOpticalSystem`](../src/components/ApplicationShell/hooks/useOpticalSystem.ts) state. The target, spectral mode, selected wavelength, legend unit, coefficient unit, and scale bar are shared. System B starts as a copy of system A the first time comparison is switched on, and is remembered while comparison is off; `Copy A to B` overwrites it again. WebMCP tools only change system A.

[`useConvolvedImage`](../src/components/ApplicationShell/hooks/useConvolvedImage.ts) runs once per system, so changing one system recalculates only that system, and changing a shared setting recalculates both. System B is not simulated while comparison is off. The results show one image type at a time, selected with tabs, for both systems side by side.

Results that are normally scaled to their own system use shared scales in comparison mode:

- Point sources: both systems use the field of view of the smaller aperture, sent as `samplingApertureDiameterMm`. A change to the smaller aperture therefore recalculates both systems.
- Wavefront maps: one color range covers both pupils.
- MTF: both x-axes are normalized to the Dawes' limit of the larger aperture.

The worker keeps the latest simulation of each system. Once both are simulated, [`useComparisonDiagnostics`](../src/components/ApplicationShell/hooks/useComparisonDiagnostics.ts) calls `renderComparisonDiagnostics` to draw the wavefront maps and MTF plots from them without simulating again. Until then those images show as loading instead of on their own scale, unless the other system failed.

## Internationalization

Client-side translations are configured in [`src/i18n.ts`](../src/i18n.ts) with `i18next`, `react-i18next`, `i18next-http-backend`, and `i18next-browser-languagedetector`. Runtime locale files are served from [`public/locales`](../public/locales) using the backend path `/locales/{{lng}}/{{ns}}.json`.

English, Traditional Chinese, and Simplified Chinese are the supported languages. Traditional Chinese is exposed as the single canonical `zh-Hant` option labelled `繁體中文`; Simplified Chinese is exposed as the single canonical `zh-Hans` option labelled `简体中文`. The i18n instance uses `supportedLngs: ['en', 'zh-Hant', 'zh-Hans']`, `fallbackLng: 'en'`, and `load: 'currentOnly'`, so each supported language loads its matching `/locales/<language>/translation.json` file.

The header language selector always shows a concrete supported language. On first load it uses a cached supported language when available, otherwise matches browser locales in code and falls back to English. English keeps base-language matching, such as `en-US` to `en`. Chinese matching is explicit: `zh-Hant`, `zh-TW`, `zh-HK`, and `zh-MO` resolve to `zh-Hant`; `zh-Hans`, `zh-CN`, `zh-SG`, and generic `zh` resolve to `zh-Hans`.

The app uses client-side `wouter` routing for bookmarkable language and display-mode state. Supported app routes are `/:lang/:mode`, where `lang` is `en`, `zh-Hant`, or `zh-Hans`, and `mode` is `basic` or `advanced`. The browser entry point passes Vite's base path to Wouter, so local development and Cloudflare Pages use paths such as `/en/basic`, while the GitHub Pages deployment uses paths such as `/higher-order-aberration-visualizer/en/basic`. Missing or invalid route state is normalized with history replacement to the detected supported language and `basic`; i18next remains responsible for loading and applying translations.

Production static deployments use host-specific Vite bases. GitHub Pages builds with `/higher-order-aberration-visualizer/`, receives `dist` directly, and uses a generated `404.html` SPA fallback. Cloudflare Pages reuses the root-based release build, copies it directly into the upload root with a root-wide `_headers` file, and emits neither `404.html` nor `_redirects`.

## Public Asset Cache

[`src/main.tsx`](../src/main.tsx) registers [`public/sw.js`](../public/sw.js) when the browser supports service workers. The service worker uses a versioned cache for selected same-origin `public/` runtime assets: supported translation JSON files and the committed `prysm` wheel. Locale JSON fetches are network-first with cached fallback so translation updates can land promptly; the `prysm` wheel remains cache-first for startup stability. Vite dev server, HMR, source module, HTML, API-like, generated internal wheel, and cross-origin requests are left to the browser without service worker response handling.

The registration URL and scope both derive from Vite's base path. In production, `sw.js`, locale JSON, the committed `prysm` wheel, and generated static assets are served from `/` on Cloudflare Pages and from `/higher-order-aberration-visualizer/` on GitHub Pages.

## Worker Boundary

Shared serializable domain types, including `ApertureSettings` and supported target ids, live in [`src/types/domain.ts`](../src/types/domain.ts). Worker-facing types live in [`src/workers/types.ts`](../src/workers/types.ts). The main contract is:

- `ConvolvedImageInput`: aperture diameter, aperture settings, diagnostic wavelength, optional system id and point-source sampling aperture for comparison mode, scale-bar visibility, spectral mode, supported target id, required wavelength weights and wavelength-scoped telescope coefficients keyed as `"n,m"` strings, optional seeing FWHM in arcseconds with its exposure and snapshot seed, and wavefront legend unit. The channel lists must contain either one entry for monochromatic runs or three entries for RGB polychromatic runs.
- `ConvolvedImageResult`: data URLs for the convolved image, PSF image, wavefront image, and worker diagnostics
- `ComparisonDiagnosticsResult`: data URLs for the wavefront and MTF images of both compared systems on shared scales
- `ApertureMaskResult`: data URL for an aperture preview image and worker diagnostics
- `WorkerDiagnostics`: worker status, current fallback status message, optional i18n message key for known lifecycle states, optional Pyodide version, and optional stage-based initialization percentage
- `OpticsWorkerApi`: `initialize`, `getStatus`, `computeConvolvedImage`, `renderComparisonDiagnostics`, and `renderApertureMask`

[`src/workers/client.ts`](../src/workers/client.ts) creates the module worker and wraps it with Comlink. [`src/hooks/useWorkerClient.ts`](../src/hooks/useWorkerClient.ts) owns the React-side session singleton for the app-created worker client and initializes diagnostics. Known app-controlled worker lifecycle diagnostics carry stable i18n keys plus fallback text; unexpected thrown error messages remain literal for debugging. The React UI talks to that Comlink proxy rather than importing worker or Pyodide code directly.

## Pyodide Worker

[`src/workers/optics.worker.ts`](../src/workers/optics.worker.ts) exposes the `OpticsWorkerApi` implementation with Comlink. Initialization loads Pyodide, installs Pyodide packages, writes the embedded Python sources into Pyodide's in-memory filesystem, and installs the bundled `prysm` wheel. During startup the worker reports determinate stage-based diagnostics through `getStatus`: starting worker, loading Pyodide, loading Python packages, loading bundled Python sources and assets, installing `prysm`, and ready.

Before calling `loadPyodide`, [`src/workers/pyodideModule.ts`](../src/workers/pyodideModule.ts) preloads `pyodide.asm.js` with its JavaScript-to-WebAssembly tail calls removed. This works around [WebKit bug 329421](https://bugs.webkit.org/show_bug.cgi?id=329421), which can corrupt floating-point arguments such as FFT scale factors in Safari. The patch throws if the Pyodide source no longer matches, so recheck it when upgrading Pyodide.

The worker imports Python package files with Vite `?raw` imports and writes them under `/home/pyodide/hoa_visualizer_utils`. It imports binary assets with Vite `?url` imports and writes them into the same package tree. This keeps the Python source package in [`src/hoa_visualizer_utils`](../src/hoa_visualizer_utils) as the source of truth for both Python tests and browser execution.

## Result Data Flow

`computeConvolvedImage` converts the TypeScript input into Python globals, converts wavelength-scoped telescope coefficient keys from `"n,m"` strings to `(n, m)` tuples, converts aperture settings to an `ApertureSpec`, and calls [`compute_simulation`](../src/hoa_visualizer_utils/simulation/compute.py) with the required channel lists, diagnostic wavelength, and seeing settings. Monochromatic calls send one `550 nm` channel and a `550 nm` diagnostic wavelength; polychromatic calls send the fixed `550 nm`, `656 nm`, and `486 nm` channels and use the active wavelength tab for PSF, wavefront, and MTF diagnostics. If the UI omits seeing, the worker supplies `0`. For long exposures, the Python simulation applies the atmospheric OTF to the PSFs used for convolution and MTF, and the Wavefront Map shows only telescope aberrations. For short exposures, it adds one seeded atmosphere snapshot to the telescope wavefront, which all three outputs share. The returned `OpticalSimulation` object is rendered by:

- [`render_convolved_image`](../src/hoa_visualizer_utils/rendering/convolved_image.py)
- [`render_psf`](../src/hoa_visualizer_utils/rendering/psf.py)
- [`render_wavefront`](../src/hoa_visualizer_utils/rendering/wavefront.py)
- [`render_mtf`](../src/hoa_visualizer_utils/rendering/mtf.py)

Each renderer returns PNG bytes. The worker base64-encodes those bytes into `data:image/png` URLs and returns them to the React UI.

Advanced Mode includes a Settings drawer selector for the final diagnostic panel. It defaults to Wavefront Map and can switch to MTF. The worker returns both `wavefrontImageUrl` and `mtfImageUrl` for each simulation result, so changing the selector swaps the displayed panel without starting another worker computation.

`renderApertureMask` converts aperture settings to an `ApertureSpec` and calls [`render_aperture_mask`](../src/hoa_visualizer_utils/rendering/aperture_mask.py) without computing a full simulation. It returns a non-enlargeable PNG preview for the advanced aperture mask modal.

[`ApertureSettings`](../src/types/domain.ts) carries the outer aperture shape, rotation, central obstruction ratio, obstruction shape, obstruction rotation, spider vane count, spider vane width ratio, spider vane rotation, Gaussian apodization enabled state, and Gaussian standard-deviation ratio. The worker maps those serializable fields directly into the Python `ApertureSpec` used by both full simulations and aperture preview rendering.
