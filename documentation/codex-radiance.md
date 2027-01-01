# Qwen4 in the Codex worker

Choose **Qwen4 · Radiance (local)** when creating a new Codex session.
Existing sessions keep their original provider. Start a new session to
change providers. The worker accounts for tokens at the local GPU rate.

The provider ID is `radiance`. The worker fixes the profile to `radiance`
and the model to `qwen4-35b-a3b-radiance`. The AI Gateway must list that
model at `GET /v1/models`. Install `radiance/codex/` from the ai-services
repository in the worker's Codex home on each intended execution target,
including the `local_radiance` provider table in the account's base config.
Check that the profile reaches that same Gateway at `/v1/responses`.
The local installation uses loopback. A remote worker needs its own
trusted Gateway connection.

The engine accepts a combined 1,048,576 tokens, with up to 32,768 tokens
of generation per call. The profile uses low reasoning effort and a 95%
effective context window. The existing message limit still applies
(`CODEX_MAX_PROMPT_CHARS`, default 20,000 characters). To work with a
large project, ask the worker to inspect files in the authorized workspace.
Those tool results and conversation history share the model window.
The Gateway keeps up to three recent images
with a 1,536 px edge and 6,000,000 combined file bytes. Crop small text.

On the local Radeon AI PRO R9700, a cold two-turn refactor with 12
reference files and about 87,000 tokens took 39 seconds through scoring.
The same task took 107 seconds on Qwen4 with Ollama. Both passed. The
worker also passed a 96-file version at 940,370 tokens. Start with the
relevant files and expand as needed. Ask the agent to run the project's
tests before reporting success. For detailed results see
`documentation/benchmarks/qwen4-r9700-stage-2-2026-12-31.md` in ai-services.

The worker waits for a confirmed reservation of the `radiance` service.
Adjacent jobs can share the loaded model. When a different GPU provider
is next, the idle reservation is released before the handoff. The Gateway
also enforces a 1,800-second idle timeout. Failed reservation or invalid
profile prevents launch. Existing Ollama, vLLM and hosted choices remain
available. No website setup task or database migration is required.
Expect about 14–16 seconds for a cold start. Releasing the GPU discards
the prompt cache. On this host `codex -p radiance` also works from the
terminal, but it lacks the Site worker's reservation across calls.

The local Qwen4 models on this Gateway have a 32,768-token output limit.
If the app-server reports completion with no assistant text and the last
call of that turn used all 32,768 tokens, the worker reports a failed turn
for Radiance and Qwen4 on Ollama. The usage record and any file changes
remain available. Check the workspace and run the tests before retrying.
The check uses the last call, since a thread can spend far more than
32,768 tokens across many calls. Review this check if changing the cap.

## Security contract

| Field | Policy |
| --- | --- |
| Feature and zone | Logged-in Codex session and turn provider selection |
| Interactive principals | Authorized admin, family and user principals under the existing capability bundles |
| Machine principals | No new principal. Existing authenticated Codex chat tools retain their own capability and mode checks. |
| Data classification | Private session data and potentially sensitive source files. Gateway credentials are secret. |
| Capabilities | Require `codex.session.write` for creation and follow-ups. Keep existing session read, turn read, retry, steer and cancel capabilities. |
| Object scope | Existing user-owned sessions, turns and authorized workspaces. Respect workspace permission mode and confirmation rules. |
| Admin override | No additional override. Existing workspace administration stays separate. |
| Browser mutations | Existing session CSRF protection on all Codex writes. No new routes. |
| Public abuse controls | No public or secret-public access. Preserve existing rate limits and queue controls. |
| Request and upload limits | Fixed provider, model and profile. Preserve existing prompt, upload, timeout and queue limits. Apply the Gateway limits above. |
| Output and rendering | Escaped Pug, textContent and existing event filters. No credentials or file paths in provider options. |
| Private files | Existing workspace and attachment storage and authorization. No new uploads or public directory. |
| Outbound services | Worker-configured AI Gateway for GPU reservations and profile-configured Gateway for inference. Browser input cannot select an endpoint. |
| Cache and retention | Private no-store HTTP responses. Existing session and turn retention, archival and deletion rules. No extra prompt archive. |
| Security logging | Existing structured authorization, reservation and runner failure logs. Exclude prompts, credentials and private file contents. |
| Negative tests | Deny missing capability, provider changes, wrong profile identity and failed GPU reservation. Verify overrides cannot change the model and that handoff waits for running work. |
| Legacy dependencies | Existing worker, local pricing, Codex app-server and Gateway reservation protocol. Extend the provider enums in place. |
