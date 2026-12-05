# AI Gateway execution contract

**Status.** The checkout implements the first client migration step under `/gateway/v1/jobs`. It accepts native service payloads, returns durable receipts, schedules priorities 1–3 and supports queued, timed GPU reservations. The Site client still uses the deployed legacy interfaces. The typed operations, capability descriptors, artifact acknowledgements and sessions described below remain proposed. Paths start at the root of the `ai-services` checkout. Bare Python filenames refer to its `ai-gateway/` directory. [Job queue API](gateway/job-queue.md) · [Deployment checkpoint](ai-gateway-transition-checkpoint-2026-12-04.md) · [Client framework draft](ai-gateway-client-framework.md)

The proposed Gateway accepts an operation while the GPU is occupied, chooses when to dispatch it, and holds the required resources through execution and cleanup. A client can submit an article for analysis, disconnect, and return to the same ID to see its result or what it is waiting for. The Gateway owns model loading, queue order and reservations.

## What the design must support

The 2026-12-03 read-only inventory returned 174 OpenAPI path templates (Gateway API version `0.4.1`, OpenAPI `3.1.0`), 43 managed containers from `GET /containers`, and 22 model cards from `GET /llm/models`. The three numbers count different things. A container may serve several models, a route may proxy many actions, and a catalogued service can be stopped and startable on demand. The Gateway checkout reviewed was `8d431d4`. The live inventory establishes advertised interfaces and roles. Runtime performance and per-route traffic require measurement.

| Service family | Managed IDs in that inventory | Contract requirement |
| --- | --- | --- |
| Language models and decisions | `ollama`, `vllm`, `fast_llm`, `inkling`, `qwen38_flash_next`, `diffusiongemma`, `decision_liquid`, `decision_d3` | Model-specific limits, structured output, tools, streaming where supported, and exact model routing. |
| Retrieval and storage | `mpnet`, `nomic_moe`, `embeddinggemma2`, `reranker_qwen3`, `rag_store`, `rag_store_qdrant` | Distinct vector spaces, query/document roles, multimodal inputs and persistent storage. Reranking is a separately schedulable operation. |
| Perception and transcription | `hunyuanocr`, `teleocr`, `unlimited_ocr`, `wevisone_vl`, `locateanything`, `whisper`, `vibevoice_asr`, `crisperwhisper` | Bounded files, model-specific options, page/segment order, structured results and explicit partial failures. |
| Speech and music | `openaudio`, `voicevox`, `piper_en`, `piper_sv`, `piper_en_amy`, `piper_en_hfc_female`, `piper_en_cori`, `ming_tts`, `qwen3tts`, `omnivoice`, `yue2`, `acestep15` | CPU and GPU voices, ephemeral voice references, long generation, multiple audio outputs and archives. |
| Image workflows and 3D | `comfyui`, `trellis2`, `pixal3d` | Immutable workflow versions, input and output artifacts, upstream job identity, PNG/GLB delivery and verified reclaim. |
| Adapters, training and pipelines | `qwen3_lora`, `qwen3_qlora`, `modular_llm`, `lentmiien_training`, `lentmiienlm_lora`, `lentmiienlm_tensorboard` | Long-lived jobs, adapter identity, checkpoints, monitoring, and bounded or exclusive sessions. |

The inventory classified 31 containers as heavy, two as resident (`mpnet`, `nomic_moe`) and ten with GPU role `none`. Keep the resident policy as the compatibility default while qualifying on-demand loading for both embedding models. Venice and the configurable OpenAI decisions backend add remote execution. Record placement explicitly so a local-only workload cannot spend money or disclose input to a remote provider.

### Existing components to build on

