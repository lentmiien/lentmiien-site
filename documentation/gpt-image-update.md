# GPT Image models and shared private library

## Security contract

- Feature/zone: GPT Image Studio, model-pinned chat tools and image/reference library; logged-in.
- Principals: validated application users. No new machine credentials or anonymous operations.
- Classification/scope: private shared library for **all authenticated site users**, approved by Lennart in request `796f5eee-98c5-46cc-a77c-d000316d951c`. No owner restriction or admin override. Legacy public media remains public.
- Capabilities: `gpt_image.library.read`, `gpt_image.library.like`, `gpt_image.generate`; explicit role bundles preserve existing logged-in access. Tools revalidate their application principal; caller-supplied identity/model overrides cannot elevate access.
- Mutations: POST with shared session CSRF token/origin validation before multipart parsing. Like IDs and reference IDs are validated.
- Bounds: 32,000 prompt characters, 1–10 outputs, 16 total references, at most 8 uploads of 12 MiB each; decoded raster and stored-byte limits; bounded concurrent generations and browser mutation rate limits.
- Output: escaped Pug/textContent, safeJson configuration, raster MIME allowlist and opaque generated filenames. No prompt text in new filenames.
- Storage: all new outputs and uploaded references outside static roots; authenticated media route checks shared-library record membership and safe file resolution. No public copies or public generated variants. Private lazy thumbnail derivatives are documented in [image-gen-thumbnails.md](image-gen-thumbnails.md#gpt-image-studio-and-bulk-output-previews-october-2026). Symlinks are rejected in private storage and static aliases into it are blocked.
- Outbound: OpenAI Images API only; references are read locally and uploaded as bytes. No client-controlled URL fetching.
- Cache: private/no-store on studio, APIs and original media (including errors); authorized thumbnails use private/no-cache revalidation as documented in the thumbnail contract; no analytics; nosniff, no-referrer and noindex headers.
- Logs: actionable failures with stable messages and bounded diagnostic codes, without prompts, filenames, usernames, credentials or provider response bodies.
- Retention: durable library; failed new writes cleaned up, no automatic legacy migration/deletion. Back up private media alongside MongoDB.
- Negative tests: unauthenticated/missing capability/invalid principal, unknown or unregistered media, traversal/symlinks/static aliases, CSRF, invalid uploads and model options, excess work and spoofed identity.
- Legacy plan: retain existing file URLs verbatim and resolve legacy references only from the existing image directory. Missing model metadata falls back to `gpt-image-2` at read time. No database rewrite.

## Model contracts and evidence

### GPT Image 2.6 Studio extension (2026-11-05)

This extension retains the security contract above, including the logged-in shared-library scope, capabilities, CSRF, provider, retention and failure logging. It adds no routes or chat tools and preserves the existing default model. Outputs from `gpt-image-2.6-sunburst` and `gpt-image-2.6-flare` use the same collection and private storage.

The [image generation guide](https://developers.openai.com/api/docs/guides/image-generation) and [2.6 prompting guide](https://developers.openai.com/api/docs/guides/image-prompting) document complexity (`low`, `medium`, `high`, default `high`), quality through `xhigh`/`max`, transparent backgrounds, markup overlays, and generation-only SVG/GIF output. SVG requires one output. GIF frame count is 2–64 and duration is 20–2000 ms, rounded to 10 ms. Compression remains JPEG/WebP-only. Input fidelity and reasoning summaries are not sent. The general API reference still lists older models; the 2.6-specific guides are the source for these additions.

Additional security bounds: one markup upload, capped at 12 MiB, validated as a transparent PNG matching the first reference after orientation, at most 16,777,216 pixels. Markup is sent to OpenAI but not retained. Generated GIFs are limited to 64 frames and 40 million decoded pixels across the requested animations (an application limit, not a claim about the provider's unpublished aggregate budget). SVGs are limited to 2 MiB of validated static vector XML; scripts, external resources, embedded images, entities and active content are rejected. SVG delivery uses a sandboxed CSP; thumbnail rendering opts into validated SVG only for this private library. GIF thumbnails show the first frame. SVG/GIF outputs cannot be reused as edit references through this UI. Negative tests cover unsupported model/format combinations, malformed numbers, unsafe SVG, invalid markup, animated output limits, and authorized media delivery.

No dependency, environment, capability or database migration is needed. Deploy server code and browser assets together. Rolling back code retains records/files but older code cannot serve the new formats. Verification uses synthetic provider responses and temporary local storage; account access and live provider behavior require an authenticated deployment check.

Verification: focused generation, client, validation, storage and media tests passed. The full suite passed on the pinned Node 26.13.0 with `volta run --node 26.13.0 npm test -- --maxWorkers=2 --workerIdleMemoryLimit=512MB`: 459 suites / 6,869 tests passed, 17 suites / 261 tests skipped, all coverage thresholds met. A prior serial full run exhausted the default Node heap; recycling workers completed successfully. Desktop and mobile static browser previews were inspected, including conditional controls, and the official Flare SVG example passed static-vector validation. `git diff --check` passed. No live provider calls, production data access or deployment was performed.

Checked **2026-09-10** against official OpenAI documentation:

- [Images generation reference](https://developers.openai.com/api/reference/resources/images/methods/generate)
- [Images edit reference](https://developers.openai.com/api/reference/resources/images/methods/edit)
- [Image generation guide](https://developers.openai.com/api/docs/guides/image-generation)
- [GPT Image 2.5 prompting: model parameters](https://developers.openai.com/api/docs/guides/image-prompting#model-parameters)
- [Sunburst model](https://developers.openai.com/api/docs/models/gpt-image-2.5-sunburst), [Flare model](https://developers.openai.com/api/docs/models/gpt-image-2.5-flare)

| App contract | GPT Image 2 | Sunburst | Flare |
| --- | --- | --- | --- |
| Model ID | `gpt-image-2` | `gpt-image-2.5-sunburst` | `gpt-image-2.5-flare` |
| Generate / edit | Both | Both | Both |
| Quality | auto, low, medium, high | auto, low, medium, high, xhigh, max | auto, low, medium, high, xhigh, max |
| Background | auto, opaque (existing choices retained) | auto, opaque, transparent | auto, opaque, transparent |
| Studio default | selectable | **default** | selectable |
| Tool name | `generate_image` (unchanged) | `generate_image_sunburst` | `generate_image_flare` |

The generation and edit references explicitly name all three models. The Flare model overview does not list an edit endpoint, but the endpoint-specific reference explicitly supports Flare edits; implementation follows that reference and the image-generation guide. No live generation/edit requests or credential/account inspection were performed. Account access, actual output quality, latency and billing remain unverified by this release.

Both endpoints document 1–10 outputs, prompts up to 32,000 characters, PNG/JPEG/WebP, JPEG/WebP compression 0–100 and moderation auto/low. Transparent output requires PNG/WebP. New tools reject compression with PNG; the original tool retains its documented behavior of ignoring PNG compression. The app keeps its existing defaults: one output, medium quality, 1024×1024, auto background/moderation, PNG, and compression 100 when applicable. These app defaults are distinct from the API's auto defaults.

All three accept auto or custom WIDTHxHEIGHT: each edge divisible by 16 and at most 3840, aspect ratio within 1:3–3:1, 655,360–8,294,400 pixels. More than 3,686,400 pixels is experimental. Studio supports existing presets and custom dimensions; new tool schemas advertise custom sizes, while the original tool schema retains its preset choices. All server paths validate the same numeric constraints.

Edit references are supplied through the installed OpenAI SDK's multipart `image` field using `OpenAI.toFile`, as demonstrated by the guide; up to 16 references. App upload limits are stricter: 8 uploads, 12 MiB each, one raster frame and at most 41,943,040 decoded pixels; stored/provider images must be below 50 MiB. The installed SDK supports string model IDs at runtime; no SDK/dependency update is required.

`input_fidelity`, masks, streaming/partial images, style and response_format are not exposed or sent. The guide explicitly says to omit input_fidelity for GPT Image 2; per-model tunable fidelity for 2.5 is not established by the generic edit field description, so this release does not add it. GPT image output arrives as base64. Provider `user` is derived from the validated application principal for tools and Studio. The original GPT Image 2 edit compatibility retry remains intact; new models fail rather than silently dropping requested options.

## Storage and deployment

1. Deploy this commit through the normal development-to-production process; this task does not deploy or mutate production. No dependencies changed. Use pinned Node 24.20.0 and the existing lockfile (`npm ci` if installing a fresh release).
2. Configure `GPT_IMAGE_STORAGE_DIR` to a durable absolute directory, for example `/srv/lentmiien-private/gpt-image`, writable by the application user. If omitted, the default is `<application>/private_data/gpt-image`, ignored by git. Keep it outside all public, game, vendor and VUE static roots and outside disposable release/cache/tmp directories. Unset the variable to use the default; an explicitly empty value, relative path, surrounding whitespace or control character is invalid. Existing ancestors must not be symlinks. On POSIX, the root and ancestors must be owned by the effective application UID or root and must not be group/other writable; trusted sticky ancestors such as `/tmp` are permitted, but the storage root itself must not be shared-writable. Use the same service UID for instances sharing a volume. New directories/files use 0700/0600 subject to OS permissions/umask; provision the root with 0700. The app does not chmod/chown existing directories.
3. Persist this directory across releases/restarts and back it up with MongoDB. Multiple app instances must share the same media volume; configure filesystem permissions accordingly. Do not point nginx/Cloudflare/static hosting, directory aliases, backup publishing or symlinks at this tree. App static mounts additionally refuse canonical paths inside it, including compressed aliases. Do not change the configured root without transferring the private tree intact.
4. Restart the app and any workers using the new code and storage configuration. The app eagerly validates storage independently of MongoDB startup; see readiness behavior below. Normal startup `seedMissingToolManagerEntries` inserts the two missing tool records using `$setOnInsert`; it preserves existing original/new custom definitions and enabled states. Check production logs for failed startup seeding. No force sync or destructive reseed is needed. Existing tool descriptions in MongoDB may still mention `/img` until manually edited; their runtime uses private storage regardless. Avoid a force sync just to update that description.
5. Select the new tools in the desired chat tool configuration after they appear in `/admin/tools`; startup does not change existing conversation selections. Existing capability bundles give all authenticated users this narrowly scoped image feature; admin-tool management retains its existing authorization.
6. Exclude `/gpt-image` and descendants from proxy/CDN caching, honoring `private, no-store`. The media endpoint returns inline raster MIME, opaque filename, nosniff and no-referrer, and does not use ETags, public immutable caching or range responses. Legacy `/img/...` content and caching remain unchanged. Sharing a new image URL externally requires the recipient to log in; existing public links remain public.
7. `CSRF_ALLOWED_ORIGINS` follows the existing shared CSRF configuration. Studio uploads and likes send the session token in `X-CSRF-Token`; upload checks happen before multipart parsing. Browser limits are 5 generation requests/minute and 30 likes/minute per user. Per process, at most two generations and one generation per principal run concurrently. Multiply these bounds when sizing multiple workers/instances; these are not distributed budget controls.

### Correcting the GPT Image 2.5 catalog entries

The model-card form and startup audit share the same checks for supported OpenAI
image models. Select type `image`, inputs `text` and `image`, and output `image`.
Catalog diagnostics use `gpt_image_model_cards`. Startup never rewrites stored cards.

If the model-card audit reports `in_modalities:missing_image` for Sunburst or Flare, run
`node --env-file=.env scripts/repair-gpt-image-input-modalities.js` on the deployment.
The command adds `image` to the input modalities of each uniquely matched OpenAI 2.5
image card that already accepts text and produces images. It prints the updated IDs and
the full audit result. Use `node --env-file=.env scripts/check-gpt-image-model-cards.js`
for a read-only check.

### Startup and per-provider storage readiness

On Windows, POSIX `stat.mode` bits do not describe NTFS permissions. Storage
validation invokes `scripts/assert-gpt-image-acl.ps1` with a bounded, hidden native
PowerShell process on each check. Provision the media root with inheritance
disabled and access only for the service identity, SYSTEM and Administrators;
set its owner to the service identity. Ancestors must have trusted owners
(the service identity, SYSTEM, Administrators or Windows TrustedInstaller), no
reparse points and no untrusted directory/child deletion or ACL/owner-changing
grants. Creating siblings at a volume root is allowed; untrusted access to the
media root or its future children is rejected. Null DACLs and inspection failures
fail closed. The ordinary private write/read/delete probe still runs. Missing
directories can only inherit an already-private parent's ACLs; pre-provisioning
the complete path is recommended. No existing ACLs are changed by the app.

Windows ACL integration tests require an explicitly provisioned trusted parent:
set `GPT_IMAGE_WINDOWS_TEST_DIR` to that absolute directory and run
`node node_modules/jest/bin/jest.js --runInBand --coverage=false --testPathPatterns gptImageWindowsStorage`.
The tests create and remove only their unique temporary children. Ordinary
Windows TEMP directories can have additional principals and are not assumed
private. These tests cover successful probe cleanup, untrusted read/write grants
and ancestor child-deletion rights.

`app.js` starts `initializeStorage()` immediately after loading configuration/logger, before importing the database. It performs the same path and filesystem probe used by generation. It never calls OpenAI, queries models/account access, or opens MongoDB. It is an optional-feature check: failure logs an **error** under `startup:gpt_image` and leaves the rest of the site running. It does not mark the whole site unhealthy or terminate the process. This follows the app's independent feature-startup handling; operators must inspect the GPT Image startup error even if the site's database health endpoint is healthy.

Every generation request checks readiness before processing references and **again immediately before each OpenAI generate/edit call**, including original-model compatibility retries. Readiness is never cached. A failed probe returns HTTP 503 with `GPT Image storage is unavailable.` (the equivalent error for tools), logs under `gpt_image`, and makes **zero subsequent provider calls**. This includes text-only generation with no uploaded references. After permissions/mount access is repaired, the next request can succeed without a process restart; changing the environment variable requires restarting every affected process. There is no public-storage fallback. Safe existing private media may still be read when only writes are unavailable; invalid paths/ownership are rejected for private reads as well.

Each probe validates lexical/canonical separation from public/games/node_modules/VUE roots, checks symlink and trusted-directory ownership/write permissions, then exclusively creates a unique `.gpt-image-probe-<UUID>` file with mode 0600 and no-follow flags. It writes and syncs random synthetic bytes, closes the write handle, reopens through the safe reader, compares the bytes and deletes the file. Probes have no media extension, do not match the media route filename contract, receive no database record and cannot be served by that endpoint. Concurrent checks use independent names; failed exclusive creation never removes another check's file. All failures close handles and attempt cleanup; failed deletion remains a failed preflight even if a cleanup retry succeeds. If the OS continues refusing cleanup, an actionable redacted error is logged and the inert private probe remains for operator cleanup. Successful probes leave no files behind.

For a deployment check without a provider call, run the following **as the application service user**, from the release directory on the actual media mount, with the same configured path (substitute your chosen directory). It exits 0 on readiness or 1 on failure and uses no database or API credentials; it does create/delete the private probe. It does not load `.env` or launch the application, schedulers or setup pipeline:

```bash
GPT_IMAGE_STORAGE_DIR=/srv/lentmiien-private/gpt-image node -e 'require("./services/gptImageStorageService").initializeStorage().then(ok => { process.exitCode = ok ? 0 : 1; });'
```

Logs contain only the failed stage (`path`, `create`, `write`, `read`, `delete`) and a bounded diagnostic code, never the configured path, probe contents, prompts, provider payloads or credentials. The readiness check proves current small-file I/O, not future disk capacity, large-output writes, MongoDB persistence, remote-volume durability or account access. Storage can still fail after a successful probe while a provider request is running; that unavoidable window cannot guarantee no billing for a later save failure. Fix mount/ownership/space issues before retrying, and retain the existing failed-write/partial-database-save reconciliation procedure.

No media or historical model backfill is required. The existing generation schema already has a model field; aggregation/serialization explicitly supplies the historical fallback. New uploads are held in bounded memory and written only to private storage after raster validation. No thumbnails/variants are generated by this feature. If variants are added later, they must use the same private storage and authorization.

Prompt to 3D remains on GPT Image 2. Its new image output is reused by Pixal3D through an optional `inputImage.storage = 'gpt-image'` marker and uploaded bytes, without a public duplicate. Deleting a Pixal3D job does not delete its shared GPT Image source. Legacy Pixal3D input records default to public storage; no unrelated upload or 3D-model migration is included. The existing configured Pixal3D gateway receives those bytes, just as it previously received the copied image.

Failed generations clean newly created files. If MongoDB partially inserts a batch, rollback removes only that new generation ID before deleting its files. If rollback also fails, files remain private and an actionable reconciliation error includes the generation ID. Investigate that batch before manual cleanup; do not delete historical media. Files without a library record cannot be served by the authenticated route.

Rollback must preserve the private volume and media-delivery code: old code cannot display or reuse new authenticated URLs. Prefer a forward fix or disabling the new tool selections to reverting private storage support.

## Verification

Automated checks use synthetic data, temporary directories, mocked MongoDB/OpenAI/gateway calls and local HTTP servers. They do not run app startup, setup.js against configured data, paid generations, database migrations or production commands.

The original `66bac25` full Jest run on pinned Node 24.20.0 passed all configured coverage thresholds: 285 suites / 2,775 tests. The focused run passed 15 suites / 163 tests; all 24 media tests also passed after the final error-handler review. Earlier runs on the shell-default Node 24.12.0 passed too. No pre-existing test failures were observed. Focused regressions cover the rendered selector, option changes, CSRF headers, private reference handoff and partial-save cleanup. Browser discovery returned no connected browser; no visual screenshot or live-provider assertion is claimed.

### Release-blocking correction verification

The correction adds exact private UUID PNG/JPG/WebP paths to `utils/chat5Markdown.js` and both `/js/chat5.js` and `/js/chat5_5.js` allowlists. It preserves existing local/inline-media behavior. Tests feed actual `GptImageToolService` results (synthetic OpenAI responses and local private writes) through realtime `toClientMessage` rendering and both client sanitizer functions using DOMPurify/JSDOM. They cover all three models/formats, legacy URLs, arbitrary routes, protocols, traversal, encoded/double-encoded paths, backslashes, malformed UUIDs, query/fragment/suffix tricks and attribute injection. Raw whitespace URLs are rejected by the shared renderer; DOMPurify can trim surrounding whitespace before the client validator, which still requires the exact allowed endpoint path.

Renderer inspection found the shared renderer also serves older chat/realtime paths; those inherit this correction. The product-description renderer's independent allowlist is outside tool-result chat delivery and remains unchanged. Studio/gallery and Prompt to 3D use the stored output URLs directly and do not have this Markdown allowlist regression. No general vision-input adapters were added.

Comparison against the parent of `66bac25` found the original tool's advertised valid options/defaults preserved: `gpt-image-2` pinning, all old presets, qualities, backgrounds, counts, moderation and raster formats; PNG compression remains ignored, JPEG/WebP compression defaults to 100 and accepts 0–100. Tests enumerate the seed's valid choices and verify defaults, aliases, model-override denial and original edit retry behavior. Strict invalid-input rejection, private storage/sharing, bounds and raster validation remain intentional security controls. `$setOnInsert` startup seeding is unchanged; no existing tool configuration or enabled state is overwritten and no forced sync is needed.

Storage tests use temporary directories and deterministic mocked create/write/sync/read/close/delete failures rather than root-sensitive chmod assumptions. They cover startup failure/recovery, missing directories, default and invalid configuration, unsafe/static/canonical overlap, symlink/dangling paths, trusted ownership, concurrent unique probes, collisions, read-back mismatch, cleanup failure and zero provider calls when readiness fails. No startup/test probes call OpenAI.

Reproduce the automated checks from the repository root (synthetic tests only):

```bash
volta run --node 24.20.0 npm test -- --runInBand --coverage=false tests/unit/gptImage*.test.js tests/unit/chat5Markdown.test.js tests/unit/chat5ClientSecurity.test.js tests/unit/toolManagerStartupService.test.js tests/unit/toolManagerService.test.js tests/unit/promptTo3dJobService.test.js tests/unit/pixal3dJobService.test.js
volta run --node 24.20.0 npm test -- --runInBand
git diff --check
```

Correction test results: final focused run passed 13 suites / 214 tests; the full run passed 286 suites / 2,851 tests in 73.997 seconds, with all configured coverage thresholds satisfied (67.35% statements, 43.72% branches, 77.56% functions, 67.98% lines across the curated coverage files). `git diff --check` passed. The first focused iteration had two assertions expecting DOMPurify to preserve raw URL whitespace; those assertions were corrected to check its safe canonical output, and both subsequent focused runs passed (208 then 214 tests). No account model listing, credential inspection or successful live generate/edit call was performed in this correction either. The existing official-source matrix above remains documentation evidence, **not verification of account access**.

Live checklist for Lennart after deployment:

- [ ] Configure a durable absolute private path owned by the service user, mode 0700, with trusted non-symlink ancestors. Restart all app/worker instances; check for `startup:gpt_image` errors (ordinary site health does not prove image readiness). Check storage persistence and startup logs; see all three selectable entries in `/admin/tools` without altered custom configurations. Confirm existing chat selections remain unchanged.
- [ ] Open Studio as a normal user: Sunburst selected, all three models listed; switching to GPT Image 2 removes xhigh/max and transparency; JPEG removes transparency, PNG hides/disables compression.
- [ ] Separately confirm project/account model access using the OpenAI dashboard or a read-only model listing; listing alone does not prove generation/edit success. This release has not verified account access.
- [ ] When ready to incur generation cost, generate one small image from each tool and Studio; verify original tool uses GPT Image 2 even after using Sunburst, and every result appears in the same gallery with the right label and renders inline in both Chat5 and Chat5.5/5.6 (including reloaded messages). Confirm an old record shows GPT Image 2 and its original URL.
- [ ] Exercise new upload edit, new-gallery reference edit and legacy-gallery reference edit. Inspect provider success and model metadata; no provider should be asked to fetch a login-only URL. Try an unsupported quality/format combination and confirm a 400 without an API generation.
- [ ] Inspect private storage after output/upload: no new GPT Image file in public/img or any variant directory. Open an output and an uploaded-reference URL as a second logged-in user; both work. Anonymous/expired sessions receive 401, never media bytes; legacy public URLs still work anonymously.
- [ ] Inspect media headers: private/no-store, correct raster MIME, inline safe filename, nosniff; refresh through your real proxy/CDN and verify no public cache hits. Invalid IDs/traversal and unregistered private filenames return no image.
- [ ] Check gallery pagination/filtering, likes, Open image and selected references across pages. Reject missing/invalid CSRF and cross-origin generation/like requests.
- [ ] Run Prompt to 3D when ready for its cost: image remains GPT Image 2, preview works, Pixal3D receives bytes, no public source copy; deleting its 3D job retains the gallery image.
- [ ] Restart and verify new outputs/references remain accessible and tool seeding stays idempotent. Visually check desktop/mobile layout and labels.

## Changed paths

- `.gitignore`
- `app.js`
- `controllers/gptImageController.js`
- `documentation/gpt-image-update.md`
- `env_sample`
- `models/pixal3d_job.js`
- `public/js/gpt_image.js`
- `routes/gpt_image.js`
- `services/data/toolSeeds.js`
- `services/gptImageModels.js`
- `services/gptImageService.js`
- `services/gptImageStorageService.js`
- `services/gptImageToolService.js`
- `services/pixal3dGatewayService.js`
- `services/pixal3dJobService.js`
- `services/promptTo3dJobService.js`
- `services/toolHandlerRegistry.js`
- `tests/unit/gptImageClient.test.js`
- `tests/unit/gptImageGeneration.test.js`
- `tests/unit/gptImageStorageReadiness.test.js`
- `tests/unit/gptImageMedia.test.js`
- `tests/unit/gptImageModels.test.js`
- `tests/unit/gptImageService.test.js`
- `tests/unit/gptImageTool.test.js`
- `tests/unit/pixal3dJobService.test.js`
- `tests/unit/promptTo3dJobService.test.js`
- `utils/gptImageAuthorizationPolicy.js`
- `views/gpt_image/index.pug`

Correction also changes `utils/chat5Markdown.js`, `public/js/chat5.js` and `public/js/chat5_5.js`.

## Knowledge and cooking image resolution (October 2026)

Knowledge Library detail/list previews, the Knowledge chat-image picker, Cookbook detail/import previews, and both cooking calendar views resolve stored image references at read time through `public/js/libraryImageReference.js`. The same module is available to Pug through `app.locals.resolveImageUrl` and to browser previews as `window.LibraryImages`. It also defines the unchanged private filename contract used by storage/delivery.

Supported references are bare private UUID PNG/JPG/WebP filenames, exact `/gpt-image/media/<filename>` paths, and legacy single raster filenames or `/img/<filename>` paths. A valid private filename mistakenly qualified with `/img/` is redirected to protected delivery by the resolver. Public filenames may include letters, numbers, spaces, parentheses, underscores, hyphens and dots, with PNG/JPEG/WebP/GIF/AVIF/BMP/TIFF extensions; qualified public names can be percent-encoded. External URLs, nested paths, traversal, double encoding, query/fragment suffixes, non-raster extensions, malformed private names and arbitrary authenticated routes are rejected. Rejected references render no image and are not passed to Sharp. Stored `images` arrays and Knowledge-to-Cookbook origin references are preserved.

Calendar range and create responses retain `recipe.image` for existing consumers and add `recipe.imageUrl` (validated local URL or null). The browser validates the resolved URL again and also understands legacy responses. Creating a calendar entry refreshes the range using the same rendering path; there is no separate calendar-entry update endpoint. Knowledge only looks up dimensions/FileMeta and generates social-preview URLs for a validated public image. Private images leave the site's default social image unchanged, with no public-disk lookup or private social URL. Missing public images produce a bounded `knowledge` warning without filenames or content.

This is maintenance of existing rendering, not a new access zone or operation. Private bytes remain in the existing logged-in shared library: valid principal, `gpt_image.library.read`, registered generation/reference membership, safe private-file confinement, and private/no-store delivery are still required. No admin override, new browser mutation, outbound host, storage namespace, retention change, public copy or authorization bypass is introduced. Existing legacy page authorization/CSRF behavior is not rebuilt by this correction; the media endpoint independently enforces its security contract even when referenced from a legacy page.

Regression checks use synthetic controller/model fixtures, rendered Pug and JSDOM previews, calendar load/create parity, hostile references, import/create/update preservation, social metadata/dimensions, and the existing media-route authorization/cache/confinement suite:

```sh
npm test -- tests/unit/libraryImageReference.test.js tests/unit/knowledgeCookbookImages.test.js tests/unit/libraryImagePreviews.test.js tests/unit/cookingCalendarService.test.js tests/unit/gptImageMedia.test.js tests/unit/gptImageWindowsStorage.test.js tests/unit/gptImageStorageReadiness.test.js --coverage=false --runInBand
npm test -- --runInBand
git diff --check
```

Deployment: release server/templates and the new shared browser asset together, restart the web process through the normal deployment workflow, and refresh cached pages/assets as needed. No environment, capability, Cloudflare, database migration, media copy or tool reseed is required. Existing durable private storage and library records must remain available. Rollback is a code/asset rollback; no data changes need reversal. Local tests do not verify the production storage mount or a live authenticated browser; after deployment verify existing images in Knowledge, Cookbook and calendar previews with an authorized session. This correction itself does not deploy or access production.
