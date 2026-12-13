# Backups and recovery on Windows and Linux

Review date 2026-12-12. Updated 2026-12-13 with a manual SMB connection test. The backup, restore and scheduling steps remain proposals.

## First step on Windows

The [Windows helper](../scripts/Test-NasBackup.ps1) handles credentials and opens a temporary SMB connection to the Synology DS223j. The [shared Node.js test](../scripts/test-nas-backup.js) creates a tiny random text file, flushes and closes it, reads it back, compares the bytes and deletes it. It does not connect to MongoDB, copy project data, install a task or verify the proposed SFTP transport. No SSH or NAS administrator login is needed by the script.

1. Sign in to DSM 7 as an administrator. Note the NAS LAN hostname or reserved IPv4 address. In **Control Panel > File Services > SMB**, [enable SMB](https://kb.synology.com/en-global/DSM/help/SMBService/smbservice_smb_settings?version=7). Use SMB2 minimum and SMB3 maximum where compatible with your other clients. Keep SMB on the LAN and do not forward port 445.
2. Under **Control Panel > Shared Folder > Create**, create `LentmiienBackup`. Leave ordinary users and guest without grants. Avoid a group-wide explicit deny on `users`, since [No access overrides Read/Write](https://kb.synology.com/en-af/DSM/help/DSM/AdminCenter/file_share_privilege).
3. Under **Control Panel > User & Group > User > Create**, [create a local user](https://kb.synology.com/en-us/DSM/help/DSM/AdminCenter/file_user_create) named `lentmiien_backup`. Generate a unique password in a password manager. Keep it out of `administrators`. Grant Read/Write only on `LentmiienBackup`, check inherited rights on other shares and deny unnecessary applications. Allow SMB where listed. Resolve any required first-login password change before testing.
4. Open normal Windows PowerShell as the Windows user that will run the test. The project Node.js runtime must be on PATH. Use the actual trusted NAS address in place of the example. Enter the NAS user's password only at the masked prompt.

```powershell
Set-Location C:\Projects\lentmiien-site
.\scripts\Test-NasBackup.ps1 -Nas 192.168.1.50 -SaveCredential
.\scripts\Test-NasBackup.ps1 -Nas 192.168.1.50
```

Both runs should print `PASS`. The second uses the saved credential without prompting. Use the same address each time. The [Windows DPAPI-protected password](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/export-clixml?view=powershell-5.1) and readable username are saved in `%LOCALAPPDATA%\LentmiienBackup\nas-<address>.xml` after success. Keep the original password in your password manager. Never put either file or password in Git, .env, a command line or chat. Repeat enrollment after password rotation, a change of Windows account or migration to a different PC. Remove the corresponding XML file to forget the saved credential.

On failure check the reported step, NAS address, firewall, account and effective permissions. For an [existing SMB login conflict](https://learn.microsoft.com/en-us/troubleshoot/windows-server/networking/cannot-connect-to-network-share), close other connections to this NAS after saving open work or use a separate Windows sign-in. The test does not clear existing mappings. If interrupted, check the share for a leftover `lentmiien-test-<guid>.txt`. Check DSM's connected users during testing or SMB transfer logs if enabled to confirm the account.

## Running the same test on Linux later

Keep the same DSM account and share. Leave the Windows XML behind. Install Node.js and the distribution's `cifs-utils` package. On a trusted host, create a root-owned credentials file outside the checkout with mode `0600` before filling it using a secure editor. For example, on a new system with no existing file, use `sudo install -m 600 -o root -g root /dev/null /etc/lentmiien-nas.credentials` then `sudoedit /etc/lentmiien-nas.credentials`. Enter two lines, `username=lentmiien_backup` and `password=<the NAS password>`. See [mount.cifs credentials](https://man7.org/linux/man-pages/man8/mount.cifs.8.html). This file contains a plaintext secret. Protect it and keep it out of backups of the checkout.

Run from the checkout as the intended backup user. Replace the example address once. Mount with elevated rights and run Node as the regular user.

```sh
nas=192.168.1.50
sudo mkdir -p /mnt/lentmiien-backup
sudo mount -t cifs "//$nas/LentmiienBackup" /mnt/lentmiien-backup \
  -o "credentials=/etc/lentmiien-nas.credentials,uid=$(id -u),gid=$(id -g),file_mode=0600,dir_mode=0700,nosuid,nodev,noexec,vers=3.0"
node scripts/test-nas-backup.js "$nas"
sudo umount /mnt/lentmiien-backup
```

The test checks [mount information](https://man7.org/linux/man-pages/man5/proc_pid_mountinfo.5.html) for the exact SMB source and mount point before writing. Keep the local mount directory root-owned and unwritable by the backup user when unmounted. Stop if mounting fails. Only unmount a share mounted for this test.

**Security contract.** Local operator CLI only, with logged-in OS identity and dedicated NAS principal. Admin-managed scope is one SMB share on the operator-supplied trusted host. No app endpoint, browser, CSRF, session, capability grant or admin override. One small synthetic file per run, exclusive creation, bounded read, exact comparison and cleanup. No personal data or cache. The OS handles SMB timeouts. Errors report a stage without raw exceptions or secrets. Test invalid paths, missing credentials, failed writes, verification failure, cleanup and reuse without a live share. No production scheduling or legacy migration in this step.

## Future backup design

Keep data selection, verification, backup and restore in portable Node.js commands. Use logical store names and relative paths in manifests with per-host mappings. Leave credentials, mounts, scheduling and service control to the host. The Windows examples below describe the current host. On Linux use a systemd timer and service units, private ownership and permissions in place of NTFS ACLs, and a reviewed migration of absolute database paths including audio. Check case-sensitive names, native dependencies and Linux storage roots during a clean Linux restore drill. Do not restore Windows service definitions or credential files onto Linux.

**Recommendation** — Run one nightly task independently of app startup. Capture the app database and its files together, then send one encrypted, versioned restic snapshot to the LAN NAS. Provide one restore command for a prepared replacement host. Keep Dropbox running during the transition until a clean-machine restore has passed.

## What is protected today

* **MongoDB** — The operator reports daily backups uploaded to Dropbox. The password-bearing PowerShell script was deliberately left unread. Its format, database coverage, retention and restorability are unverified. A database dump alone cannot recover files referenced by the records.
* **Images** — [package.json](../package.json) runs `node setup` as the `npm start` prestart hook. [setup.js](../setup.js) attempts Dropbox upload followed by download after preflight and maintenance, conditional on three Dropbox settings and `tokens.json`. The running `LennartWeb` service has a Node child and its WinSW configuration launches the app directly. **Normal service starts bypass this hook.** No other app caller or obvious direct setup invocation in visible scheduled task arguments was found. Manual runs, wrappers and past successes remain unknown. Do not run setup to force a backup. It also converts images, clears temporary data and removes database records.
* [dropbox.js](../dropbox.js) compares names in the Dropbox app root and the top level of `public/img`. It misses same-name edits and nested content such as [Locate Anything uploads](../routes/admin.js). A directory can interrupt the upload loop. Download can resurrect deletions or place unrelated remote files in a web-served directory. Both loops catch and log errors without rethrowing, so the setup summary can report success after a failure. This is insufficient evidence of a recoverable backup.
* No equivalent backup for the other file stores was found in the app. Independent host or provider backups may exist.

## Inventory

Paths are relative to `C:\Projects\lentmiien-site` unless specified. The review used source, deployment documentation and aggregate filesystem metadata. No personal file contents, credential files or environment values were inspected. The measured rows total **about 45.6 GiB** before MongoDB, external stores, configuration, source and retained history. Sizes are a baseline for this checkout, not a NAS capacity estimate.

### Include recursively in every recovery point

| Store | Observed MiB | What would be lost |
| --- | ---: | --- |
| All application MongoDB collections and indexes | Unmeasured | Accounts, records, job history, file mappings, [document scans and originals](document-vault.md), receipts, vault data and other database-resident bytes. Include any file buckets and auxiliary application databases discovered during deployment. |
| `public/img` | 1,594 | Uploaded and generated images, chat media, saved outputs, 3D inputs and nested uploads |
| `public/imgen` | 42,130 | [Image generation inputs and outputs](../controllers/image_gen.controller.js), including instance subdirectories. Treat cached media as unique until another durable copy is proven. |
| `public/video` | 189 | Generated videos including Sora and image workflow media |
| `public/audio`, `public/mp3` | 1,838 and 359 | [Recordings, uploaded audio and synthesized speech](../services/audioWorkflowService.js) |
| `public/ocr`, `public/ocr_tts`, `private_data/ocr` | 77, 2 and 0.5 | [OCR job images](../controllers/ocrcontroller.js), speech workflow previews and private PDF or alternative job pages |
| `public/html`, `public/yaml` | 2.6 and 4.9 | Admin-created HTML and locally supplied API specs. Only 1 of 32 HTML files and 8 of 13 YAML-directory files were tracked. Preserve the deployed versions and review executable HTML before republishing. |
| `public/pixal3d-models`, `public/trellis2-models` | 390 and 72 | Generated 3D models. Each directory has its own Git ignore rules. |
| `private_data/comfy-output` | 23 | Private ComfyUI results including `v2`. Gateway availability and retention may differ. |
| `private_data/secret-vault`, `private_data/secret-json-vault` | 1.6 and absent | [Notebook attachments](../services/secretVault/attachments.js) and [JSON vault files](secret-json-vault.md). Pair with all corresponding MongoDB records. Preserve historical user-held decryption keys separately. |
| `cache/default_models.json`, `cache/chat3vdb.json`, `cache/embedding.json` | Unmeasured | [Chat3](../controllers/chat3controller.js) saves model choices and vectors here. [Embedding data](../controllers/embeddingcontroller.js) can be refreshed from MongoDB. All three are required at module load. |

### Resolve before enabling the task

Discover effective paths under the service configuration during implementation, without logging secret values. Record each store as included, independently protected with a recovery reference, or confirmed unused. An absent default directory does not establish that a feature is unused. Fail the run if an enrolled root disappears or cannot be read.

| Store | Policy |
| --- | --- |
| [GPT Image](gpt-image-update.md) | Include `GPT_IMAGE_STORAGE_DIR` or its default `private_data/gpt-image` (default absent here). Include legacy media still referenced after path changes. |
| [Local AI](local-ai-media-release.md) | Include `LOCAL_AI_BATCH_DATA_DIR` (default `private_data/local-ai`), `LOCAL_AI_INPUT_DATA_DIR` and `LOCAL_AI_OUTPUT_DATA_DIR` (Windows defaults `C:\ProgramData\LennartWebLocalAI\inputs` and `outputs` under the same parent). ProgramData sizes could not be verified. Check previous roots including `private_data/local-ai-inputs` and `private_data/local-ai-outputs` if migrated. |
| [Gateway batch state](durable-local-ai.md) | If used, coordinate a consistent Gateway ledger and referenced artifact backup including `/data/batch` with the site capture. Preserve IDs, stable client identity, tokens and released history. Require the matching Gateway backup ID. For a site-only move, verify the surviving Gateway matches before resuming. Never overwrite a newer ledger automatically. |
| [Gallery](../controllers/gallerycontroller.js) and external static content | Include originals at `GALLERY_PATH` if locally owned. Check `VUE_PATH` for unique assets. Document how to recover externally managed sources. Treat remote AI services, workspaces and unsynced Git work as separate dependencies. |
| Optional local assets | Keep unique `private_data/embeddinggemma2_test` datasets (empty here), review legacy `private_data/embeddinggemma2` separately, and archive irreplaceable game `assets/audio/**/source-wav` masters and `reference_material` if present. Exclude disposable staging. Check for local additions to tracked assets such as `public/news-media`. |
| Configuration and release | Include the exact deployed source as a clean Git bundle or release archive, revision, lockfile, runtime versions, WinSW definition, worker and task definitions, required binaries list, paths and permissions. Escrow `.env` including generated private URLs, integration credentials, token files, certificates, service identities and MongoDB access provisioning in protected recovery storage. Identify which credentials must be reissued on another host. Keep secrets out of Git, reports, arguments and web roots. |

Keep the NAS address, trusted host fingerprint, recovery access, restic password, recovery script and configuration recovery instructions in a separate offline recovery kit. Test access without the old server. The [Secret Vault](secret-vault.md) and JSON vault also require their users' original keys. A server restore cannot recreate them.

### Recreate or discard

* Reinstall `node_modules` with `npm ci`. Recover tracked code, games and static assets from the pinned release. Omit coverage, disposable `github-repos` clones and build outputs.
* Omit `tmp_data`, `public/temp` including PDF conversions, import staging, `utils/batch_input.jsonl` when disposable, thumbnails, computed health insights and ephemeral Experimental Models sessions (`EXPERIMENTAL_MODELS_STORAGE_ROOT` or `private_data/experimental-models`). Finish outstanding transfers first. In-progress temporary work will be lost.
* Recreate empty runtime directories from [setup.js](../setup.js) without running it. Exclude `private_data/operations/maintenance.json`, transient counters and refresh state. Keep logs and pending incident evidence separately if needed for audit. Avoid replaying stale operational state.
* Review new directories, ignored paths, file writers and path overrides after feature changes. Alert on unclassified stores. Do not recursively ingest arbitrary checkout files or follow junctions into unrelated data.

## Proposed nightly job

Use Windows Task Scheduler under a dedicated account, PowerShell, MongoDB Database Tools and [restic over SFTP](https://restic.readthedocs.io/en/stable/030_preparing_a_new_repo.html#sftp). Confirm NAS support for key authentication and restricted repository access first. Use a pinned host key and a dedicated repository. Keep NAS administration and protected snapshot deletion rights away from the app host.

1. **Preflight** — Run `node scripts/backup.js` nightly at 03:00 local time, catch up missed runs and prevent overlap. Verify source access, NAS identity, free space, staging permissions and tool versions before interrupting service. Budget local space for a full private staging copy plus dump and working room. Pre-copy large trees to a dedicated staging area while online.
2. **Freeze writes** — Drain jobs, pause external producers, stop the site and separate writers including any Codex worker, and coordinate Gateway capture if enabled. Confirm writes have stopped. A maintenance banner alone is insufficient. Record previous service states. Set a time limit and abort on failure. This design assumes an agreed nightly interruption. Measure it during rehearsal.
3. **Capture locally** — Take a fresh [mongodump](https://www.mongodb.com/docs/database-tools/mongodump/) of the complete app scope into private staging using protected credentials. Confirm MongoDB topology and account scope first. Finalize the staged files against the frozen sources, including edits and deletions. Verify content hashes and file counts. Restrict removal to the task's own staging tree. Record UTC capture time, run ID, source mappings, release, versions, database inventory, hashes and dependency backup IDs in a private manifest. Never copy live MongoDB data files or pair an older daily dump with newer attachments.
4. **Resume promptly** — In a guaranteed cleanup step restore previously running services and producers even on capture failure. Verify readiness at `/apphealth` and alert on restart failure. Upload from sealed staging after resuming service. For a final migration capture, explicitly keep the old writers stopped.
5. **Publish and verify** — Send the staged set as one [restic backup](https://restic.readthedocs.io/en/stable/040_backup.html). Require zero exit status, verify the snapshot inventory and read back the manifest. Record the exact snapshot ID and manifest digest in a protected NAS completion catalog only after success. Ignore incomplete runs even if a snapshot exists. Remove sensitive temporary copies under a bounded cleanup policy.
6. **Monitor** — Log sanitized failures via the shared logger and Task Scheduler. Alert independently if no completed set arrives for 26 hours, the NAS fills, data volume drops unexpectedly or verification fails. Retry transient failures without deleting the last good set. Run weekly repository checks with rotating data reads and quarterly isolated restores. Track actual downtime, backup growth and recovery duration.

Start with 14 daily, 8 weekly and 12 monthly successful recovery points. Apply retention across completed sets, preserve matching external backups and prune only after verification. Size from measured growth and dump churn. Aim for at most 24 hours of data loss under normal operation. Keep NAS-side protected snapshots and an independent encrypted off-site or rotated offline copy. A LAN-only move loses Dropbox's protection against loss of the premises.

## One-command restore

Proposed interface on a prepared replacement machine. **This command does not exist yet.**

```powershell
node scripts/restore.js --snapshot latest-complete --target-root 'C:\Projects\lentmiien-site'
```

Prepare Windows, compatible MongoDB and tools, PowerShell, Node matching the saved Volta pin, WinSW, the recovery kit, service identities and sufficient disk. Keep traffic, outbound integrations and background dispatch isolated. Use the original paths by default because audio records can contain absolute paths. The script should also accept a specific completed snapshot ID and a dry-run switch.

1. Resolve the selected complete set to one immutable ID. Check freshness, dependencies and free space. Refuse live services, nonempty destinations, production database endpoints and unsafe paths. [Restore to isolated staging](https://restic.readthedocs.io/en/stable/050_restore.html), validate the manifest and all hashes, then place files only in approved destinations.
2. Recover the exact source release, install dependencies, restore configuration from escrow and apply host-specific settings. Recreate private NTFS permissions for the new service identity and run the app's storage checks. Keep all private data outside static mounts. Restore the three required cache files and create missing runtime directories.
3. Restore the paired dump to an empty, explicitly selected database using [mongorestore with --stopOnError](https://www.mongodb.com/docs/database-tools/mongorestore/). Verify collections, counts, indexes and representative database-to-file links. Reconcile expired records, sessions and queued work before activation. Follow the Local AI initializer and Gateway reconciliation runbook where applicable.
4. Register services and the backup task disabled. Verify private access restrictions, image and audio retrieval, OCR, vault attachments and a 3D model where present. Use isolated checks for drills. Leave the target stopped on failure and report the failed step. Never automatically invoke `npm start`, reload Dropbox data or enable duplicate workers.
5. For a real move, use the final frozen snapshot ID. After verification and confirmation the old host is fenced, allow an explicit `--activate` option on the same command to start the service directly, check readiness, enable workers and scheduling, and report cutover status. Switch traffic once healthy. Retain the old host offline. Before any new writes, rollback can return traffic to it. After new writes, reconcile data before switching back.

## Rollout and acceptance

1. Confirm effective roots, NAS capabilities, secret recovery, database scope, Gateway participation, acceptable downtime and disk budgets. If the freeze is too long, design and test coordinated storage snapshots before rollout.
2. Run alongside existing backups for at least a week without overlapping database jobs. Test a missing root, interrupted NAS transfer, corrupted restore and failed restart. Each must alert and leave the previous complete set recoverable.
3. Restore both a recent and an older set on an isolated clean host using only the kit and backup. Verify changed, deleted and nested files, database links, private permissions and startup. Record measured recovery time and a successful next backup.
4. Only then retire the old MongoDB upload task and remove both startup Dropbox directions in a separate change. Review Dropbox-only historical files privately before retention expires. Preserve the independent copy and schedule quarterly recovery drills.