| Existing implementation | Carry into v1 |
| --- | --- |
| `documentation/gpu-service-contract.md`, `ai-gateway/gpu_scheduler.py`, lifecycle hooks in `ai-gateway/app.py` | One physical GPU owner, affinity by service/model, fairness, training coordination, deterministic stop/start, stable VRAM reclaim, delayed resident warming. Keep the service-specific runtime and driver pins. |
| `ai-gateway/durable_batch_store.py`, `durable_batch.py`, `durable_batch_sessions.py` and the media/output modules alongside them | Single-writer SQLite/WAL ledger, immutable operations, receipt before execution, session generation/epoch, retained outputs, digest acknowledgement and independent cleanup proof. Extend this ledger and scheduler behind adapters. |
| `ai-gateway/host_gpu_evidence.py`, `ai-gateway/resident_evidence.py` | Host-side AMD client attribution, resident identity, residual VRAM bounds and explicit evidence failures. These are inputs to a per-policy admission decision. |
| `ai-gateway/qwen_inference_sessions.py`, `documentation/gateway/qwen3-lora-inference-sessions.md` | Owner-authorized warm adapter sessions, hard expiry and verified cleanup. Preserve this contract for TARIC until parity is demonstrated. |
| Chat, Comfy, OpenAI-compatible and Venice handlers in `ai-gateway/app.py`, `vllm_routes.py` and `venice_routes.py` | Retain their wire formats. The legacy chat job lookup uses a bounded process-memory dictionary. Drain and collect those jobs before replacing its process. |

## Publish one versioned HTTP contract

Use **OpenAPI 3.1.1 with JSON Schema 2020-12** for the control API and each capability's typed input, result and limits. This fits the existing FastAPI server and Node client, permits contract tests in both languages, and describes transcription, training and binary artifacts as naturally as chat. Pin the specification dialect and publish immutable schema revisions. Use HTTP resource and conditional-request semantics and RFC 9457 problem details. The routes, scheduling policies, retries and retention guarantees below are application decisions. [OpenAPI 3.1.1](https://spec.openapis.org/oas/v3.1.1.html) · [JSON Schema 2020-12](https://json-schema.org/draft/2020-12) · [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html) · [Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457.html)

Keep `/gateway/v1` separate from the existing provider dialect at `/v1`. Four components inside the existing single Gateway process implement the contract.

1. A **registry** resolves a capability, schema version, public model/workflow ID and placement to a validated adapter and resource policy.
2. An **operation ledger** owns acceptance, immutable inputs, attempts, results, recovery and acknowledgement.
3. The **scheduler and lifecycle manager** alone authorize physical dispatch, warm reuse, teardown and release across all entry points.
4. **Adapters** translate typed data to one upstream protocol. They declare how to start, observe, cancel and prove completion, including when an upstream job outlives its HTTP request.

### Resources

All paths in this table start with `/gateway/v1`. Object access is scoped to the authenticated integration principal. A dedicated operator scope controls global inspection and interventions.

| Method and path | Behavior |
| --- | --- |
| `GET /capabilities` | Side-effect-free discovery with ETag, stable `gateway_id`, contract major, catalog revision, supported features and per-capability descriptors. Supply the versioned schemas or allowlisted same-origin links to them. Discovery works while a model is cold or the GPU is occupied. |
| `PUT /operations/{id}` | Client chooses a UUID once. Validate scope, limits, placement, schema and input references. Commit the receipt and queued work in one transaction, including when a reservation holds the GPU. Record a dispatch attempt only when the scheduler selects the work. Return **201** with `Location` after durable creation, **200** on identical replay, **409 id_conflict** for changed input at that ID. Even a quick operation has the same receipt. |
| `GET /operations/{id}` | Return **200** with state, revision, resolved capability/model revision, reason, times and result or recovery references as applicable. Include `Retry-After` in seconds while pending. Optionally advertise bounded long polling with `after_revision` and `wait_ms`. Return on a higher revision or at the advertised wait limit. |
| `GET /operations/{id}/result`, `PUT /operations/{id}/ack` | Serve the exact result manifest bytes. Status publishes their SHA-256 as `result_digest` in the form `sha256:<lowercase hex>`. ACK accepts a JSON object with that field, records receipt idempotently and enables the published cleanup policy. A different digest gets **409 result_digest_mismatch**. |
| `PUT /operations/{id}/cancellation` | Idempotently record cancellation intent. Return **202** while stopping. Status shows the terminal outcome once reconciled. A race with success can return success and its result. |
| `PUT /artifacts/{id}`, `GET /artifacts/{id}` | Upload immutable bounded bytes with declared media type, size and SHA-256. Verify streamed bytes before publishing the ID. Identical replays return the same receipt. Serve owner-bound content by ID. A result manifest supplies ordered artifact IDs, types, sizes and hashes. |
| `PUT /sessions/{id}`, `GET /sessions/{id}` | Request and observe an owned session. A model reservation pins one managed service and exact model revision for a bounded duration. The receipt distinguishes a queued request, model preparation, an active grant and release. Exclusive multi-service batches retain their own scope and guarantees. |
| `PUT /sessions/{id}/renewals/{renewal_id}`, `PUT /sessions/{id}/release` | Idempotent owner mutations checked against the current grant and generation. Return **202** for pending cleanup and expose completion on the session. Bind child operations to that grant. |

