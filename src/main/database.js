import Database from 'better-sqlite3';
import { app } from 'electron';
import { join } from 'path';

let db = null;

export async function initDatabase() {
  const userDataPath = app.getPath('userData');
  const dbPath = join(userDataPath, 'construction_orders.db');
  
  db = new Database(dbPath);
  
  // Create tables
  db.exec(`
    CREATE TABLE IF NOT EXISTS buyers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      sites TEXT,
      contact TEXT
    );
    
    CREATE TABLE IF NOT EXISTS sellers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      vehicles TEXT,
      contact TEXT
    );
    
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      buyer_id INTEGER NOT NULL,
      seller_id INTEGER NOT NULL,
      buyer_site TEXT,
      product TEXT,
      buying_price REAL NOT NULL,
      selling_price REAL NOT NULL,
      quantity REAL NOT NULL,
      profit REAL NOT NULL,
      delivery_status TEXT NOT NULL DEFAULT 'Delivered',
      paid_by_buyer INTEGER DEFAULT 0,
      paid_to_seller INTEGER DEFAULT 0,
      date_time TEXT NOT NULL,
      FOREIGN KEY (buyer_id) REFERENCES buyers(id),
      FOREIGN KEY (seller_id) REFERENCES sellers(id)
    );
    
    CREATE TABLE IF NOT EXISTS backup_metadata (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      last_backup_date TEXT
    );
  `);
  
  // Add new columns if they don't exist (for existing databases)
  try {
    db.exec('ALTER TABLE orders ADD COLUMN product TEXT');
  } catch (e) {
    // Column already exists, ignore
  }
  try {
    db.exec('ALTER TABLE orders ADD COLUMN paid_by_buyer INTEGER DEFAULT 0');
  } catch (e) {
    // Column already exists, ignore
  }
  try {
    db.exec('ALTER TABLE orders ADD COLUMN paid_to_seller INTEGER DEFAULT 0');
  } catch (e) {
    // Column already exists, ignore
  }
  
  return db;
}

export function getDatabase() {
  if (!db) {
    throw new Error('Database not initialized');
  }
  return db;
}

export async function closeDatabase() {
  if (db) {
    db.close();
    db = null;
  }
}

// Buyers operations
export function createBuyer(name, sites, contact) {
  // sites can be a JSON array or comma-separated string
  const sitesJson = Array.isArray(sites) ? JSON.stringify(sites) : (sites || '');
  const stmt = db.prepare('INSERT INTO buyers (name, sites, contact) VALUES (?, ?, ?)');
  const result = stmt.run(name, sitesJson, contact || '');
  return { id: result.lastInsertRowid, name, sites: sitesJson, contact: contact || '' };
}

export function updateBuyer(id, name, sites, contact) {
  const sitesJson = Array.isArray(sites) ? JSON.stringify(sites) : (sites || '');
  const stmt = db.prepare('UPDATE buyers SET name = ?, sites = ?, contact = ? WHERE id = ?');
  stmt.run(name, sitesJson, contact || '', id);
  return { id, name, sites: sitesJson, contact: contact || '' };
}

export function deleteBuyer(id) {
  const stmt = db.prepare('DELETE FROM buyers WHERE id = ?');
  stmt.run(id);
}

export function fetchBuyers() {
  const stmt = db.prepare('SELECT * FROM buyers ORDER BY name');
  return stmt.all();
}

// Sellers operations
export function createSeller(name, vehicles, contact) {
  const stmt = db.prepare('INSERT INTO sellers (name, vehicles, contact) VALUES (?, ?, ?)');
  const result = stmt.run(name, vehicles || '', contact || '');
  return { id: result.lastInsertRowid, name, vehicles: vehicles || '', contact: contact || '' };
}

export function updateSeller(id, name, vehicles, contact) {
  const stmt = db.prepare('UPDATE sellers SET name = ?, vehicles = ?, contact = ? WHERE id = ?');
  stmt.run(name, vehicles || '', contact || '', id);
  return { id, name, vehicles: vehicles || '', contact: contact || '' };
}

