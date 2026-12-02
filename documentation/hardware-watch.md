# Hardware Watch

Hardware Watch is a logged-in tool at `/hardware-watch`. It watches publisher RSS and Atom feeds for hardware useful for local AI. Its catalogue keeps structured specifications and the reports behind them for future comparison tools.

## Access and operations

The catalogue, settings, source health, alert history and digest archive form one private, admin-managed collection. Admins receive `hardware.watch.read` and `hardware.watch.manage`. Family and user accounts receive neither by default. Both capabilities are required to change settings. Explicit grants follow the same scope. There is no additional admin override, machine API, user-selected owner, upload or file storage. The scheduler is an application-owned service. Its durable jobs belong to this collection. It reads current alert policy again before delivery.

Browser changes use small, rate-limited POST forms and the shared session CSRF token. Private pages use local assets, escaped text, validated article links, no analytics and private/no-store responses. Keep these paths out of edge caches. Feed requests use public HTTPS on the standard port, DNS address checks at connection time, a deadline, bounded redirects and a response limit. Only the local AI Gateway receives feed excerpts. Pushover receives a short announcement and a publisher link when alerts are enabled. Operational logs contain failure categories and record identifiers.

## Scheduling and history

The worker seeds the proposal’s 13 sources once. In **Settings → Sources**, add, edit, pause or remove feeds. Each scan claims its next 12-hour slot in MongoDB before contacting publishers. The worker visits up to 32 enabled feeds sequentially, with a 15-second deadline, two redirects and a 6 MiB limit per response. It reads up to 60 entries per feed. Failed feeds back off up to four days. Successful feeds retain their HTTP cache validators. Removing a source preserves its historical evidence. Polling defers when the 2,500-entry queue has insufficient space for a feed.

The database queue holds keyword-matched articles across restarts. Before each inference the worker checks for a local AI batch session, ComfyUI activity, Gateway reservations, active or queued GPU work and current GPU telemetry. When the existing durable batch integration is enabled and configured, its host-level idle proof must also pass. A positive host check allows idle resident models and attributed desktop activity. Without host attribution, the worker waits if the current reading or any of the Gateway’s last five samples reaches 10% GPU utilization. Lower readings allow work when the scheduler and other checks are clear. Model residency and allocated VRAM alone do not indicate an active job. The Gateway handles unloading models when needed. Busy or unverified availability leaves work queued, and the dashboard shows the reason for the wait.

The Gateway arbitrates inference. One job at a time uses `qwen3.8:27b-vllm`, an 8,192-token context, up to 2,600 output tokens and a three-minute deadline. Validated results are checkpointed before publication. Three invalid replies fail the article. The dashboard shows the failure count.

Catalogue identities use manufacturer and model, including explicit SKU variants. Each reported specification retains its source and announcement stage. Higher-confidence evidence takes precedence over speculation. Missing values stay unknown. Alert rules apply to fresh, dated reports and a given product and stage can trigger one delivery. Pushover is initially off. An interrupted or unconfirmed delivery is recorded in history to prevent duplicate sends.

Weekly digests cover Monday through Sunday in UTC. They group the week's newly catalogued reports by product, show counts by hardware type and compare the total with the preceding week. Each digest retains its leading announcements and source links. Reports delayed by GPU use appear in the week their analysis finishes. Completed catalogue evidence, digests and alerts are retained. Unrelated feed entries and terminal extraction failures expire after 90 days. Pending work does not expire.

## Deployment and verification

The database-ready worker initializes new MongoDB collections and indexes. Existing records need no migration. `HARDWARE_WATCH_ENABLED=false` pauses the background worker. The tool reuses the site's AI Gateway and existing Pushover configuration. Rotate Pushover credentials using the existing environment configuration. Roll back by reverting the feature and redeploying. Its collections can remain for a later release.

Run the focused Jest suites with `npm test -- hardwareWatch --coverage=false`. To include the MongoDB workflow tests, set `HARDWARE_WATCH_TEST_MONGO_URI=mongodb://127.0.0.1:PORT/hardware_watch_test` to a disposable local server. The tests create and drop a unique fixture database and substitute feed, model and notification responses. Coverage includes role grants and denials, CSRF and method handling, unsafe outbound destinations and redirects, malformed feeds and model output, busy GPU deferral, crash recovery, evidence merging, alert deduplication and weekly boundaries.