Each capability descriptor publishes a stable ID such as `llm.chat`, supported schema versions, exact model/workflow/adapter revisions, features, permitted placement and work classes, data and result media, and input/output limits. Include resource class, cold-start allowance, execution and queue deadlines, cancellation/recovery guarantees, retention and whether private ephemeral inputs are supported. An adapter can advertise fewer features for a particular model. Additive optional fields are compatible. Changed field meaning, embedding space, schema or workflow bytes gets a new revision. Include stable `gateway_id` across restarts and a distinct execution epoch on ownership records. Honor an explicit `model_revision` or `workflow_revision` as an acceptance precondition. Resolve and freeze any unpinned revision in the receipt. Keep old contracts and revisions addressable for accepted work.

For example, Hardware Watch can put the following body at `/gateway/v1/operations/62343672-95b3-44b7-aa13-4048296cc56d`. The short schema illustrates the wire contract. The Site supplies its full extraction schema in production.

```json
{
  "capability": "llm.chat",
  "schema_version": 1,
  "model": "qwen3.8:27b-vllm",
  "placement": "local_only",
  "work_class": "opportunistic",
  "affinity_group": "hardware-watch",
  "input": {
    "messages": [{"role": "user", "content": "Classify this fixture: Example Devices announced a new 32 GB accelerator."}],
    "response_format": {
      "type": "json_schema",
      "json_schema": {
        "name": "hardware_report",
        "schema": {"type": "object", "properties": {"relevant": {"type": "boolean"}}, "required": ["relevant"], "additionalProperties": false}
      }
    }
  }
}
```

A queued response can be this small. A caller can present the cause and schedule its next poll without inspecting a container.

```json
{
  "id": "62343672-95b3-44b7-aa13-4048296cc56d",
  "state": "queued",
  "revision": 3,
  "reason_code": "foreground_waiting",
  "resource_assessment": {
    "decision": "busy",
    "policy": "opportunistic",
    "quality": "normal",
    "source": "scheduler",
    "evidence_age_ms": 240
  },
  "retry_after_seconds": 20
}
```

### Acceptance, replay and recovery

