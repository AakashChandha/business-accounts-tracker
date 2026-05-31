import Database from 'better-sqlite3';
import { existsSync } from 'fs';
import { getAppDbPath } from './storage/paths.js';
import { initSchema, configureDatabasePragmas } from './storage/schema.js';
import {
  exportAppDbToWeeklyArchives,
  importArchivesIntoAppDb,
  deleteAppDbFile,
  migrateLegacyDatabaseIfNeeded,
  listArchives as listArchivesFromService,
  getArchiveConsolidatedReport,
  getArchiveDirForUser,
  deleteWeeklyData,
  deleteAllData,
  listWeeksWithData
} from './storage/archive-service.js';
import { logInfo, logWarn, logError } from './storage/logger.js';
import {
  isDateTimeInWeek,
  getWeekKey,
  parseWeekKey,
  formatWeekLabel
} from './storage/week-utils.js';

let db = null;
let shutdownInProgress = false;

function openAppDatabase() {
  const dbPath = getAppDbPath();
  const database = new Database(dbPath);
  configureDatabasePragmas(database);
  initSchema(database);
  return database;
}

/** WAL checkpoint — only before archive export, not on every write. */
function checkpoint(force = false) {
  if (db && force) {
    db.pragma('wal_checkpoint(PASSIVE)');
  }
}

export async function initDatabase() {
  logInfo('Database startup initiated');

  const migration = migrateLegacyDatabaseIfNeeded();
  if (migration.migrated) {
    logInfo('Legacy database migrated to weekly archive storage');
  }

  const appDbPath = getAppDbPath();
  const appDbExists = existsSync(appDbPath);

  if (appDbExists) {
    logInfo('Found existing app.db — using working database', { appDbPath });
    db = openAppDatabase();
    return db;
  }

  logInfo('app.db not found — creating and importing from archives');
  db = openAppDatabase();

  const importResult = importArchivesIntoAppDb(db);
  if (importResult.imported) {
    logInfo('Imported data from weekly archives into app.db', importResult);
  } else {
    logInfo('Started with empty app.db (no archives to import)');
  }

  return db;
}

export async function shutdownStorage() {
  if (shutdownInProgress) {
    logWarn('Shutdown storage already in progress');
    return { success: true, skipped: true };
  }
  if (!db) {
    logWarn('Shutdown storage called with no open database');
    return { success: true, skipped: true };
  }

  shutdownInProgress = true;
  logInfo('Storage shutdown started');

  try {
    checkpoint(true);
    const exportResult = exportAppDbToWeeklyArchives(db);
    db.close();
    db = null;
    deleteAppDbFile();
    logInfo('Storage shutdown completed', exportResult);
    return { success: true, ...exportResult };
  } catch (error) {
    logError('Storage shutdown failed — keeping app.db for recovery', { error: error.message });
    if (!db) {
      try {
        db = openAppDatabase();
      } catch {
        // cannot reopen
      }
    }
    return { success: false, error: error.message };
  } finally {
    shutdownInProgress = false;
  }
}

export async function closeDatabase() {
  if (!db) return;
  try {
    db.close();
    logInfo('Database connection closed');
  } catch (error) {
    logError('Error closing database', { error: error.message });
  } finally {
    db = null;
  }
}

export function getDatabase() {
  if (!db) {
    throw new Error('Database not initialized');
  }
  return db;
}

function assertOrderInWeek(order, weekKey) {
  if (!order) {
    throw new Error('Order not found');
  }
  if (!isDateTimeInWeek(order.date_time, weekKey)) {
    throw new Error(`Order does not belong to ${formatWeekLabel(weekKey)}`);
  }
}

function fetchOrderWithNames(orderId) {
  return db.prepare(`
    SELECT o.*, b.name as buyer_name, s.name as seller_name
    FROM orders o
    LEFT JOIN buyers b ON o.buyer_id = b.id
    LEFT JOIN sellers s ON o.seller_id = s.id
    WHERE o.id = ?
  `).get(orderId);
}

// --- Buyers ---
export function createBuyer(name, sites, contact) {
  const sitesJson = Array.isArray(sites) ? JSON.stringify(sites) : (sites || '');
  const stmt = db.prepare('INSERT INTO buyers (name, sites, contact) VALUES (?, ?, ?)');
  const result = stmt.run(name, sitesJson, contact || '');
  return { id: result.lastInsertRowid, name, sites: sitesJson, contact: contact || '' };
}

export function updateBuyer(id, name, sites, contact) {
  const sitesJson = Array.isArray(sites) ? JSON.stringify(sites) : (sites || '');
  db.prepare('UPDATE buyers SET name = ?, sites = ?, contact = ? WHERE id = ?').run(
    name, sitesJson, contact || '', id
  );
  return { id, name, sites: sitesJson, contact: contact || '' };
}

