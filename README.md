# Vercraft

Adapted from https://github.com/datakid/Vercraft (main, 1a3065ee30a7bc988ec1bfedb19f50054731d41a). Independent static deployment manager. Serve `/index.html` on dedicated trusted HTTPS or localhost. No build, URL parameters, server component, database or configured public deployment. Keep the local fonts and license files. Set the HTTP header `Content-Security-Policy: frame-ancestors 'none'` on the trusted host. Do not handle real credentials in an editor or on a shared origin with injected scripts.

## Workflow

The demo starts with 248 simulated deployments. Click a metric to browse all builds, ready builds or file storage. Charts show daily counts and known file sizes over 24 days, plus the recent rolling ready share. Projects lists domains and links to filtered deployments. Open Storage to scan file metadata, review category totals, learn about retention and separate cache/store controls or select eligible previews older than 14 days. Listed sizes can be partial and double-count shared files. They are not billed or reclaimable storage. File type is inferred from extension. There is no direct purge of external stores, databases or caches.

Use `/` to search, select across all filtered pages and review deployment IDs before deleting. Smart select retention counts across entire projects including builds outside the filter. Open a deployment for logs, file inspection and actions. Ctrl/Cmd+K opens the limited API terminal; type `help`. No shell access. The client checks the production target before each deletion, but cannot prevent concurrent changes. Avoid concurrent promotions and alias changes. Stop prevents future requests, not submitted operations. Deletion can permanently invalidate deployment URLs and rollback options. Verify any ambiguous result in Vercel before retrying.

## Privacy and recovery

Use Connect Vercel with a short-lived, narrowly scoped token. Enter a team ID to bypass discovery. The token stays in memory, sent only to api.vercel.com with omitted credentials, no redirects and no-store. Disconnect or reload to forget credentials. No analytics, proxy or CDN. Extensions or other scripts running on the origin could access sensitive data.

`session.js` uses `sessionStorage` under `vercraft.tab.` for demo state and theme. Optional Save progress in this tab also retains the workspace ID, a token/scope fingerprint, filters, search, page, selections, measured sizes and incomplete paged history metadata (including commit details) in plaintext. Not tokens or build logs. Reconnect with the same token and workspace to resume; run Scan missing sizes again to skip measured files. Incomplete history checkpoints cover up to the first 6,000 rows and expire for resume after 30 minutes; refresh after resuming to enable changes. Session storage has browser-dependent quotas and may survive browser session restoration. Use Disconnect or Forget to discard workspace progress. No automatic mutation replay.

## Implementation and remaining validation

`api.js` paginates and normalizes results. `transport.js` handles requests, JSON and file traversal in a dedicated Worker with browser fallback. Serialized request starts are spaced by at least 360 ms. GETs retry transient failures with backoff and honor exposed rate headers; long waits interrupt the job. This reduces bursts, not upstream quotas. `app.js`, `dashboard.js` and `control.js` handle rendering, storage, selection and actions. In-app refresh keeps the current view available while fetching metadata. Initial connection still requires history pagination. Large scans still require one API request per unmeasured deployment.

Not published or verified against a live account. Test browser CORS, API versions, plan and token permissions, pagination, 429 handling, worker fallback, tab restoration, logs, file metadata and mutations on disposable projects before production use.