- Key operations by stable principal and ID across credential rotation. Compute the request fingerprint from the exact uncompressed UTF-8 JSON entity bytes, including input IDs, selected placement and schema version. A client persists and replays those bytes. Return the original resolved model/workflow on replay even after a catalog update. Check existing IDs before applying new-admission gates. Keep a compact, owner-scoped tombstone after content expiry so a delayed retry cannot create another run. Return **410** for retired content/IDs. A caller with an unknown or different owner receives **404**.
- Persist `queued → running → succeeded | failed | cancelled` with monotonic revisions and per-attempt identity. Queued cancellation can go directly to `cancelled`. Record dispatch intent before upstream I/O. Correlate any provider job ID as soon as available. After a crash, recover a provably unstarted item or attach to its own upstream job. If execution may have occurred and the adapter cannot establish the outcome, move to `needs_review` and retain the evidence. A new attempt requires an explicit, recorded recovery decision. This boundary also applies to billable remote calls. If a capability has a queue deadline, report expiry before dispatch distinctly from execution failure. Allow indefinite durable deferral for opportunistic work within intake quotas.
- Keep capacity release separate from operation success. A finished result is collectable while cleanup is in progress. Quarantine the affected resource if cleanup is uncertain. Verify release before granting it to the next owner. Persist outputs and digest before terminal success. ACK and garbage collection survive restart. Publish unacknowledged retention and capacity limits, reserve space before dispatch, and surface expiry or storage pressure. Bind input lifetime to all accepted references. For privacy-sensitive ephemeral inputs, advertise the actual retention/deletion and crash guarantees, and reject incompatible durability requirements.
- Use `application/problem+json` for HTTP failures with stable `type`, `title`, `status`, `code`, `retryable` and a safe correlation ID. Use **401/403** for credentials/scope, **413/415/422** for size/media/schema or unsupported semantics, **409** for identity/ownership conflicts, **412** for a stale conditional mutation, **429** for intake quota, and **503** for an unavailable intake dependency or drain. Supply `Retry-After` on retryable capacity or availability responses. A healthy ledger can accept queued work during GPU contention. A status response about a queued operation remains **200**. Document acceptance separately from an ambiguous network or proxy failure.

## Make admission a Gateway decision

Use the existing single physical GPU scheduler for legacy handlers, v1 operations, sessions, training and operator lifecycle commands. Atomically claim a queued operation, fence its resources and revalidate its policy immediately before the first GPU-capable action. Include model loading, uploads that trigger decoding on GPU, continuing upstream jobs, active streams and teardown in the protected lifetime. CPU/storage and remote capabilities use independent capacities, deadlines and quotas. They can continue during a GPU hold.

| Evidence or policy | Dispatch decision |
| --- | --- |
| Active work, queued foreground demand, training without an authorized pause, a live Codex activity, exclusive session or a transition owned by someone else | Return `busy` with a stable reason such as `foreground_waiting`, `exclusive_session` or `training_active`. Wake on release. Tool-use gaps still belong to the active turn. Treat positive evidence of work as a blocker even if a utilization sample reads zero. |
| Known display clients and bounded residual VRAM, with either stopped embedding runtimes or verified idle residents under the compatibility policy | Admit eligible work. Reclaim any conflicting residents through the existing lifecycle hooks, verify stable capacity, then load the selected model. Schedule embedding inference through the same arbiter in both modes. |
| Attribution collector fails with `clients/invalid_clients` or the history sampler stalls | For an approved opportunistic policy, take bounded, independent **live** samples on the host's monotonic clock and verify scheduler, reservations, sessions, managed runtimes, resident load and external activities together. The current Site fallback uses five reads a second apart and a 10% cutoff. Qualify those as a starting profile on this host. Identify observations by boot/sequence and measured age. A cached response repeated five times counts once. On a host where compute entry points are controlled or independently accounted for, this alternate proof can report `eligible` with degraded telemetry. Record which proof passed. |
| Unknown compute owner, stale activity with no independent proof, unhealthy scheduler/ledger, unverified reclaim, or insufficient alternative evidence | Hold affected work as `unavailable`. Identify the failing component, evidence age, next probe and recovery action. Run one bounded background re-probe with backoff, wake on fresh evidence, and alert on sustained waits with eligible backlog. Scope the hold to affected resources and policies. |
| Exclusive overnight batch or a TARIC-owned session | Enforce every advertised proof for this profile, owner token, generation, hard deadline and reclaim. A fallback approved for opportunistic articles cannot satisfy a stronger exclusive proof. |

Separate `decision` (`eligible`, `busy`, `unavailable`) from telemetry quality (`normal`, `degraded`). Supply a reason, evidence source, age at decision and next probe. Use Gateway monotonic elapsed time within a boot and persisted epochs/deadlines for recovery across boots. Client wall time is for display. The existing aggregate `/health`, strict `/ready`, container running state and historical GPU graph answer different operational questions. Publish liveness, durable intake readiness and per-capability admission separately. Reading status must never start a container.

