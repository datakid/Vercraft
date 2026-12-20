# Vercraft

Independent static Vercel deployment manager. Serve this folder as a static site at `/index.html` on trusted localhost or HTTPS. No build, package manager, server component, URL parameters or configured public deployment. Use a dedicated trusted origin without injected scripts. Serve with `Content-Security-Policy: frame-ancestors 'none'` as an additional HTTP response header to prevent framing.

## Workflow

The initial 48 deployments are simulated. Connect Vercel accepts a short-lived, minimally scoped personal token from Vercel's account settings. The optional team ID bypasses team discovery. Disconnect or reload to forget the session. Workspace menu switches scopes. The application uses local Inter, IBM Plex Mono (licenses included), custom SVG icons and a canvas illustration. Light/dark follows system until manually switched for this tab.

Search with `/`, filter by project/status/environment and sort by time. The header checkbox covers all filtered pages. Filter changes clear the selection. Smart select replaces it; retention rules count across the entire project, not just visible results. Keep latest counts failed/active builds too; use Keep latest ready to preserve the last successful one. Review IDs before permanent deletion. Known production targets and active builds are excluded. The client rechecks the project before each deletion; no transactional guarantee against concurrent changes. Stop halts future requests, not already submitted operations. Batches stop on first error and do not undo earlier successes. Do not change production aliases or promote concurrently.

Click a row for details, build logs and available actions. Ctrl/Cmd+K opens the API command interface. `help` lists supported commands (ls, projects ls, domains ls, inspect, logs, rm, cancel, redeploy, rollback, promote, keep, refresh). No arbitrary shell, Node CLI, local filesystem commands or flag passthrough.

## Data and limitations

`api.js` adapts the supplied client, normalizes Vercel metadata, and contains demo fixtures. `app.js` renders and selects records. `control.js` handles scopes, review, actions and terminal. No database, local/session storage, CDN, tracking or proxy. Tokens and API data are held in page memory. Fetch sends the bearer token directly to https://api.vercel.com with credentials omitted, no-store and no redirects. The external token-settings link opens only on click. Protect the host and browser: extensions, developer tools and injected scripts may access the session. Do not share build logs or tokens.

Full histories and file scans may be slow or rate-limited. Listed file sizes are partial metadata where available, not actual billing or reclaimable bytes. Status is a snapshot; refresh to see changes. Vercel must permit browser CORS for each endpoint and method. Team scope, plan and API version can restrict actions. No live account or mutation validation performed. Before production use verify connection, pagination, target detection, logs and actions on a disposable project from the intended origin. No publishing performed.
