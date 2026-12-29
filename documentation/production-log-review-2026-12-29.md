# December 29 production follow-up

Workflow `a182a49e-c6fa-45a1-81e0-9d75b160a3c8`, checkout `fb636b11`. Counts and Windows events came from the supplied report. The Linux workspace has no identified production service or database connection. No private production records or credentials were inspected here.

## Operator security boundary

The Windows checks and registration repair are private, logged-in operations for the local Windows administrator on the admin-managed service named Cloudflared. Local service query and Event Log read rights permit inspection. Service change rights are needed to apply a registration edit. No web access, new application capability, machine credential, remote host, upload, browser mutation, cache, scheduled task or Cloudflare exception is involved. Use a trusted console and reviewed script copy. Treat the registration and events as secret. Never paste them into chat or a ticket.

The repair reads one local service with a timeout, accepts only the original direct executable and standard legacy token arguments, and uses one PathName change with readback. No executable invocation, file access, token input, service state change or recovery policy change. Output is limited to fixed results. No copies of the old command, including for rollback. Test preview, both modes, non-standard registrations, running services, access errors and failed readback with synthetic providers. Windows audit and event copies remain under restricted host retention. Roll back using a verified connector and the new token only.

## F1 · Contain the Windows loop and revoke the credential

**At 17:44 and 17:55 JST on December 29**, external no-cache GETs to `https://home.lentmiien.com/apphealth` returned HTTP 530 with Cloudflare error 1033. `https://my.lentmiien.com/apphealth` returned HTTP 200 and JSON with `status=ok` and `database=ready` both times. [Error 1033](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1033/) means Cloudflare could not find a healthy connector for that route. Check its DNS target even if a tunnel shows Healthy. These samples cannot identify either connector, prove continuous downtime or show that someone used the token.

Cloudflare's [Windows implementation](https://github.com/cloudflare/cloudflared/blob/2026.7.3/cmd/cloudflared/windows_service.go) writes startup arguments to the Application channel and configures a 20-second recovery delay. This explains how the reported pattern can repeat. It does **not** identify the original exit cause. The [2026.7.3 installer change, VULN-143514](https://github.com/cloudflare/cloudflared/blob/master/RELEASE_NOTES) moved new Windows token installations to a file. Replacing the executable alone can leave a legacy `--token` in the existing service registration. A change to Express logging cannot fix that.

### 1. Prepare before disconnecting anything

* Secure independent console access and Cloudflare administrator access. Restrict readers of retained events, forwarding destinations, exports and backups. Preserve evidence securely. Avoid event dumps, service command listings, container environment dumps, shell history and screenshots containing secrets.
* In Cloudflare **Networking → Tunnels**, map each intended hostname to its DNS target, tunnel, origin and expected replicas. Check native and Docker connectors separately. Identify every tunnel whose token was exposed, even if its Windows connector will be retired. A working `my` route is insufficient evidence to retire the `home` connector.
* From elevated Windows PowerShell, capture only service state, the installed version, numeric exit statuses and the verifier's safe counts. Privately inspect the first failure around a start for an authentication, binary, configuration, network or permissions problem. Do not infer a bad token solely from Event 7031.

```powershell
Get-CimInstance Win32_Service -Filter "Name='Cloudflared'" |
  Select-Object State,StartMode,ExitCode,ServiceSpecificExitCode
docker ps --format '{{.Image}} {{.Status}}'
powershell.exe -NoProfile -File .\scripts\Test-CloudflaredEvents.ps1
```

Choose **Retire** only if the Windows connector is obsolete and the intended replacement covers every required route. Choose **TokenFile** if this native connector must serve traffic. Prepare a current trusted cloudflared release with the installer fix, verify the executable and its parent directories are admin-controlled, and resolve the exit cause. The helper targets the default LocalSystem installation, a direct `cloudflared.exe` or `cloudflared-windows-amd64.exe` and only `tunnel run --token …`. Review custom registrations manually. Preview before interruption.