Use server-configured classes `interactive`, `background` and `opportunistic`. Enforce per-principal outstanding limits and an aging/fairness bound among eligible jobs. Opportunistic work only acquires genuinely spare capacity. Limit how much backlog one caller can submit ahead and wake waiting interactive work at the next safe boundary. Keep an exact service/model/adapter/workflow affinity warm across compatible items. A group is a scheduling hint within the caller's policy. For Hardware Watch start with up to five articles or five minutes, check competitors between articles, then allow the existing 20-second yield. Count cold starts and reclaim once per group when conditions permit. An exclusive batch may retain the GPU across cohorts within its own negotiated deadline.

### Reserve a service and model

1. Accept a supported reservation into the ledger while a job is running. Let the current lease, including its stream or asynchronous job and cleanup, finish. At the next safe boundary, give the pending reservation priority over ordinary GPU dispatch. Honor an existing owner's grant through release. Continue accepting ordinary operations while they wait.
2. Under the same scheduler, reclaim the previous runtime, load the requested service and exact model or adapter revision, and verify model readiness. Only then mark the grant active and start its requested duration. Return preparation failure to the owner and verify cleanup before reopening dispatch. Advertise reservations only for adapters that can verify the selected model.
3. Hold the model between calls. Admit only operations carrying the owner's grant for that target and generation, including when another caller requests the same model. Apply independent capacity rules to CPU and remote operations. The owner may extend the deadline within the advertised maximum or release early. Releasing a queued request withdraws it before loading.
4. On release or expiry, close admission to new children. Finish or cancel active work under the advertised policy, stop or unload the target and verify host VRAM reclaim. Wake queued work after verified release. A cleanup failure keeps the GPU fenced and exposes the failure for recovery.

Long-lived sessions get a scoped owner credential, fence generation and hard deadline. Publish any renewable idle deadline for the session type. Only an authorized renewal extends a timed model reservation. Persist the generation with every mutation and obtain a new fence on ownership transfer. A renewal/release carries the grant and its `If-Match` generation. Replaying the same mutation under its original owner returns its recorded receipt. Define authenticated same-owner recovery of a lost creation receipt without issuing a second grant. Keep the host fenced during restart, verify upstream and physical state, and then grant a new generation. While v1 holds a resource, guard **all** legacy global release/reset/start paths, including service-specific aliases. Break-glass interventions require a separate operator credential, current target and recorded reason.

