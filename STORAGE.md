# Storage Architecture

## Overview

The application uses a **working database** plus **weekly archive databases** to avoid duplicating historical order data across archive files.

| File | Role |
|------|------|
| `app.db` | Active working SQLite database for the current session |
| `archives/YYYY_WNN.db` | Weekly archive files (ISO week), e.g. `2026_W22.db` |
| `storage.log` | Storage-layer event log (startup, export, import, errors) |

All files live under Electron `userData`:

```
%APPDATA%\construction-orders-app\
├── app.db                 (exists only while app is running, or after crash)
├── storage.log
└── archives\
    ├── 2026_W20.db
    ├── 2026_W21.db
    └── 2026_W22.db
```

Sync the `archives` folder to Google Drive (or OneDrive) using the desktop sync client.

## Data partitioning (no duplicate orders)

- **Buyers and sellers** are copied into each weekly archive that is updated (small master data).
- **Orders** are stored only in the archive for their order `date_time` ISO week.
- Each order ID appears in exactly one weekly archive file.

## Application startup

1. Run legacy migration if `construction_orders.db` exists and no `app.db`/archives yet.
2. If `app.db` exists → open it (crash recovery after unexpected shutdown).
3. If `app.db` does not exist:
   - Create new `app.db`
   - Import buyers/sellers from the **latest** weekly archive
   - Import orders from **all** weekly archives (merged by order id)
4. Enable WAL mode and foreign keys.

## During usage

- All reads and writes go to **`app.db` only** during the session (no per-save archive file I/O).
- Weekly archives are written on **Sync Weekly Archives** or **app close**.
- SQLite uses WAL mode with `busy_timeout` to avoid lock hangs.

## View Orders & edits

**View Orders** reads and edits `app.db` directly. Order `date_time` must stay within the selected ISO week. Weekly archive files are updated when you sync or close the app — not on every save.

## Application shutdown

1. Determine current ISO week (`YYYY_WNN`).
2. Export `app.db` into weekly archive file(s) inside a transaction per file.
3. Write to `*.db.tmp`, validate row counts, then atomic rename.
4. Close `app.db` and delete `app.db` (+ WAL/SHM) only if export succeeds.
5. If export fails, **keep** `app.db` for recovery.

## Delete data (Storage tab)

| Level | Effect |
|-------|--------|
| **Delete one week** | Removes `YYYY_WNN.db` and all orders in that ISO week from `app.db`. Buyers/sellers kept. |
| **Delete everything** | Clears all tables in `app.db` and deletes every file in `archives/`. Requires typing `DELETE`. |

## Error handling and recovery

| Scenario | Behavior |
|----------|----------|
| Crash / force quit | `app.db` remains; next start uses it unchanged |
| Failed shutdown export | `app.db` kept; error logged to `storage.log` |
| Corrupt archive temp file | Temp file deleted; final archive unchanged |
| Empty first install | Empty `app.db`, no archives |

**Manual recovery:** Use **Sync Weekly Archives Now** on the Storage tab to write archives without deleting `app.db`.

## Migration from `construction_orders.db`

On first launch after upgrade:

1. If only `construction_orders.db` exists (legacy), it is copied to `app.db`.
2. Schema is upgraded and a weekly archive export runs.
3. Legacy file is left in place (not deleted) for safety.

**Recommended:** After verifying data in the app, back up or remove the legacy file manually.

## JSON backups

JSON export has been removed. Weekly SQLite archives are the primary backup mechanism.

## API summary (main process)

| Handler | Purpose |
|---------|---------|
| `getStorageInfo` | Archive dir, metadata, archive list |
| `syncWeeklyArchives` | Export to weekly files without deleting `app.db` |
| `openArchiveFolder` | Open `archives` in file explorer |
| `listArchives` | List weekly archive metadata |
| `fetchArchiveOrders` | Read-only orders from one archive |
| `deleteWeeklyData` | Remove one week’s archive + orders |
| `deleteAllData` | Clean slate |
| `createArchiveOrder` / `updateArchiveOrder` / `deleteArchiveOrder` | Dual-write archive CRUD |