```powershell
$mode = Read-Host 'Enter Retire or TokenFile for the confirmed native role'
powershell.exe -NoProfile -File .\scripts\Repair-CloudflaredService.ps1 -Mode $mode
if ($LASTEXITCODE -ne 0) { throw 'Review the registration privately before proceeding.' }
```

### 2. Stop the loop, then rotate and disconnect

Prepare a short outage and a protected destination for each new credential in advance. For **TokenFile**, use a new private NTFS directory `C:\ProgramData\CloudflaredPrivate`. Verify it is a real directory with trusted ownership, no reparse points and no inherited or explicit permissions for other users. Grant only SYSTEM and administrators access. Use a trusted secret provisioner to create `tunnel.token` there after rotation. Verify file permissions separately. Do not store the token in the checkout, an installer command, service start parameters or a Compose command. For Docker, prepare a read-only secret mount accessible by that connector's account and use `tunnel run --token-file /run/secrets/cloudflared_token`. Remove any old literal arguments and stale `TUNNEL_TOKEN` overrides. Preserve the intended origin networking.

Only after the checks above, record a deployment maintenance window sized for the work. On the Windows host, disable automatic relaunch before stopping the service. Run the reviewed preview mode with `-Apply`. The helper only changes [the service command](https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/change-method-in-class-win32-service). Retire leaves the executable alone with no arguments. TokenFile sets the quoted executable and `tunnel run --token-file "C:\ProgramData\CloudflaredPrivate\tunnel.token"`. Both leave it stopped and disabled.

```powershell
node scripts/maintenance.js start 30 network
if ($LASTEXITCODE -ne 0) { throw 'Check the maintenance window.' }
Set-Service -Name Cloudflared -StartupType Disabled -ErrorAction Stop
Stop-Service -Name Cloudflared -ErrorAction Stop
powershell.exe -NoProfile -File .\scripts\Repair-CloudflaredService.ps1 -Mode $mode -Apply
if ($LASTEXITCODE -ne 0) { throw 'Check the disabled service locally. Keep it stopped.' }
```

