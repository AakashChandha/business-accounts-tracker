# Construction Orders Management App

A desktop application built with Electron and React for managing construction material orders. Track buyers, sellers, orders, payments, and generate reports - all stored locally on your computer.

## What This App Does

This application helps construction businesses manage their material orders by:

- **Recording Orders**: Create and track orders with buyer, seller, product, prices, and quantities
- **Managing Buyers & Sellers**: Maintain a database of buyers (with multiple sites) and sellers
- **Payment Tracking**: Mark payments received from buyers and payments made to sellers
- **Financial Reports**: View consolidated reports showing total bought, sold, pending payments, and profits
- **Backup & Export**: Download backups of all orders and export data to Excel for external storage

All data is stored locally on your computer using SQLite database - no internet connection required.

## Features

- 📦 **Orders Management**: Create, view, and manage construction material orders
- 👥 **Buyers & Sellers**: Manage buyer and seller information with multiple sites per buyer
- 💰 **Payment Tracking**: Track which orders have been paid by buyers and to sellers
- 📊 **Reports**: View consolidated financial reports with date range filtering
- 💾 **Backup**: Download complete backups of all orders for external storage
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

### Production Build

To create a production build:

```bash
npm run build
```

Then run Electron:
```bash
npm start
```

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

### 6. Backup Data
- Go to the **Backup** tab
- Click "Download Backup" to save all orders to a JSON file
- Store the backup file on external storage (USB, HDD)
- Use "Restore from Backup" to restore orders if needed

## Database Location

The application stores all data locally in:
```
%APPDATA%\construction-orders-app\construction_orders.db
```

On Windows, this is typically:
```
C:\Users\<YourUsername>\AppData\Roaming\construction-orders-app\construction_orders.db
```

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

