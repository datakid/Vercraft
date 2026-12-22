# Vercraft

Independent static Vercel deployment manager adapted from https://github.com/datakid/Vercraft. Serve `/index.html` on a dedicated trusted HTTPS origin or localhost. No URL parameters, build step, package manager, third-party runtime, proxy or configured public deployment. Keep the existing CSP and add `Content-Security-Policy: frame-ancestors 'none'` as an HTTP header. Self-hosted Instrument Sans, JetBrains Mono and Instrument Serif licenses are included (`sans-OFL.txt`, `mono-OFL.txt`, `serif-OFL.txt`).

## Interface

This workspace contains the active static app from upstream revision `d44ef6b` plus the source commands and an Echo Stack visual pass. `mark.svg` is a near-black tile with a white and lime V, shared by the header and favicon. `stack.svg` is the Echo Stack illustration: concentric lime V outlines fading upward from a solid base node on a black plate, using `href` only. `grain.svg` is a tiled noise overlay applied at low opacity by `polish.css`. `polish.css` restyles `console.css` without changing the virtual row height: cream dot-grid ground, near-black surfaces, one acid-lime accent (`#c9f21f`, ink `#16150f`), Instrument Serif display headings, uppercase mono labels, hairline borders and 2px radii. The primary button is ink in light mode and lime in dark mode; panels and dialogs carry a solid lime offset shadow; the focused row and active project use a lime marker. The connected console and dialogs inherit the same tokens. The desktop console retains Projects, Deployments and Deployment details, with compact layouts for smaller screens.

`appearance.js` applies System (default), Light or Dark before paint and tracks OS changes in System mode. `menus.js` provides the theme, workspace, environment and status pickers. Use arrows, Home/End, Enter or Space, and Escape. No additional external dependencies. The connect screen was checked in desktop and mobile viewports; dark theme, keyboard navigation, populated console rows, details buttons and scrolling still need a pass with real data before release. No comparative speed benchmark has been run for the visual refresh.

## Use

Connect with a short-lived Vercel access token of minimal scope. An optional team ID bypasses discovery. Requests go directly to api.vercel.com without cookies, redirects or HTTP caching. Use only on an origin you trust; injected scripts and browser extensions may access sensitive data. The token, deployment data, selections, logs and activity stay in memory until reload or disconnect. Only the theme preference uses sessionStorage (`vercraft.tab.theme`). Legacy tab progress is not read, overwritten or replayed.

Choose a project to load its first 100 deployments. Additional pages stream into per-project, per-filter maps. Environment, state and age filters go to Vercel. Search uses a local index and a 120 ms debounce. Refresh checks the production target and the current view's first page or resumes interrupted pagination. Older cached pages may not reflect external changes. Reconnect to discard all cached views.

Use `/` to search, `j` and `k` to move, `x` to toggle, shift-click for ranges and Delete to review. Presets replace selection among loaded matches, not the entire account. Keep latest N skips the first N matches before selecting eligible rows. Selections persist within a project across filters; review hidden IDs before confirming. Open Activity for operations, logs, progress and retries.

## Source commands

Use Download source or Compare with previous in Deployment details, or focus a row and press D for a local, uncompressed ZIP or C to compare it to the next strictly older deployment in the project, independent of filters. Results appear in Activity. `source.js` loads only on demand and decodes the base64 JSON envelope Vercel documents for file contents. Downloads use at most three of the six shared read slots, but also share the API rate limit. Comparison uses paths, file IDs and modes, not a byte-by-byte diff. Both commands depend on Vercel exposing regular files with IDs; the tree is not necessarily a full Git checkout. Vercel's API only keeps a file tree for deployments created with the Vercel CLI or API `files` key; Git-connected deployments answer 404 File tree not found, which the app reports as an unsupported deployment. Non-file entries and files without IDs are skipped. A failed file read cancels the archive. ZIP limits: 65,534 files and 256 MiB including local headers. Source contents stay in the browser; keep downloaded archives private.

Reconstruction benchmark: nine alternating-order runs per version after warm-up using mocked API responses and 1,000 deployments in Chromium. All 11 median timings were within the 10% slowdown limit, worst +6.90% for connection. The capture wrapper timed out waiting for its completion selector but logged every median. Comparison and ZIP structure/binary smoke checks used fixtures. Verify with a disposable Vercel project before relying on recovery. Not tested during concurrent downloads.

## Operations

Six parallel reads and four mutations share a 429 pause, using exposed retry/reset headers or exponential backoff. Non-idempotent POSTs are not automatically replayed after ambiguous failures. Deployment lists use v6 with until; projects use v10 with from. The public Vercel SDK exposes from and until on projects but no file size on FileTree, so Space is omitted.

Delete checks the project's current production target once, excludes live and active builds, retries transient failures three times, stops pending work on 403, removes successful and already-gone IDs locally and checks the affected time range for unexpectedly retained IDs. Stop cannot undo submitted requests. Avoid simultaneous alias changes, promotions or rollbacks: production can change after the check. Deletion can permanently break URLs and rollback options. Verify ambiguous outcomes directly in Vercel before retrying.

## Validation remaining

A browser simulation with mocked API responses displayed the sidebar before deployment requests and rendered rows before page two, searched 5,000 rows and deleted 300 matches through a forced 429, with 4,700 left. No live Vercel requests or mutations were tested. Before production use, validate CORS and rate-header exposure, pagination cursors, deployment filters, file metadata, token permissions, production protection, action endpoints and post-delete verification with a disposable team and 300 disposable deployments.
