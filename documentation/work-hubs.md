# Work hubs

## Security contract

Logged-in, sensitive. Admin, family and user bundles have work.hub.use (including linking their authorized sources, configuring workflows and reviewing knowledge) on their current memberships only. Only the admin bundle has work.hub.manage for creating hubs and managing rosters. No content override. A single nullable primary must belong to the account's membership set. Browser mutations use POST or other unsafe methods with shared session CSRF, bounded scalar fields, validated IDs and scoped queries. No public access or uploads. Private no-store responses, no analytics, escaped text, safe local or HTTP(S) navigation only. Links never trigger server fetches.

Source records retain their own access policy. Optional workHubId on Conversation5 and CodexSession, missing means unlinked. Explicit linking shares existing and future prompt/answer text with hub members including contributions from other authorized participants. Relinking requires access to both hubs. History reads current links. Derived reports, custom threads and knowledge versions persist in private Mongo collections until operator deletion, even after unlinking. No credentials, personal text or model responses in logs, only stable failures and operational metadata.

No external machine callers. The in-process scheduler works one hub at a time with bounded local inference, no tools, no redirects or external providers. All retrieval, suggestions and writes are hub scoped. Humans approve changes. Test denied roles, foreign IDs, revoked membership, CSRF, invalid/oversized inputs, inert rendering, source filtering, isolation, local-only fallback and repeat execution. Use existing authenticated origin and session secrets, bypass edge caches, retain existing WAF and rate limits. No secret changes or required backfill. Roll back by stopping workers and reverting application code, preserving database backups.

### Personal tasks

The logged-in **To do & to buy** tab and badge also require the My Account task policy (dashboard.account.read and scheduletask) for every role. The count uses one time-limited query scoped to the signed-in account name. It includes all incomplete Ongoing and Overdue to-do and purchase items under the [Tokyo date rules](task-planning-release.md), independent of the 40-row preview. Due today, Upcoming and automatic accounting reminders remain visible but do not count.

The tab reuses the private dashboard card and [owner-only completion shortcut](mypage-task-shortcut.md), including their existing limits, accounting access checks, text rendering, and CSRF-protected PATCH. Tasks never enter shared history, summaries or storage. No new integrations, retention or deployment changes. Test missing grants, non-members, owner isolation, count failures and confirmed completion.

## Getting started

1. Open **Work hubs** from Tools & navigation or visit `/work-hubs/admin` as an administrator. Create the hub and choose a membership for each user, including yourself if you need access.
2. Members can switch hubs from the hub header. In Settings, choose a primary hub or clear it. The My account redirect is optional. The dashboard remains at `/mypage?dashboard=1`.
3. Use Quick settings in Chat5 or the Codex session form to select a hub or **No work hub**. Interactive new sessions default to the primary hub. Existing records without a link stay private. Automated jobs and copies do not inherit that default. Chat5 participants outside a hub can still contribute to a linked conversation. Only session owners can link Codex sessions and only their own requests and final responses are included.
4. Add a custom message in History or use Reply on an existing custom message. Use Settings to add shortcuts, customize daily activity, working practices and incident reports, or add and pause summary types. These settings are shared by the hub. The current per-hub safety limits are 50 shortcuts and 500 summary types.
5. In Review, compare a proposal with its source report and current version. Edit before approval or reject it. Version history is available from each published entry. If publication is interrupted, use **Finish publishing** to complete the saved decision.

## Nightly operations

The database-ready scheduler checks every 15 minutes and on startup. It starts processing completed Tokyo calendar days after a five-minute grace period, beginning with the hub creation date. Inactive days produce no report. It summarizes earlier messages in each continuing thread as background. Linking older material adds it to live history without regenerating completed reports. Completed reports and review decisions survive retries. Failures leave the checkpoint in place and log a safe reason in the work_hub category.

Configure a trusted, on-premises AI Gateway with local Ollama and Nomic embeddings. See `env_sample` for the optional `WORK_HUB_GATEWAY_URL`, `WORK_HUB_MODEL`, `WORK_HUB_FALLBACK_MODEL` and `WORK_HUB_SIMILARITY_THRESHOLD` settings. Restart after changes. The client accepts only loopback or private literal addresses, rejects redirects and requires an Ollama catalog match. Keep the Gateway and its model routing on the trusted network. Only a context error triggers the second model. The best cosine match at or above the threshold selects an existing entry, otherwise the proposal creates a new entry. Embeddings stay in the hub's knowledge collection.

Each scheduler pass processes up to 32 hub-days within a 90-minute scheduling window. Per-day limits include 512 inference calls, 512 active threads, 16 MiB of serialized messages including earlier context and 5,000 knowledge entries. Exceeding a limit pauses progress for that hub and logs an error for follow-up. The history reader requires MongoDB 5 or newer for concise correlated lookups. Retain the unique partial index on linked Chat5 message IDs to prevent legacy shallow copies from publishing the same message twice.

Run `npm test -- tests/unit/workHub --coverage=false` for isolated checks. Set `WORK_HUB_TEST_MONGO_URI` to a disposable MongoDB instance to also test real queries and page rendering. The integration test creates and drops its own randomly named database and uses synthetic model responses.
