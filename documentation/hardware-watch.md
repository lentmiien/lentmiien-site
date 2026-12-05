# Hardware Watch

Hardware Watch is a logged-in tool at `/hardware-watch`. It watches publisher RSS and Atom feeds for hardware useful for local AI. Its catalogue keeps structured specifications and the reports behind them for future comparison tools.

## Access and operations

The catalogue, settings, source health, alert history and digest archive form one private, admin-managed collection. Admins receive `hardware.watch.read` and `hardware.watch.manage`. Family and user accounts receive neither by default. Both capabilities are required to change settings. Explicit grants follow the same scope. There is no additional admin override, machine API, user-selected owner, upload or file storage. The scheduler is an application-owned service. Its durable jobs belong to this collection. It reads current alert policy again before delivery.

Browser changes use small, rate-limited POST forms and the shared session CSRF token. Private pages use local assets, escaped text, validated article links, no analytics and private/no-store responses. Keep these paths out of edge caches. Feed requests use public HTTPS on the standard port, DNS address checks at connection time, a deadline, bounded redirects and a response limit. Only the local AI Gateway receives feed excerpts. Pushover receives a short announcement and a publisher link when alerts are enabled. Operational logs contain failure categories and record identifiers.

## Scheduling and history

The worker seeds the proposal’s 13 sources once. In **Settings → Sources**, add, edit, pause or remove feeds. Each scan claims its next 12-hour slot in MongoDB before contacting publishers. The worker visits up to 32 enabled feeds sequentially, with a 15-second deadline, two redirects and a 6 MiB limit per response. It reads up to 60 entries per feed. Failed feeds back off up to four days. Successful feeds retain their HTTP cache validators. Removing a source preserves its historical evidence. Polling defers when the 2,500-entry queue has insufficient space for a feed.

The Site saves keyword-matched reports in MongoDB. Its submission worker checks the configured AI Gateway’s queue catalog and sends each article to `POST /gateway/v1/jobs/llm/chat` with `X-Job-Priority: 3`. It continues submitting while earlier jobs wait or run. The Gateway decides when to dispatch, including during GPU contention and reservations. A full Gateway queue leaves the remaining articles on the Site and supplies a retry delay.

Each report uses `qwen3.8:27b-vllm`, the Hardware Watch extraction schema, an 8,192-token context and up to 2,600 output tokens. Before the first POST the Site saves the exact request bytes, destination, priority, content type, public credential scope and UUIDv4 idempotency key. A lost submission response can be recovered by replaying those bytes and key on the original Gateway within its retention window. Once the receipt is saved, the Site discards the frozen request and retry key. Receipt IDs stay in private worker storage.

A separate collector polls saved receipts about every five seconds and honors longer `Retry-After` intervals. Jobs can wait at priority 3 for as long as higher-priority traffic continues. A Site restart resumes polling. After completion the Gateway keeps the result for 24 hours. The Site retrieves the native chat result, validates the extraction and checkpoints it before updating the catalogue or queuing alerts. A valid empty result records “No qualifying hardware.” A confirmed failed extraction can retry after 15 minutes, up to three attempts.

The dashboard distinguishes awaiting submission, queued at the Gateway, running and ready to catalogue. An interrupted Gateway job, an unknown receipt or a lost submission past its safe replay window appears under **Gateway outcomes needing review**. The worker records the Site report ID and reason in the `hardware_watch` log category. Review that report and any saved outcome before authorizing another extraction. Preserve Gateway receipt IDs and retry keys as secrets.

Catalogue identities use manufacturer and model, including explicit SKU variants. Each reported specification retains its source and announcement stage. Higher-confidence evidence takes precedence over speculation. Missing values stay unknown. Alert rules apply to fresh, dated reports and a given product and stage can trigger one delivery. Pushover is initially off. An interrupted or unconfirmed delivery is recorded in history to prevent duplicate sends.

Weekly digests cover Monday through Sunday in UTC. They group the week's newly catalogued reports by product, show counts by hardware type and compare the total with the preceding week. Each digest retains its leading announcements and source links. Reports delayed by GPU use appear in the week their analysis finishes. Completed catalogue evidence, digests and alerts are retained. Unrelated feed entries, terminal extraction failures and reports held for review expire after 90 days. Pending work does not expire.

## Deployment and verification

The database-ready worker initializes MongoDB collections and indexes. On upgrade, existing queued reports use the new submission path. A legacy synchronous claim can finish under its lease, and an expired claim returns to the queue. The collector resumes saved receipts only on the original configured origin. Hardware Watch uses `AI_GATEWAY_BASE_URL` or the existing LLM origin fallback and the Gateway’s ordinary local chat scope. `HARDWARE_WATCH_ENABLED=false` pauses the worker. Collect accepted jobs within their result-retention window before reverting to a release that only handles synchronous work.

Run `npm test -- hardwareWatch --coverage=false` for focused checks. Set `HARDWARE_WATCH_TEST_MONGO_URI=mongodb://127.0.0.1:PORT/hardware_watch_test` to a disposable local server to exercise claims, retry keys, restart recovery, catalogue publication, alert deduplication and digest history. The suite creates and drops its own uniquely named fixture database.

For a live queue check, also set `HARDWARE_WATCH_TEST_LIVE_GATEWAY=true` and run the focused suite. The opt-in test submits two synthetic articles at priority 3 to the configured Gateway, verifies that an identical replay returns the same receipt, and collects with a fresh client. It checks that the announced 72 GB accelerator reaches the fixture catalogue and that the hiring-outlook article records an empty extraction. Alerts are disabled in the fixture.