The deployed `POST /gpu/reservation` reserves a container and returns 409 if a GPU job is active. Its `wait` setting concerns container startup. A client can look up the job route catalog and submit `gpu/reservation` when the deployment advertises it. Legacy queue deadlines and the stronger ownership guarantees of durable batch and Qwen inference sessions continue to apply to their existing routes. [Timed reservation request and owner controls](gateway/job-queue.md#reserve-a-service-or-model)

## Preserve domain-specific interfaces

- Keep OpenAI-compatible `/v1/responses` and the supported model-specific `/v1/chat/completions` routes for SDKs and Codex. Preserve streaming frames, tool-call IDs and ordering, finish/error events and disconnect handling. Local streams take a fenced lease for the upstream lifetime. Venice routes use their explicit remote identity and quota. Advertise the exact protocol per model. Native streaming can end with an indeterminate result after disconnect. Publish replay/resume only where the adapter implements it.
- Serve binary audio, images, video, GLB, transcripts and large manifests through bounded streaming or fixed multipart adapters. Validate content, expanded size, time, ownership and hash. Registered Comfy workflows bind exact template hash, seed, inputs and output slots. Preserve voice consent and ephemeral cleanup. Maintain legacy archives and original job-to-output associations through their retention period.
- Treat training, model install/delete, container start/stop/reset and diagnostic log access as distinct privileged capabilities. Keep durable `/batch` runs, activities, clock probes, sealed cohorts, digest ACK and exclusive sessions available through their established contract until v1 proves equivalent. Model an opaque external Codex turn as activity for its entire process lifetime even when no inference request is on the wire.
- Authenticate each server integration with a scoped, rotatable credential over a protected transport. Restrict outgoing destinations to configured adapters. Owner-check every read, artifact, cancellation, session and acknowledgement. Log opaque operation/attempt IDs, capability, model revision, queue/cold-start/execution/reclaim duration, decision/reason, oldest age and evidence quality. Keep prompts, documents, voice references, raw upstream errors and credentials out of operational metrics and logs.

### Adding a service

1. Register its stable capability, schema/model revisions, placement, role, allowed work classes, limits and required scopes. A new GPU runtime begins as heavy and on demand under the existing service contract.
2. Implement validate, prepare, execute/stream, observe, cancel and reclaim as applicable. Declare each guarantee an adapter can prove, including unsupported cancellation, provider job reconciliation or replay. Record the upstream identity or reproducible output manifest.
3. Publish success, rejection, cold-start, cancellation, duplicate, disconnect and crash/reclaim fixtures. Test the pinned service image from a cold start, across an adjacent same-affinity job and a cross-service handoff. Exercise resident eviction/restoration when that deployment policy is enabled. Set capacity, retention, SLOs and operator recovery from the results.
4. Expose discovery behind a per-capability flag, run an isolated canary, then allow client selection. A service such as a new ASR engine should need a descriptor, adapter and fixtures. The consumer can reuse the existing transcription transport and authorization.

## Introduce v1 on a single production GPU

1. **Baseline and rehearse.** Capture current route contracts, image/schema revisions, queue ages, warm/cold times, foreground latency and unresolved sessions. Back up the ledger using a consistent SQLite backup plus referenced private artifacts, and test restore in isolation. Rehearse restarts, lost receipts, unsupported capabilities and fenced recovery using fixture adapters. The host recovery and GPU service runbooks remain the references for hardware changes.
2. **Add a compatibility release.** Start with side-effect-free discovery and an empty v1 capability list. Advertise each executable adapter only after its contract tests and canary pass. Rehearse additive ledger changes and compare admission decisions for cold embeddings, idle residents, a competing turn and missing telemetry using observations only. The current journal lock covers its data directory. Before enabling v1 dispatch, establish host-wide single ownership ahead of startup cleanup, warming or scheduling. A parallel process for testing needs an isolated ledger, devices and lifecycle hooks.
3. **Switch binaries at a drain boundary.** Close admission for new legacy submissions at the Site or ingress **before** the old Gateway can return a memory-only 202. Let already accepted work dispatch and drain. Keep status, callbacks, output reads, ACK and owned-session cleanup accessible. Confirm the Site collected each memory-backed result, live streams ended, and training and sessions finished or reached a verified recovery point. Keep Site durable intake open, then fence dispatch and replace the single Gateway process. Reconcile, verify the same Gateway ID, old status/ACK and single scheduler, then reopen. Synchronous callers may see a brief retry-later interval. Long non-resumable work postpones the switch.
4. **Enable capability canaries.** Start with a CPU operation, then a small Hardware Watch group. Require one result per ID, verified cleanup, actual yield to interactive work and recovery after stale or missing history. Test an opt-in on-demand embedding policy with both models stopped at idle, automatic cold start on a Gateway request, and stop after the last compatible job. Verify the current Site's interactive queries and backfill make progress under that policy before changing any deployment default. Expand through text, media and retained artifacts. Move exclusive sessions, long training and streaming after their own fault and parity tests. Keep legacy status and receipts addressable throughout.
5. **Roll back by stopping new v1 admissions per capability.** Keep the compatible reader, scheduler, status and ACK paths running for accepted v1 work. Drain them or quarantine uncertain execution before a binary rollback. Use the previous compatible image and forward-compatible ledger. A restore over a live ledger can lose ownership evidence. Retire old writes only after the client confirms zero old submissions over a representative cycle and every old job, callback and artifact has a working read/retention path.

A release gate should exercise two submissions with a lost first response, restart on either side of dispatch, release from an old generation, external activity in a tool gap, a stopped optional service, a busy GPU alongside a CPU request, and digest verification before ACK. Record duplicate upstream executions, conflicting leases, unreadable results, missed eligible work and p95 foreground queue delay against the baseline. Any ownership violation, duplicate side effect or private output mix-up stops expansion immediately.
