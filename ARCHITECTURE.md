# Architecture Overview

## Folder Structure

```
business-accounts-tracker/
├── package.json
├── STORAGE.md              # Weekly archive storage design
├── src/
│   ├── main/
│   │   ├── main.js              # Lifecycle, graceful shutdown archive export
│   │   ├── database.js          # app.db operations + storage orchestration
│   │   ├── ipc-handlers.js      # IPC request handlers
│   │   └── storage/
│   │       ├── paths.js           # app.db, archives/, logs paths
│   │       ├── schema.js          # Shared SQLite schema
│   │       ├── week-utils.js      # ISO week keys (YYYY_W01)
│   │       ├── logger.js          # storage.log
│   │       └── archive-service.js # Export, import, browse archives
│   ├── preload/
│   │   └── preload.js           # Secure IPC bridge
│   └── renderer/
│       ├── components/          # React UI (incl. ArchivesTab, BackupTab)
│       └── App.jsx
└── ARCHITECTURE.md
```

## Storage Model

See [STORAGE.md](./STORAGE.md) for full detail.

- **`app.db`**: Working database for the active session.
- **`archives/YYYY_WNN.db`**: Weekly SQLite archives; orders partitioned by ISO week to avoid duplicate historical rows across files.
- **Shutdown**: Export → validate → delete `app.db`.
- **Startup**: Use existing `app.db` (crash recovery) or create and import from archives.

## Data Flow

### Process Separation

1. **Main Process** (`src/main/main.js`)
   - Initializes storage on startup
   - Exports weekly archives on graceful quit
   - IPC handlers

2. **Preload** (`src/preload/preload.js`)
   - `contextBridge` → `window.electronAPI`

3. **Renderer** (`src/renderer/`)
   - UI only; IPC for all data access

### Database Layer

**Working DB**: `src/main/database.js` — all CRUD during a session.

**Archives**: `src/main/storage/archive-service.js` — export/import, read-only historical queries.

Uses `better-sqlite3`, WAL mode, transactions on archive writes.

### IPC Communication

Renderer → Preload → Main → Database / Archive service → Response

Handlers return `{ success, data?, error? }`.

**Storage / archive handlers:**

- `getStorageInfo`, `syncWeeklyArchives`, `openArchiveFolder`, `deleteWeeklyData`, `deleteAllData`
- `listArchives`, `fetchArchiveOrders` (week view from app.db), archive order CRUD (dual-write)

### Database Schema

**buyers**, **sellers**, **orders** — same as before.

**storage_metadata** (replaces `backup_metadata`):

- `schema_version`, `last_export_at`, `buyers_count`, `sellers_count`, `orders_count`

### Security Model

- Context isolation enabled
- No network server
- Archive folder is user-syncable (Google Drive, etc.)

### Startup Sequence

1. `initDatabase()` — migration, app.db or import from archives
2. `setupIPC()`
3. Create window

### Shutdown Sequence

1. `before-quit` → `shutdownStorage()`
2. Export to weekly archives (temp file + validate + rename)
3. Delete `app.db` on success
4. `app.exit(0)`

If export fails, `app.db` is retained.
