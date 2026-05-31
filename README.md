# Construction Orders Management App

A desktop application built with Electron and React for managing construction material orders. Track buyers, sellers, orders, payments, and generate reports - all stored locally on your computer.

## What This App Does

This application helps construction businesses manage their material orders by:

- **Recording Orders**: Create and track orders with buyer, seller, product, prices, and quantities
- **Managing Buyers & Sellers**: Maintain a database of buyers (with multiple sites) and sellers
- **Payment Tracking**: Mark payments received from buyers and payments made to sellers
- **Financial Reports**: View consolidated reports showing total bought, sold, pending payments, and profits
- **Weekly Archives**: Data is archived into ISO-week SQLite files on app close (sync folder to Google Drive)
- **Export**: Excel export and optional JSON snapshots

Working data uses local SQLite (`app.db`). No internet required for daily use.

## Features

- 📦 **Orders Management**: Create, view, and manage construction material orders
- 👥 **Buyers & Sellers**: Manage buyer and seller information with multiple sites per buyer
- 💰 **Payment Tracking**: Track which orders have been paid by buyers and to sellers
- 📊 **Reports**: View consolidated financial reports with date range filtering
- 💾 **Weekly archives**: Automatic export to `archives/YYYY_WNN.db` on app close
- 📂 **Cloud sync**: Point Google Drive at the archives folder
- 📄 **Excel Export**: Export orders to Excel format for reporting and analysis

## Setup Instructions

### Prerequisites

- Node.js (version 16 or higher)
- npm (comes with Node.js)

### Installation

1. **Clone or download this repository**

2. **Install dependencies**
   ```bash
   npm install
   ```
   This will install all required packages including Electron, React, and SQLite.

3. **Rebuild native modules** (if needed)
   ```bash
   npm run postinstall
   ```
   This ensures SQLite works correctly with Electron.

## Running the Application

### Development Mode

```bash
npm start
```

This will:
- Start the Vite development server
- Launch the Electron desktop window
- Open the application

### Production Build (Windows installer)

Package the app as a Windows `.exe` installer using [electron-builder](https://www.electron.build/):

```bash
npm install
npm run dist
```

Output goes to the `release/` folder:

| File | What it is |
|------|------------|
| `Construction Material Orders Setup 1.0.0.exe` | Installer users double-click to install |
| `win-unpacked/` (after `npm run pack`) | Unpacked app folder for quick testing |

**Quick test without installer:**

```bash
npm run pack
```

Then run `release/win-unpacked/Construction Material Orders.exe`.

**Notes:**

- Build on Windows to get a Windows `.exe`. (Mac `.dmg` / Linux `.AppImage` use `electron-builder --mac` / `--linux`.)
- User data still lives in `%APPDATA%\construction-orders-app\` — the installer only ships the app, not your database.
- Windows may show “Unknown publisher” until you code-sign the app (optional; requires a certificate).

## How to Use

### 1. Add Buyers
- Go to the **Buyers** tab
- Fill in buyer name, contact, and sites
- Click "Save Buyer"
- Click on any buyer to view their orders and payment details

### 2. Add Sellers
- Go to the **Sellers** tab
- Fill in seller name, vehicles, and contact
- Click "Save Seller"
- Click on any seller to view their orders and payment details

### 3. Create Orders
- Go to the **Orders** tab
- Fill in the order form:
  - Select buyer and site
  - Select seller
  - Enter product name
  - Enter buying price, selling price, and quantity
  - Profit is calculated automatically
- Click "Save Order"

### 4. Track Payments
- In the Orders table, check the "Paid by Buyer" or "Paid to Seller" checkboxes
- Or view buyer/seller details to see pending amounts and mark payments

### 5. View Reports
- Go to the **Reports** tab
- Select a date range
- View consolidated financial data
- Click on any card to see detailed order breakdown

### 6. Storage & archives
- **Storage** tab: sync weekly archives manually, open archive folder, export JSON/Excel
- **Archives** tab: browse read-only historical weekly databases
- On app close, data is written to weekly archive files and `app.db` is removed until next launch

## Data locations

```
%APPDATA%\construction-orders-app\
├── app.db              (working DB while app is open)
├── storage.log
└── archives\
    └── 2026_W22.db     (weekly archive — sync this folder to Google Drive)
```

See [STORAGE.md](./STORAGE.md) for migration from `construction_orders.db` and recovery details.

## Technology Stack

- **Electron**: Desktop application framework
- **React**: UI library
- **SQLite**: Local database
- **Vite**: Build tool and dev server

## Project Structure

```
Electron App/
├── src/
│   ├── main/           # Electron main process
│   │   ├── main.js     # App lifecycle
│   │   ├── database.js # SQLite operations
│   │   └── ipc-handlers.js # IPC communication
│   ├── preload/        # Preload scripts
│   │   └── preload.js  # Secure IPC bridge
│   └── renderer/       # React UI
│       ├── components/ # React components
│       ├── App.jsx     # Main app component
│       └── main.jsx    # React entry point
├── package.json
└── README.md
```

## Troubleshooting

### Application won't start
- Make sure Node.js is installed: `node --version`
- Delete `node_modules` folder and run `npm install` again
- Check console for error messages

### Database errors
- The database is created automatically on first run
- If issues occur, check the database file location in AppData

### electronAPI errors
- Make sure the preload script is loading correctly
- Check Electron DevTools console for detailed errors

## License

MIT License