export function deleteBuyer(id) {
  db.prepare('DELETE FROM buyers WHERE id = ?').run(id);
}

export function fetchBuyers() {
  return db.prepare('SELECT * FROM buyers ORDER BY name').all();
}

// --- Sellers ---
export function createSeller(name, vehicles, contact) {
  const stmt = db.prepare('INSERT INTO sellers (name, vehicles, contact) VALUES (?, ?, ?)');
  const result = stmt.run(name, vehicles || '', contact || '');
  return { id: result.lastInsertRowid, name, vehicles: vehicles || '', contact: contact || '' };
}

export function updateSeller(id, name, vehicles, contact) {
  db.prepare('UPDATE sellers SET name = ?, vehicles = ?, contact = ? WHERE id = ?').run(
    name, vehicles || '', contact || '', id
  );
  return { id, name, vehicles: vehicles || '', contact: contact || '' };
}

export function deleteSeller(id) {
  db.prepare('DELETE FROM sellers WHERE id = ?').run(id);
}

export function fetchSellers() {
  return db.prepare('SELECT * FROM sellers ORDER BY name').all();
}

// --- Orders (app.db only during session; archives updated on sync/shutdown) ---
export function createOrder(orderData) {
  const {
    buyer_id, seller_id, buyer_site, product,
    buying_price, selling_price, quantity,
    delivery_status, paid_by_buyer, paid_to_seller,
    date_time
  } = orderData;
  if (!date_time) {
    throw new Error('Order date_time is required');
  }
  const profit = (selling_price - buying_price) * quantity;
  const orderDateTime = date_time;

  const result = db.prepare(`
    INSERT INTO orders
    (buyer_id, seller_id, buyer_site, product, buying_price, selling_price, quantity, profit, delivery_status, paid_by_buyer, paid_to_seller, date_time)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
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
    orderDateTime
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
    date_time: orderDateTime
  };
}

export function updateOrderPayment(orderId, paidByBuyer, paidToSeller) {
  db.prepare('UPDATE orders SET paid_by_buyer = ?, paid_to_seller = ? WHERE id = ?').run(
    paidByBuyer ? 1 : 0,
    paidToSeller ? 1 : 0,
    orderId
  );
}

export function fetchOrdersByBuyer(buyerId, startDate, endDate) {
  return db.prepare(`
    SELECT o.*, b.name as buyer_name, s.name as seller_name
    FROM orders o
    LEFT JOIN buyers b ON o.buyer_id = b.id
    LEFT JOIN sellers s ON o.seller_id = s.id
    WHERE o.buyer_id = ? AND o.date_time >= ? AND o.date_time <= ?
    ORDER BY o.date_time DESC
  `).all(buyerId, startDate, endDate);
}

export function fetchOrdersBySeller(sellerId, startDate, endDate) {
  return db.prepare(`
    SELECT o.*, b.name as buyer_name, s.name as seller_name
    FROM orders o
    LEFT JOIN buyers b ON o.buyer_id = b.id
    LEFT JOIN sellers s ON o.seller_id = s.id
    WHERE o.seller_id = ? AND o.date_time >= ? AND o.date_time <= ?
    ORDER BY o.date_time DESC
  `).all(sellerId, startDate, endDate);
}

export function calculateBuyerPendingAmount(buyerId, startDate, endDate) {
  const result = db.prepare(`
    SELECT SUM(CASE WHEN paid_by_buyer = 0 THEN selling_price * quantity ELSE 0 END) as pending_amount
    FROM orders
    WHERE buyer_id = ? AND date_time >= ? AND date_time <= ?
  `).get(buyerId, startDate, endDate);
  return result.pending_amount || 0;
}

export function calculateSellerPendingAmount(sellerId, startDate, endDate) {
  const result = db.prepare(`
    SELECT SUM(CASE WHEN paid_to_seller = 0 THEN buying_price * quantity ELSE 0 END) as pending_amount
    FROM orders
    WHERE seller_id = ? AND date_time >= ? AND date_time <= ?
  `).get(sellerId, startDate, endDate);
  return result.pending_amount || 0;
}

export function getConsolidatedReport(startDate, endDate) {
  const result = db.prepare(`
    SELECT
      SUM(buying_price * quantity) as total_bought,
      SUM(selling_price * quantity) as total_sold,
      SUM(CASE WHEN paid_to_seller = 0 THEN buying_price * quantity ELSE 0 END) as total_to_pay,
      SUM(CASE WHEN paid_by_buyer = 0 THEN selling_price * quantity ELSE 0 END) as total_to_receive,
      SUM(profit) as total_profit
    FROM orders
    WHERE date_time >= ? AND date_time <= ?
  `).get(startDate, endDate);
  return {
    total_bought: result.total_bought || 0,
    total_sold: result.total_sold || 0,
    total_to_pay: result.total_to_pay || 0,
    total_to_receive: result.total_to_receive || 0,
    total_profit: result.total_profit || 0
  };
}

export function fetchOrders() {
  return db.prepare(`
    SELECT o.*, b.name as buyer_name, s.name as seller_name
    FROM orders o
    LEFT JOIN buyers b ON o.buyer_id = b.id
    LEFT JOIN sellers s ON o.seller_id = s.id
    ORDER BY o.date_time DESC
  `).all();
}

export function fetchOrdersByDateRange(startDate, endDate) {
  return db.prepare(`
    SELECT o.*, b.name as buyer_name, s.name as seller_name
    FROM orders o
    LEFT JOIN buyers b ON o.buyer_id = b.id
    LEFT JOIN sellers s ON o.seller_id = s.id
    WHERE o.date_time >= ? AND o.date_time <= ?
    ORDER BY o.date_time DESC
  `).all(startDate, endDate);
}

export function fetchWeekOrders(weekKey) {
  parseWeekKey(weekKey);
  return fetchOrders().filter((o) => isDateTimeInWeek(o.date_time, weekKey));
}

// --- Week-scoped order edits (app.db only; persisted to archives on sync/shutdown) ---
export function updateArchiveOrderForWeek(weekKey, orderId, orderData) {
  parseWeekKey(weekKey);
  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  assertOrderInWeek(existing, weekKey);

  const date_time = orderData.date_time ?? existing.date_time;
  if (!isDateTimeInWeek(date_time, weekKey)) {
    throw new Error(`Order date must fall in ${formatWeekLabel(weekKey)}`);
  }

  const buying_price = orderData.buying_price ?? existing.buying_price;
  const selling_price = orderData.selling_price ?? existing.selling_price;
  const quantity = orderData.quantity ?? existing.quantity;
  const profit = (selling_price - buying_price) * quantity;

  db.prepare(`
    UPDATE orders SET
      buyer_id = ?, seller_id = ?, buyer_site = ?, product = ?,
      buying_price = ?, selling_price = ?, quantity = ?, profit = ?,
      delivery_status = ?, date_time = ?
    WHERE id = ?
  `).run(
    orderData.buyer_id ?? existing.buyer_id,
    orderData.seller_id ?? existing.seller_id,
    orderData.buyer_site ?? existing.buyer_site ?? '',
    orderData.product ?? existing.product ?? '',
    buying_price,
    selling_price,
    quantity,
    profit,
    orderData.delivery_status ?? existing.delivery_status ?? 'Delivered',
    date_time,
    orderId
  );

  return fetchOrderWithNames(orderId);
}

export function updateArchiveOrderPaymentForWeek(weekKey, orderId, paidByBuyer, paidToSeller) {
  parseWeekKey(weekKey);
  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  assertOrderInWeek(existing, weekKey);
  updateOrderPayment(orderId, paidByBuyer, paidToSeller);
}

export function deleteArchiveOrderForWeek(weekKey, orderId) {
  parseWeekKey(weekKey);
  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  assertOrderInWeek(existing, weekKey);
  db.prepare('DELETE FROM orders WHERE id = ?').run(orderId);
}

export function deleteWeeklyDataForWeek(weekKey) {
  return deleteWeeklyData(db, weekKey);
}

export function deleteAllApplicationData() {
  return deleteAllData(db);
}

export function listArchives() {
  return listArchivesFromService(db);
}

export { getArchiveConsolidatedReport, getArchiveDirForUser };

export function getStorageMetadata() {
  const row = db.prepare('SELECT * FROM storage_metadata WHERE id = 1').get();
  return row || null;
}

export function getStorageInfoPayload() {
  return {
    metadata: getStorageMetadata(),
    archiveDir: getArchiveDirForUser(),
    archives: listArchives(db),
    weeksWithData: listWeeksWithData(db),
    currentWeekKey: getWeekKey()
  };
}

export function getLastBackupDate() {
  const meta = getStorageMetadata();
  return meta?.last_export_at || null;
}

export function syncWeeklyArchives() {
  checkpoint(true);
  const result = exportAppDbToWeeklyArchives(db);
  const buyers = db.prepare('SELECT COUNT(*) as c FROM buyers').get().c;
  const sellers = db.prepare('SELECT COUNT(*) as c FROM sellers').get().c;
  const orders = db.prepare('SELECT COUNT(*) as c FROM orders').get().c;
  db.prepare(`
    INSERT INTO storage_metadata (id, schema_version, last_export_at, buyers_count, sellers_count, orders_count)
    VALUES (1, 1, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      last_export_at = excluded.last_export_at,
      buyers_count = excluded.buyers_count,
      sellers_count = excluded.sellers_count,
      orders_count = excluded.orders_count
  `).run(new Date().toISOString(), buyers, sellers, orders);
  return result;
}