**Revoke the old credential even if the service was retired or the local edit failed.** On each affected tunnel, follow [Cloudflare's compromised-token procedure](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/configure-tunnels/remote-tunnel-permissions/#rotate-a-compromised-token). Select **Overview → Tunnel token → Rotate token**, enable **Also disconnect existing replicas**, then confirm. Rotation alone leaves previously established connections open. Expect interrupted traffic until authorized connectors return. Provision only the new token as plain token text in each restricted file. [Token-file syntax](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/configure-tunnels/run-parameters/#token-file) requires a remotely managed tunnel and cloudflared 2025.4.0 or newer. Use a current supported release.

### 3. Prove recovery

Recreate the intended Docker replicas using their new secret mounts. For **TokenFile only**, after confirming the binary, token file, ACLs and service registration, run `Set-Service Cloudflared -StartupType Automatic` and `Start-Service Cloudflared`. Keep retired services disabled. If the loop resumes, disable and stop again, keep the protected configuration, and investigate the first sanitized failure. Use an independently verified replica with the new credential for recovery. Never restore the leaked command.

* Confirm only the intended replicas connect. Check local readiness, then every intended public hostname from an external network. Require uncached HTTP 200 JSON with `status=ok` and `database=ready`. Resolve stale DNS targets separately. Recheck after a managed restart.
* After five clean minutes, rerun `powershell.exe -NoProfile -File .\scripts\Test-CloudflaredEvents.ps1`, adding `-Retired` only for deliberate retirement. Exit 0 requires the expected service state, zero detected literal flags and zero matching System 7031/7034 events. Exit 1 reports failed checks. Exit 2 means incomplete evidence, including short history or over 4,096 events per query. Review `automatic`, `disabled` and `applicationErrors` separately. Inspect fresh forwarded logs for credentials under restricted access. The script cannot verify the token file, ACLs, Docker configuration, rotation or public connectivity.
* End maintenance with `node scripts/maintenance.js end`, verify `node scripts/maintenance.js status` and repeat health checks with monitoring enabled. Check which origin the [connectivity monitor](connectivity-monitor.md) covers.

## Remaining checks and changes

### F2 · Host and database

The readiness handler in `middleware/databaseReadiness.js` returns 503 until ready. The lifecycle service persists the incident, retries the connection, schedules alerts, emits readiness and finalizes recovery. The reported sequence fits those paths. The reboot cause and outage length remain unresolved. No change to retry, notification or maintenance behavior.

Correlate power, UPS, update, boot and time-service history against an independent clock. For a controlled restart, use `node scripts/maintenance.js start 30 host` with an appropriate duration, check `status` and run `end` after verification. Check the Docker daemon, MongoDB, intended tunnel replicas, web app and standalone worker before login, and repeat local and external health checks after maintenance. [Boot dependencies and recovery tests](production-log-review-2026-09-10.md#unattended-availability)

### F3 · JMA warning availability

Independent GETs using the repository Atom parser observed the following on December 29 JST. Both [JMA feeds](https://xml.kishou.go.jp/xmlpull.html) returned HTTP 200 at each sample.

| Retrieval | HTTP Age, current / long | Both feeds updated | Both newest entries |
| --- | --- | --- | --- |
| 17:44:39 | 34 s / 37 s | 17:30:06 | 17:29:44 |
| 17:55:14 | 9 s / 23 s | 17:51:49 | 17:51:34 |

These healthy samples cannot establish whether bulletins were missing during the earlier failures. Keep the 45/105-minute publication checks, 45-minute health expiry, six-hour local evidence limit and fail-safe display. Run `node --env-file=.env scripts/check-disaster-local.js --warnings` on the deployment during degradation and again after recovery. Compare the paired observations with direct independent retrievals.

After each completed refresh, the ingester now reads the same two projected summary records as that check. It records `warningUnavailableSince` in the existing ingestion state and logs one availability transition per change. A failed diagnostic read leaves the marker alone. Recovery `durationMs` spans the first observed unavailable sample through the first observed available sample, including gaps across process restarts. A backwards clock can yield null. This is sampled duration, not exact viewer downtime. Do not sum overlapping per-feed errors. Per-feed repeat suppression remains process-local.

### F4 · Qwen privacy

The LoRA and QLoRA admin controllers, upload rejection handlers, LoRA user controller and shared Gateway logged private request or provider data. Application and API debug logging now retain operation labels, outcomes and bounded diagnostics. Request identity, addresses, raw URLs, payloads, file names, provider details and stacks are omitted. Existing API responses and training ownership are unchanged. Restrict historical logs, exports and API debug records under existing retention procedures. This change does not scrub earlier copies.

### F5 · TARIC

The cancellation path keeps the recovery hold, verified cleanup clears it, and cancellation does not authorize replay. The evidence service rejects ambiguous and missing matches before inference. The protocol rejects out-of-catalog proposals. A separate registry check annotates unapproved codes. No change to any acceptance, ownership or cleanup rule. Fixed a stale MongoDB test to require the [documented application notice](taric-runbook.md#application-log-outcomes) while also checking the result warning.

In authorized `/admin/taric/history`, group requests by adapter, catalog version and normal/test mode. Compare rejected generations to completed generation transports in the same group. Review cancelled jobs separately. Check the rejected proposal for `4202321890` against the selected catalog and registry. Use the verified item code for ambiguous JANs. No history or labels were changed.

### F6 · Stored model cards

The startup audit checks existing records. It does not rewrite them. Run the [targeted repair](gpt-image-update.md#correcting-the-gpt-image-25-catalog-entries) only after confirming the intended deployment database.

```sh
node --env-file=.env scripts/repair-gpt-image-input-modalities.js
node --env-file=.env scripts/check-gpt-image-model-cards.js
```

Require exit 0 and `ok: true`, review any duplicates or incompatible cards manually, and verify a private image-input edit with each model. The one-time correction adds image input to eligible Sunburst and Flare cards. No startup mutation or changes to model selection or pricing.

### F7 and F8 · External sources

* Recomputed the HPCwire seed ID `4c0776fd224f675d58a4b689`. The existing fetcher received HTTP 403 at `https://www.hpcwire.com/feed/`. Compare the saved URL in [Hardware Watch](hardware-watch.md) before replacing or disabling it. Use a publisher-supported source. Verify a successful poll, reset failure count and recovery notice if restored. No change to stored settings, backoff or network controls.
* A newly listed control, `FIGURE-213432`, returned its matching item. At one request per minute from 17:45 to 17:54 JST, all ten reported FIGURE base codes returned nonretryable HTTP 400 again, each on the first attempt. The codes were `204765`, `164158`, `167070`, `199158`, `182273`, `187813`, `145437`, `201880`, `195267` and `190931`. This argues against a general request failure. Check original links and variant suffixes before [retrying only eligible empty placeholders](amiami-upload.md). No automatic retries, record changes or evidence connecting those codes to TARIC.

### F9 Work Hub

The local inference client distinguishes reported provider error, truncation, tool calls, invalid content type, empty and oversized responses. Generation failures include the fixed stage (background, report, topics or proposal) and Tokyo day. The scheduler saves `failedDay` with the 30-minute delay and clears it with the successful leased checkpoint. Only a successful retry of that day logs recovery. Existing reports, topic plans and review decisions survive retries. No prompts, names, hub IDs or responses enter logs.

The December 26 00:21 failure may have been processing an older day. Start with December 25 JST. In a trusted read-only mongosh session against the deployment, substitute the ID of an authorized hub and check the cursor and artifact counts. This query does not retrieve transcript or report text.

```js
const hubId = ObjectId('REPLACE_WITH_AUTHORIZED_HUB_ID')
const day = '2026-12-25'
const hub = db.work_hubs.find({ _id: hubId }, { processedThrough: 1, failedDay: 1 }).maxTimeMS(2000).limit(1).next()
const plans = db.work_hub_topic_plans.find({ hubId, day }, { 'topics._id': 1 }).maxTimeMS(2000).limit(1).toArray()
const topics = (plans[0]?.topics || []).map(t => t._id)
printjson({
  processedThrough: hub.processedThrough, failedDay: hub.failedDay,
  reports: db.work_hub_reports.countDocuments({ hubId, day }, { maxTimeMS: 2000 }),
  topics: topics.length,
  suggestions: db.work_hub_suggestions.countDocuments({ hubId, day, reportId: { $in: topics } }, { maxTimeMS: 2000 })
})
```

For December 25, require `processedThrough` at or past `2026-12-25T15:00:00Z` (December 26 midnight JST). Expect one report per enabled workflow at processing time and three topics with three associated suggestions for an active day. Inactive days advance without artifacts. Check earlier backlog if needed. Do not manually move the cursor. [Processing rules](work-hubs.md)

The two optional date fields require no backfill or index change. Reverting the application leaves the fields unused. Game pauses, normal deployments, bounded Codex event storage and recovered queues show no supported need for changes.

## Verification

* Node 26.13.0 matched the Volta pin. The full `npm test` coverage run passed 8,952 tests in 583 suites and all configured thresholds. It skipped 199 tests and 16 suites, including platform and opt-in integrations. Jest reported experimental VM modules and router deprecation warnings.
* Disposable MongoDB 8.2 fixtures exercised the GPT Image targeted repair and audit, Hardware Watch and TARIC integrations. A separate synthetic Work Hub run injected a truncated second proposal, verified the lease and retained work, then resumed and checked the query above. A JMA simulation used fresh service instances and verified the persisted outage and eventual recovery with the read-only diagnostic.
* PowerShell 7.5.4 parsed both scripts and ran synthetic service and event tests on Linux. JavaScript syntax and `git diff --check` passed. No native Windows changes, production queries, service restart, deployment, Cloudflare account operations, image generation or application startup were performed.
