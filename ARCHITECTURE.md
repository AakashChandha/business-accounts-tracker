# Architecture Overview

## Folder Structure

```
Electron App/
├── package.json
├── src/
│   ├── main/
│   │   ├── main.js          # Electron main process - app lifecycle
│   │   ├── database.js      # SQLite database operations
│   │   └── ipc-handlers.js  # IPC request handlers
│   ├── preload/
│   │   └── preload.js       # Secure IPC bridge to renderer
│   └── renderer/
│       ├── index.html       # UI markup
│       ├── styles.css       # UI styling
│       └── renderer.js     # UI logic and IPC calls
└── ARCHITECTURE.md          # This file
```

## Data Flow

### Process Separation

1. **Main Process** (`src/main/main.js`)
   - Manages Electron app lifecycle
   - Initializes SQLite database on startup
   - Sets up IPC handlers
   - Creates and manages browser windows

2. **Preload Script** (`src/preload/preload.js`)
   - Runs in isolated context with access to Node.js APIs
   - Exposes secure API bridge to renderer via `contextBridge`
   - Provides `window.electronAPI` object to renderer

3. **Renderer Process** (`src/renderer/`)
   - Pure UI code (HTML/CSS/JavaScript)
   - No direct Node.js access
   - Communicates with main process via IPC through `window.electronAPI`

### Database Layer

**File**: `src/main/database.js`

- Uses `better-sqlite3` for synchronous SQLite operations
- Database file stored in Electron's `userData` directory: `construction_orders.db`
- Three tables: `buyers`, `sellers`, `orders`
- All database operations are synchronous and run in main process

### IPC Communication

**Pattern**: Renderer → Preload → Main Process → Database → Response

1. Renderer calls `window.electronAPI.createOrder(data)`
2. Preload forwards to main process via `ipcRenderer.invoke()`
3. Main process handler in `ipc-handlers.js` processes request
4. Database operation executed in `database.js`
5. Response sent back through IPC chain
6. Renderer receives promise resolution with result

### IPC Handlers

All handlers follow this pattern:
- `ipcMain.handle('handlerName', async (event, data) => {...})`
- Returns `{ success: boolean, data?: any, error?: string }`

**Available Handlers:**
- `createBuyer` - Add new buyer
- `fetchBuyers` - Get all buyers
- `createSeller` - Add new seller
- `fetchSellers` - Get all sellers
- `createOrder` - Add new order (auto-calculates profit)
- `fetchOrders` - Get all orders with joined buyer/seller names

### Database Schema

**Buyers Table:**
- `id` (INTEGER PRIMARY KEY)
- `name` (TEXT NOT NULL)
- `sites` (TEXT)
- `contact` (TEXT)

**Sellers Table:**
- `id` (INTEGER PRIMARY KEY)
- `name` (TEXT NOT NULL)
- `vehicles` (TEXT)
- `contact` (TEXT)

**Orders Table:**
- `id` (INTEGER PRIMARY KEY)
- `buyer_id` (INTEGER FOREIGN KEY)
- `seller_id` (INTEGER FOREIGN KEY)
- `buyer_site` (TEXT)
- `buying_price` (REAL NOT NULL)
- `selling_price` (REAL NOT NULL)
- `quantity` (REAL NOT NULL)
- `profit` (REAL NOT NULL) - Auto-calculated: (selling_price - buying_price) * quantity
- `delivery_status` (TEXT DEFAULT 'Delivered')
- `date_time` (TEXT ISO string)

### Security Model

- **Context Isolation**: Enabled - renderer cannot access Node.js directly
- **Node Integration**: Disabled - renderer runs in sandbox
- **Preload Bridge**: Only exposes specific IPC methods via `contextBridge`
- **No HTTP Server**: All operations are local, no network exposure

### Startup Sequence

1. Electron app starts → `main.js` executes
2. `app.whenReady()` fires
3. Database initialized → `initDatabase()` creates/opens SQLite file
4. Tables created if they don't exist
5. IPC handlers registered
6. Browser window created with preload script
7. Renderer loads `index.html`
8. Renderer JavaScript initializes → loads buyers, sellers, orders

### Shutdown Sequence

1. User closes all windows
2. `window-all-closed` event fires
3. Database connection closed gracefully
4. App quits

