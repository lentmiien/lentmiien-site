# NAS backup handbook

**Daily at 03:00 local time**, Windows Task Scheduler runs **Lentmiien NAS Backup** with highest privileges. Encrypted restic snapshots go to `\\192.168.0.45\LentmiienBackup\lentmiien-restic-v1` on the Synology DS223j.

Each snapshot includes a fresh MongoDB dump, selected app files and private media including GPT Image. **`public/imgen` is excluded.** Local AI inputs and outputs are included unless configured with `-SkipLocalAI`. The recovered `manifest.json` lists the actual sources.

## Routine checks

Open PowerShell as Administrator under the same Windows account used for setup. Run `Set-Location C:\Projects\lentmiien-site`, then choose a command.

| Task | Command |
| --- | --- |
| List completed snapshots, newest first | `.\scripts\NasBackup.ps1 List` |
| Run a backup now | `.\scripts\NasBackup.ps1 Backup` |
| Check repository structure | `.\scripts\NasBackup.ps1 Check` |
| Recover the latest snapshot | `.\scripts\NasBackup.ps1 Restore` |

Check n8n for the daily result. If a notification is missing, check **Last Run Result** in Task Scheduler and confirm the latest snapshot time with `List`. Exit 0 means success, 1 means the operation failed and 2 means the backup succeeded but notification failed. Search the app logs for `backup:nas`. Avoid overlapping runs.

## Recover an older backup

Choose an ID from `List`. Replace the example below with at least eight unique characters from the start of that ID.

```powershell
.\scripts\NasBackup.ps1 Restore -Snapshot 8300297c
```

The command verifies the recovered files and prints a new folder under `%LOCALAPPDATA%\LentmiienBackup\restore-*`. It contains `site`, `mongo` and `manifest.json`. Live files stay in place.

To also import application databases, append `-ImportMongo` to the restore command and enter the URI of an **empty local standalone MongoDB instance**. Provision database users separately. For a server move, pause writers before the final backup and follow the [recovery and activation instructions](README-Backups.md#recover-a-previous-backup).

## Keep recovery possible

- Keep the restic password and NAS login in a separate password manager. On a new PC, repeat SMB enrollment and `Configure` with the original restic password. **Skip `Init` for an existing repository.**
- Monitor NAS space. Snapshots are retained indefinitely. Keep an independent off-site copy and rehearse a restore periodically.
- See the [full backup guide](README-Backups.md) for setup, Linux migration, storage paths and exclusions.