export function deleteSeller(id) {
  const stmt = db.prepare('DELETE FROM sellers WHERE id = ?');
  stmt.run(id);
}

export function fetchSellers() {
  const stmt = db.prepare('SELECT * FROM sellers ORDER BY name');
  return stmt.all();
}

// Orders operations
export function createOrder(orderData) {
  const { buyer_id, seller_id, buyer_site, product, buying_price, selling_price, quantity, delivery_status, paid_by_buyer, paid_to_seller } = orderData;
  const profit = (selling_price - buying_price) * quantity;
  const date_time = new Date().toISOString();
  
  const stmt = db.prepare(`
    INSERT INTO orders 
    (buyer_id, seller_id, buyer_site, product, buying_price, selling_price, quantity, profit, delivery_status, paid_by_buyer, paid_to_seller, date_time)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  
  const result = stmt.run(
    buyer_id,
    seller_id,
    buyer_site || '',
    product || '',
    buying_price,
    selling_price,
    quantity,
    profit,
    delivery_status || 'Delivered',
    paid_by_buyer ? 1 : 0,
    paid_to_seller ? 1 : 0,
    date_time
  );
  
  return {
    id: result.lastInsertRowid,
    buyer_id,
    seller_id,
    buyer_site: buyer_site || '',
    product: product || '',
    buying_price,
    selling_price,
    quantity,
    profit,
    delivery_status: delivery_status || 'Delivered',
    paid_by_buyer: paid_by_buyer ? 1 : 0,
    paid_to_seller: paid_to_seller ? 1 : 0,
    date_time
  };
}

export function updateOrderPayment(orderId, paidByBuyer, paidToSeller) {
  const stmt = db.prepare('UPDATE orders SET paid_by_buyer = ?, paid_to_seller = ? WHERE id = ?');
  stmt.run(paidByBuyer ? 1 : 0, paidToSeller ? 1 : 0, orderId);
}

export function fetchOrdersByBuyer(buyerId, startDate, endDate) {
  const stmt = db.prepare(`
    SELECT 
      o.*,
      b.name as buyer_name,
      s.name as seller_name
    FROM orders o
    LEFT JOIN buyers b ON o.buyer_id = b.id
    LEFT JOIN sellers s ON o.seller_id = s.id
    WHERE o.buyer_id = ? AND o.date_time >= ? AND o.date_time <= ?
    ORDER BY o.date_time DESC
  `);
  return stmt.all(buyerId, startDate, endDate);
}

export function fetchOrdersBySeller(sellerId, startDate, endDate) {
  const stmt = db.prepare(`
    SELECT 
      o.*,
      b.name as buyer_name,
      s.name as seller_name
    FROM orders o
    LEFT JOIN buyers b ON o.buyer_id = b.id
    LEFT JOIN sellers s ON o.seller_id = s.id
    WHERE o.seller_id = ? AND o.date_time >= ? AND o.date_time <= ?
    ORDER BY o.date_time DESC
  `);
  return stmt.all(sellerId, startDate, endDate);
}

export function calculateBuyerPendingAmount(buyerId, startDate, endDate) {
  const stmt = db.prepare(`
    SELECT 
      SUM(CASE WHEN paid_by_buyer = 0 THEN selling_price * quantity ELSE 0 END) as pending_amount
    FROM orders
    WHERE buyer_id = ? AND date_time >= ? AND date_time <= ?
  `);
  const result = stmt.get(buyerId, startDate, endDate);
  return result.pending_amount || 0;
}

export function calculateSellerPendingAmount(sellerId, startDate, endDate) {
  const stmt = db.prepare(`
    SELECT 
      SUM(CASE WHEN paid_to_seller = 0 THEN buying_price * quantity ELSE 0 END) as pending_amount
    FROM orders
    WHERE seller_id = ? AND date_time >= ? AND date_time <= ?
  `);
  const result = stmt.get(sellerId, startDate, endDate);
  return result.pending_amount || 0;
}

export function getConsolidatedReport(startDate, endDate) {
  const stmt = db.prepare(`
    SELECT 
      SUM(buying_price * quantity) as total_bought,
      SUM(selling_price * quantity) as total_sold,
      SUM(CASE WHEN paid_to_seller = 0 THEN buying_price * quantity ELSE 0 END) as total_to_pay,
      SUM(CASE WHEN paid_by_buyer = 0 THEN selling_price * quantity ELSE 0 END) as total_to_receive,
      SUM(profit) as total_profit
    FROM orders
    WHERE date_time >= ? AND date_time <= ?
  `);
  const result = stmt.get(startDate, endDate);
  return {
    total_bought: result.total_bought || 0,
    total_sold: result.total_sold || 0,
    total_to_pay: result.total_to_pay || 0,
    total_to_receive: result.total_to_receive || 0,
    total_profit: result.total_profit || 0
  };
}

export function fetchOrders() {
  const stmt = db.prepare(`
    SELECT 
      o.*,
      b.name as buyer_name,
      s.name as seller_name
    FROM orders o
    LEFT JOIN buyers b ON o.buyer_id = b.id
    LEFT JOIN sellers s ON o.seller_id = s.id
    ORDER BY o.date_time DESC
  `);
  return stmt.all();
}

export function fetchOrdersByDateRange(startDate, endDate) {
  const stmt = db.prepare(`
    SELECT 
      o.*,
      b.name as buyer_name,
      s.name as seller_name
    FROM orders o
    LEFT JOIN buyers b ON o.buyer_id = b.id
    LEFT JOIN sellers s ON o.seller_id = s.id
    WHERE o.date_time >= ? AND o.date_time <= ?
    ORDER BY o.date_time DESC
  `);
  return stmt.all(startDate, endDate);
}

// Backup functions
export function getLastBackupDate() {
  const stmt = db.prepare('SELECT last_backup_date FROM backup_metadata ORDER BY id DESC LIMIT 1');
  const result = stmt.get();
  return result ? result.last_backup_date : null;
}

export function updateLastBackupDate(dateTime) {
  // Check if record exists
  const checkStmt = db.prepare('SELECT id FROM backup_metadata LIMIT 1');
  const exists = checkStmt.get();
  
  if (exists) {
    const updateStmt = db.prepare('UPDATE backup_metadata SET last_backup_date = ? WHERE id = ?');
    updateStmt.run(dateTime, exists.id);
  } else {
    const insertStmt = db.prepare('INSERT INTO backup_metadata (last_backup_date) VALUES (?)');
    insertStmt.run(dateTime);
  }
}

export function exportAllOrders() {
  const stmt = db.prepare(`
    SELECT 
      o.*,
      b.name as buyer_name,
      s.name as seller_name
    FROM orders o
    LEFT JOIN buyers b ON o.buyer_id = b.id
    LEFT JOIN sellers s ON o.seller_id = s.id
    ORDER BY o.date_time ASC
  `);
  return stmt.all();
}

export function restoreOrders(ordersData) {
  // Use a transaction for atomicity
  const transaction = db.transaction((orders) => {
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO orders 
      (id, buyer_id, seller_id, buyer_site, product, buying_price, selling_price, quantity, profit, delivery_status, paid_by_buyer, paid_to_seller, date_time)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    for (const order of orders) {
      stmt.run(
        order.id,
        order.buyer_id,
        order.seller_id,
        order.buyer_site || '',
        order.product || '',
        order.buying_price,
        order.selling_price,
        order.quantity,
        order.profit,
        order.delivery_status || 'Delivered',
        order.paid_by_buyer || 0,
        order.paid_to_seller || 0,
        order.date_time
      );
    }
  });
  
  transaction(ordersData);
  return { restored: ordersData.length };
}

