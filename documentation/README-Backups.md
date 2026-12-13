# Backups and recovery on Windows and Linux

See the [short backup handbook](Backup-Handbook.md) for daily checks and recovery commands.

Updated 2026-12-13. [Daily backup, scheduling and recovery instructions](#daily-backup-to-the-ds223j).

## First step on Windows

The [Windows helper](../scripts/Test-NasBackup.ps1) handles credentials and opens a temporary SMB connection to the Synology DS223j. The [shared Node.js test](../scripts/test-nas-backup.js) creates a tiny random text file, flushes and closes it, reads it back, compares the bytes and deletes it. It does not connect to MongoDB, copy project data, install a task or initialize a backup repository. No SSH or NAS administrator login is needed by the script.

1. Sign in to DSM 7 as an administrator. Note the NAS LAN hostname or reserved IPv4 address. In **Control Panel > File Services > SMB**, [enable SMB](https://kb.synology.com/en-global/DSM/help/SMBService/smbservice_smb_settings?version=7). Use SMB2 minimum and SMB3 maximum where compatible with your other clients. Keep SMB on the LAN and do not forward port 445.
2. Under **Control Panel > Shared Folder > Create**, create `LentmiienBackup`. Leave ordinary users and guest without grants. Avoid a group-wide explicit deny on `users`, since [No access overrides Read/Write](https://kb.synology.com/en-af/DSM/help/DSM/AdminCenter/file_share_privilege).
3. Under **Control Panel > User & Group > User > Create**, [create a local user](https://kb.synology.com/en-us/DSM/help/DSM/AdminCenter/file_user_create) named `lentmiien_backup`. Generate a unique password in a password manager. Keep it out of `administrators`. Grant Read/Write only on `LentmiienBackup`, check inherited rights on other shares and deny unnecessary applications. Allow SMB where listed. Resolve any required first-login password change before testing.
4. Open normal Windows PowerShell as the Windows user that will run the test. The project Node.js runtime must be on PATH. Use the actual trusted NAS address in place of the example. Enter the NAS user's password only at the masked prompt.

```powershell
Set-Location C:\Projects\lentmiien-site
.\scripts\Test-NasBackup.ps1 -Nas 192.168.0.45 -SaveCredential
.\scripts\Test-NasBackup.ps1 -Nas 192.168.0.45
```

Both runs should print `PASS`. The second uses the saved credential without prompting. Use the same address each time. The [Windows DPAPI-protected password](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/export-clixml?view=powershell-5.1) and readable username are saved in `%LOCALAPPDATA%\LentmiienBackup\nas-<address>.xml` after success. Keep the original password in your password manager. Never put either file or password in Git, .env, a command line or chat. Repeat enrollment after password rotation, a change of Windows account or migration to a different PC. Remove the corresponding XML file to forget the saved credential.

On failure check the reported step, NAS address, firewall, account and effective permissions. For an [existing SMB login conflict](https://learn.microsoft.com/en-us/troubleshoot/windows-server/networking/cannot-connect-to-network-share), close other connections to this NAS after saving open work or use a separate Windows sign-in. The test does not clear existing mappings. If interrupted, check the share for a leftover `lentmiien-test-<guid>.txt`. Check DSM's connected users during testing or SMB transfer logs if enabled to confirm the account.

## Running the same test on Linux later

Keep the same DSM account and share. Leave the Windows XML behind. Install Node.js and the distribution's `cifs-utils` package. On a trusted host, create a root-owned credentials file outside the checkout with mode `0600` before filling it using a secure editor. For example, on a new system with no existing file, use `sudo install -m 600 -o root -g root /dev/null /etc/lentmiien-nas.credentials` then `sudoedit /etc/lentmiien-nas.credentials`. Enter two lines, `username=lentmiien_backup` and `password=<the NAS password>`. See [mount.cifs credentials](https://man7.org/linux/man-pages/man8/mount.cifs.8.html). This file contains a plaintext secret. Protect it and keep it out of backups of the checkout.

Run from the checkout as the intended backup user. Replace the example address once. Mount with elevated rights and run Node as the regular user.

```sh
nas=192.168.0.45
sudo mkdir -p /mnt/lentmiien-backup
sudo mount -t cifs "//$nas/LentmiienBackup" /mnt/lentmiien-backup \
  -o "credentials=/etc/lentmiien-nas.credentials,uid=$(id -u),gid=$(id -g),file_mode=0600,dir_mode=0700,nosuid,nodev,noexec,vers=3.0"
node scripts/test-nas-backup.js "$nas"
sudo umount /mnt/lentmiien-backup
```

The test checks [mount information](https://man7.org/linux/man-pages/man5/proc_pid_mountinfo.5.html) for the exact SMB source and mount point before writing. Keep the local mount directory root-owned and unwritable by the backup user when unmounted. Stop if mounting fails. Only unmount a share mounted for this test.

**Security contract.** Local operator CLI only, with logged-in OS identity and dedicated NAS principal. Admin-managed scope is one SMB share on the operator-supplied trusted host. No app endpoint, browser, CSRF, session, capability grant or admin override. One small synthetic file per run, exclusive creation, bounded read, exact comparison and cleanup. No personal data or cache. The OS handles SMB timeouts. Errors report a stage without raw exceptions or secrets. Test invalid paths, missing credentials, failed writes, verification failure, cleanup and reuse without a live share. No production scheduling or legacy migration in this step.

## Daily backup to the DS223j

Use [NasBackup.ps1](../scripts/NasBackup.ps1) on Windows. It opens the same SMB connection as the test, then runs [nas-backup.js](../scripts/nas-backup.js). The NAS repository is `\\192.168.0.45\LentmiienBackup\lentmiien-restic-v1`. The scripts use a new private local directory per run. They never consume or clean the legacy dump folder.

**Why encrypted snapshots** — A fresh [mongodump](https://www.mongodb.com/docs/database-tools/mongodump/) writes separate BSON and metadata files. Restic encrypts the dump and files together and deduplicates content across snapshots. Files are staged and read locally on each run. Only new content chunks and repository metadata need uploading. MongoDB revisions and document ordering can affect reuse. A single password covers all snapshots. Avoiding a large encrypted ZIP makes it easier to reuse unchanged content.

**Consistency** — Daily backups run while the service is online. A write during the dump or between the dump and media copy can leave inconsistent records and files. For migration, stop writers, workers and scheduled jobs, coordinate the Gateway if used, leave MongoDB running, and run one final backup before moving. Preserve the old system until recovery checks pass.

### One-time Windows setup

1. Use the Windows account that passed the SMB test against `192.168.0.45`. Run from the project root. Install restic using `winget install --id restic.restic --exact --source winget`, then open a fresh PowerShell. The launcher also finds versioned executables in the default per-user WinGet package folder when the `restic.exe` alias is missing. The scripts were exercised with restic 0.20.0 and MongoDB Database Tools 100.11.0. They look for the tools under `%USERPROFILE%\Downloads\mongodb-database-tools-windows-x86_64-100.11.0\bin` then PATH. Install the project's pinned Node version and dependencies.
2. Generate a unique random restic password in a password manager. Keep an independent recovery copy. You cannot recover the encrypted repository with the SMB password alone.
3. Run `.\scripts\NasBackup.ps1 Configure`. At the masked prompts enter the restic password twice, the full database URI from your password manager and your existing full HTTPS n8n webhook URL. Use the same all-database scope as the old job, e.g. `mongodb://USER:ENCODED_PASSWORD@localhost:27017`. Use URL encoding for reserved characters in credentials. A blank MongoDB URI sets up a recovery-only PC. A blank webhook disables notifications.
4. The Windows helper restricts `%LOCALAPPDATA%\LentmiienBackup` to this user, administrators and SYSTEM. It keeps DPAPI-protected secrets in `backup.xml` beside the saved NAS login. Configure replaces those settings. Keep secrets outside Git and scripts. MongoDB tools receive a temporary private YAML file. Local staging and recovered files are plaintext. Budget free space for the dump plus selected media per run, and remove old recovery folders after use. Interrupted runs can leave private `run-*` folders.
5. By default both Local AI directories are required. The review account could not read them. Use an account authorized under the [Local AI storage policy](local-ai-media-release.md) and repeat enrollment under that account if necessary. If you deliberately accept missing Local AI inputs and outputs, use `.\scripts\NasBackup.ps1 Configure -SkipLocalAI` instead. This persists until reconfigured. GPT Image remains mandatory.

Run these commands separately. Initialize only once on a new repository. If a command fails, address the reported stage before continuing.

```powershell
Set-Location C:\Projects\lentmiien-site
.\scripts\NasBackup.ps1 Init
.\scripts\NasBackup.ps1 Backup
.\scripts\NasBackup.ps1 List
.\scripts\NasBackup.ps1 Check
```

### Schedule after the first manual backup

In **Task Scheduler > Create Task**, select the same Windows user, **Run whether user is logged on or not**, and allow Windows to store the task logon password for network access. Use a daily trigger such as 03:00 local time outside the existing MongoDB job. Choose **Start a program**.

| Field | Value |
| --- | --- |
| Program | `C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe` |
| Arguments | `-NoProfile -NonInteractive -File "C:\Projects\lentmiien-site\scripts\NasBackup.ps1" Backup` |
| Start in | `C:\Projects\lentmiien-site` |

Enable missed starts and **Do not start a new instance**. Run the task manually once under its saved identity. Confirm exit 0, a new snapshot in List and the expected n8n event. Check the task's PATH if Node or restic cannot be found. Avoid simultaneous manual backups.

A completed backup sends the existing HTTPS GET with `status=ok` and `file=<snapshot ID>`. Failure sends `status=fail&file=lentmiien-backup`. Update workflows expecting ZIP filenames. The webhook receives no dump, URI or password. Exit 1 means a failed operation. Exit 2 means backup succeeded but notification failed. Check Task Scheduler and the app log category `backup:nas`. Set a missing-run alert separately in n8n, since a powered-off machine or unreadable settings cannot notify.

### Recover a previous backup

On a replacement PC install prerequisites, clone the project, enroll SMB with `.\scripts\Test-NasBackup.ps1 -Nas 192.168.0.45 -SaveCredential`, then run Configure with the original restic password. Skip Init. List shows completed snapshot times and IDs. Omit `-Snapshot` for the newest or give a unique prefix of at least eight hex characters.

```powershell
.\scripts\NasBackup.ps1 Restore -Snapshot 8300297c
```

Replace the example ID with one from List. The command runs [restic restore with verification](https://restic.readthedocs.io/en/stable/050_restore.html) into a new private `restore-*` directory printed on screen. It contains `site` with project-relative data, `mongo` with the database dump and `manifest.json`. Use only a recovery reported as successful. An interrupted or failed restore may leave partial files.

To recover files **and import MongoDB in one command**, prepare an empty standalone MongoDB instance with compatible versions and use the following form instead.

```powershell
.\scripts\NasBackup.ps1 Restore -Snapshot 8300297c -ImportMongo
```

Enter the target URI at the masked prompt, e.g. `mongodb://127.0.0.1:27018`. Only localhost or 127.0.0.1 and optional `?authSource=admin` are supported, with optional credentials. The account needs permission to list all databases and restore data. The command rejects existing application databases, then runs [mongorestore](https://www.mongodb.com/docs/database-tools/mongorestore/) with stop-on-error and no drop. It excludes admin, config and local. Provision DB users separately. If import fails partway, investigate and use a fresh empty target for retry.

For activation, keep the app stopped, review and copy recovered `site` contents to the matching checkout paths. Place `site/private_data/gpt-image` at the configured GPT Image root and `site/private_data/local-ai-inputs` and `local-ai-outputs` at their configured locations. Restore private permissions, configuration, runtime directories and service definitions separately. Check absolute audio paths, representative records, vault attachments and job state before starting services. Recovery deliberately leaves live files and service activation to the operator.

### History and maintenance

The wrapper only selects snapshots tagged `lentmiien-complete` after a successful upload and manifest readback. Restic can leave incomplete snapshots after a [failed backup](https://restic.readthedocs.io/en/stable/040_backup.html). No automatic pruning is enabled. Monitor NAS space and decide on retention after measuring growth. Keep the entire repository together. For Synology history recovery, clone the **whole folder** from a quiet point between jobs and validate it separately. Do not mix individual restic files from different dates. Keep an independent off-site copy. Run Check periodically for repository structure and rehearse actual restores for file verification.

### Future Linux host

Mount the same share as above. Install restic, the MongoDB tools and project dependencies. Create `~/.lentmiien-backup` with mode 0700 and a private `settings.json` with mode 0600. Use JSON string fields `password`, `mongo`, `webhook` and optional absolute paths `mongoTools`, `gptRoot`, `inputs`, `outputs`. The optional boolean `skipLocalAI` defaults to false. Keep these plaintext settings outside the repository. Run `node scripts/nas-backup.js list`, `backup`, `check` or `restore <ID>` with the share mounted. For database import, pipe a protected target URI into `node scripts/nas-backup.js restore <ID> --import-mongo`. Use a systemd timer with a mount dependency. The script sets the [restic Linux CIFS workaround](https://restic.readthedocs.io/en/stable/030_preparing_a_new_repo.html) and checks the mount source. Rehearse recovery on Linux before switching over.

**Access and scope** — This is a local operator command. Authorization comes from the OS user, NAS account and MongoDB accounts. No HTTP endpoint or app user capability is exposed. The operator controls the trusted storage paths. Staging rejects symbolic links and special files. Credentials stay outside the payload. Only run status and snapshot ID go to n8n. No scheduled service changes or deletions from the NAS are automated.

## Legacy backup review

* **MongoDB** — The supplied redacted script shows a daily MongoDB dump and external GPT Image folder in a password-protected ZIP uploaded to Dropbox, with 30 days of retention. The live script was left unread.
* **Images** — [package.json](../package.json) runs `node setup` as the `npm start` prestart hook. [setup.js](../setup.js) attempts Dropbox upload followed by download after preflight and maintenance, conditional on three Dropbox settings and `tokens.json`. The running `LennartWeb` service has a Node child and its WinSW configuration launches the app directly. **Normal service starts bypass this hook.** No other app caller or obvious direct setup invocation in visible scheduled task arguments was found. Manual runs, wrappers and past successes remain unknown. Do not run setup to force a backup. It also converts images, clears temporary data and removes database records.
* [dropbox.js](../dropbox.js) compares names in the Dropbox app root and the top level of `public/img`. It misses same-name edits and nested content such as [Locate Anything uploads](../routes/admin.js). A directory can interrupt the upload loop. Download can resurrect deletions or place unrelated remote files in a web-served directory. Both loops catch and log errors without rethrowing, so the setup summary can report success after a failure. This is insufficient evidence of a recoverable backup.
* No equivalent backup for the other file stores was found in the app. Independent host or provider backups may exist.

## Inventory

Paths are relative to `C:\Projects\lentmiien-site` unless specified. The review used source, deployment documentation and aggregate filesystem metadata. No personal file contents, credential files or environment values were inspected. The measured rows total **about 45.6 GiB** before MongoDB, external stores, configuration, source and retained history. Sizes are a baseline for this checkout, not a NAS capacity estimate.

### Included data and exclusions

| Store | Observed MiB | What would be lost |
| --- | ---: | --- |
| All application MongoDB collections and indexes | Unmeasured | Accounts, records, job history, file mappings, [document scans and originals](document-vault.md), receipts, vault data and other database-resident bytes. Include any file buckets and auxiliary application databases discovered during deployment. |
| `public/img` | 1,594 | Uploaded and generated images, chat media, saved outputs, 3D inputs and nested uploads |
| `public/imgen` | 42,130 | **Excluded by request.** References to these outputs may break after migration. |
| `public/video` | 189 | Generated videos including Sora and image workflow media |
| `public/audio`, `public/mp3` | 1,838 and 359 | [Recordings, uploaded audio and synthesized speech](../services/audioWorkflowService.js) |
| `public/ocr`, `public/ocr_tts`, `private_data/ocr` | 77, 2 and 0.5 | [OCR job images](../controllers/ocrcontroller.js), speech workflow previews and private PDF or alternative job pages |
| `public/html`, `public/yaml` | 2.6 and 4.9 | Admin-created HTML and locally supplied API specs. Only 1 of 32 HTML files and 8 of 13 YAML-directory files were tracked. Preserve the deployed versions and review executable HTML before republishing. |
| `public/pixal3d-models`, `public/trellis2-models` | 390 and 72 | Generated 3D models. Each directory has its own Git ignore rules. |
| `private_data/comfy-output` | 23 | Private ComfyUI results including `v2`. Gateway availability and retention may differ. |
| `private_data/secret-vault`, `private_data/secret-json-vault` | 1.6 and absent | [Notebook attachments](../services/secretVault/attachments.js) and [JSON vault files](secret-json-vault.md). Pair with all corresponding MongoDB records. Preserve historical user-held decryption keys separately. |
| `cache/default_models.json`, `cache/chat3vdb.json`, `cache/embedding.json` | Unmeasured | [Chat3](../controllers/chat3controller.js) saves model choices and vectors here. [Embedding data](../controllers/embeddingcontroller.js) can be refreshed from MongoDB. All three are required at module load. |

### External and optional sources

The script includes the external Windows GPT Image root, Local AI inputs and outputs by default and the optional in-project private stores listed in the code when present. Optional stores that disappear after enrollment fail the next backup. The remaining items here need separate protection, including Gateway state, gallery originals, source and configuration.

| Store | Policy |
| --- | --- |
| [GPT Image](gpt-image-update.md) | The Windows source is `C:\LennartWebPrivate\gpt-image`. Include legacy media still referenced after path changes. |
| [Local AI](local-ai-media-release.md) | Include `LOCAL_AI_BATCH_DATA_DIR` (default `private_data/local-ai`), `LOCAL_AI_INPUT_DATA_DIR` and `LOCAL_AI_OUTPUT_DATA_DIR` (Windows defaults `C:\ProgramData\LennartWebLocalAI\inputs` and `outputs` under the same parent). ProgramData sizes could not be verified. Check previous roots including `private_data/local-ai-inputs` and `private_data/local-ai-outputs` if migrated. |
| [Gateway batch state](durable-local-ai.md) | If used, coordinate a consistent Gateway ledger and referenced artifact backup including `/data/batch` with the site capture. Preserve IDs, stable client identity, tokens and released history. Require the matching Gateway backup ID. For a site-only move, verify the surviving Gateway matches before resuming. Never overwrite a newer ledger automatically. |
| [Gallery](../controllers/gallerycontroller.js) and external static content | Include originals at `GALLERY_PATH` if locally owned. Check `VUE_PATH` for unique assets. Document how to recover externally managed sources. Treat remote AI services, workspaces and unsynced Git work as separate dependencies. |
| Optional local assets | Keep unique `private_data/embeddinggemma2_test` datasets (empty here), review legacy `private_data/embeddinggemma2` separately, and archive irreplaceable game `assets/audio/**/source-wav` masters and `reference_material` if present. Exclude disposable staging. Check for local additions to tracked assets such as `public/news-media`. |
| Configuration and release | Include the exact deployed source as a clean Git bundle or release archive, revision, lockfile, runtime versions, WinSW definition, worker and task definitions, required binaries list, paths and permissions. Escrow `.env` including generated private URLs, integration credentials, token files, certificates, service identities and MongoDB access provisioning in protected recovery storage. Identify which credentials must be reissued on another host. Keep secrets out of Git, reports, arguments and web roots. |

Keep the NAS address, recovery access, restic password, recovery script and configuration recovery instructions in a separate offline recovery kit. Test access without the old server. The [Secret Vault](secret-vault.md) and JSON vault also require their users' original keys. A server restore cannot recreate them.

### Recreate or discard

* Reinstall `node_modules` with `npm ci`. Recover tracked code, games and static assets from the pinned release. Omit coverage, disposable `github-repos` clones and build outputs.
* Omit `tmp_data`, `public/temp` including PDF conversions, import staging, `utils/batch_input.jsonl` when disposable, thumbnails, computed health insights and ephemeral Experimental Models sessions (`EXPERIMENTAL_MODELS_STORAGE_ROOT` or `private_data/experimental-models`). Finish outstanding transfers first. In-progress temporary work will be lost.
* Recreate empty runtime directories from [setup.js](../setup.js) without running it. Exclude `private_data/operations/maintenance.json`, transient counters and refresh state. Keep logs and pending incident evidence separately if needed for audit. Avoid replaying stale operational state.
* Review new directories, ignored paths, file writers and path overrides after feature changes. Alert on unclassified stores. Do not recursively ingest arbitrary checkout files or follow junctions into unrelated data.
