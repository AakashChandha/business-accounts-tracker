import Database from 'better-sqlite3';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  unlinkSync,
  renameSync,
  copyFileSync
} from 'fs';
import {
  getAppDbPath,
  getArchiveDir,
  getArchiveDbPath,
  getLegacyDbPath
} from './paths.js';
import {
  initSchema,
  configureDatabasePragmas,
  SCHEMA_VERSION
} from './schema.js';
import {
  getWeekKey,
  getWeekKeyFromDateTime,
  compareWeekKeys,
  parseWeekKey,
  formatWeekLabel,
  isDateTimeInWeek,
  getWeekDateRange
} from './week-utils.js';
import { logInfo, logWarn, logError } from './logger.js';

const ARCHIVE_FILE_PATTERN = /^(\d{4}_W\d{2})\.db$/;

export function ensureArchiveDir() {
  const dir = getArchiveDir();
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    logInfo('Created archive directory', { dir });
  }
  return dir;
}

export function listArchiveWeekKeys() {
  ensureArchiveDir();
  const files = readdirSync(getArchiveDir());
  return files
    .map((f) => {
      const m = ARCHIVE_FILE_PATTERN.exec(f);
      return m ? m[1] : null;
    })
    .filter(Boolean)
    .sort(compareWeekKeys);
}

export function getLatestArchiveWeekKey() {
  const keys = listArchiveWeekKeys();
  return keys.length ? keys[keys.length - 1] : null;
}

function openDb(path, { readonly = false } = {}) {
  const db = new Database(path, { readonly });
  configureDatabasePragmas(db);
  if (!readonly) {
    initSchema(db);
  }
  return db;
}

function deleteDbSidecars(dbPath) {
  for (const suffix of ['-wal', '-shm']) {
    const p = `${dbPath}${suffix}`;
    if (existsSync(p)) unlinkSync(p);
  }
}

function writeToTempThenRename(tempPath, finalPath) {
  if (existsSync(finalPath)) {
    unlinkSync(finalPath);
  }
  renameSync(tempPath, finalPath);
}

function upsertBuyers(targetDb, buyers) {
  const stmt = targetDb.prepare(`
    INSERT OR REPLACE INTO buyers (id, name, sites, contact)
    VALUES (@id, @name, @sites, @contact)
  `);
  const insertMany = targetDb.transaction((rows) => {
    for (const row of rows) stmt.run(row);
  });
  insertMany(buyers);
}

function upsertSellers(targetDb, sellers) {
  const stmt = targetDb.prepare(`
    INSERT OR REPLACE INTO sellers (id, name, vehicles, contact)
    VALUES (@id, @name, @vehicles, @contact)
  `);
  const insertMany = targetDb.transaction((rows) => {
    for (const row of rows) stmt.run(row);
  });
  insertMany(sellers);
}

function upsertOrders(targetDb, orders) {
  const stmt = targetDb.prepare(`
    INSERT OR REPLACE INTO orders (
      id, buyer_id, seller_id, buyer_site, product,
      buying_price, selling_price, quantity, profit,
      delivery_status, paid_by_buyer, paid_to_seller, date_time
    ) VALUES (
      @id, @buyer_id, @seller_id, @buyer_site, @product,
      @buying_price, @selling_price, @quantity, @profit,
      @delivery_status, @paid_by_buyer, @paid_to_seller, @date_time
    )
  `);
  const insertMany = targetDb.transaction((rows) => {
    for (const row of rows) {
      stmt.run(normalizeOrderRow(row));
    }
  });
  insertMany(orders);
}

function normalizeOrderRow(row) {
  return {
    ...row,
    buyer_site: row.buyer_site || '',
    product: row.product || '',
    delivery_status: row.delivery_status || 'Delivered',
    paid_by_buyer: row.paid_by_buyer ? 1 : 0,
    paid_to_seller: row.paid_to_seller ? 1 : 0
  };
}

function updateArchiveMetadata(archiveDb, counts) {
  archiveDb.prepare(`
    INSERT INTO storage_metadata (id, schema_version, last_export_at, buyers_count, sellers_count, orders_count)
    VALUES (1, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      schema_version = excluded.schema_version,
      last_export_at = excluded.last_export_at,
      buyers_count = excluded.buyers_count,
      sellers_count = excluded.sellers_count,
      orders_count = excluded.orders_count
  `).run(
    SCHEMA_VERSION,
    new Date().toISOString(),
    counts.buyers,
    counts.sellers,
    counts.orders
  );
}

function countTable(db, table) {
  return db.prepare(`SELECT COUNT(*) as c FROM ${table}`).get().c;
}

function refreshArchiveMetadata(archiveDb) {
  updateArchiveMetadata(archiveDb, {
    buyers: countTable(archiveDb, 'buyers'),
    sellers: countTable(archiveDb, 'sellers'),
    orders: countTable(archiveDb, 'orders')
  });
}

function validateArchiveFile(archivePath, expected) {
  const archiveDb = openDb(archivePath, { readonly: true });
  try {
    const buyers = countTable(archiveDb, 'buyers');
    const sellers = countTable(archiveDb, 'sellers');
    const orders = countTable(archiveDb, 'orders');
    const meta = archiveDb.prepare('SELECT * FROM storage_metadata WHERE id = 1').get();

    if (buyers < expected.buyers || sellers < expected.sellers) {
      throw new Error(
        `Archive validation failed for ${archivePath}: master data mismatch`
      );
    }
    if (orders < expected.orders) {
      throw new Error(
        `Archive validation failed for ${archivePath}: expected at least ${expected.orders} orders, got ${orders}`
      );
    }
    if (!meta?.last_export_at) {
      throw new Error(`Archive validation failed: missing export metadata in ${archivePath}`);
    }
    return { buyers, sellers, orders, last_export_at: meta.last_export_at };
  } finally {
    archiveDb.close();
  }
}

/** Open weekly archive for read/write (creates file if missing). */
export function openArchiveWritable(weekKey) {
  parseWeekKey(weekKey);
  ensureArchiveDir();
  const path = getArchiveDbPath(weekKey);
  const db = openDb(path);
  return { db, path };
}

/** Ensure archive has current master data from app.db before order writes. */
function syncMasterDataToArchive(archiveDb, appDb) {
  const buyers = appDb.prepare('SELECT * FROM buyers').all();
  const sellers = appDb.prepare('SELECT * FROM sellers').all();
  upsertBuyers(archiveDb, buyers);
  upsertSellers(archiveDb, sellers);
}

function upsertOrderInDb(targetDb, order) {
  targetDb.prepare(`
    INSERT OR REPLACE INTO orders (
      id, buyer_id, seller_id, buyer_site, product,
      buying_price, selling_price, quantity, profit,
      delivery_status, paid_by_buyer, paid_to_seller, date_time
    ) VALUES (
      @id, @buyer_id, @seller_id, @buyer_site, @product,
      @buying_price, @selling_price, @quantity, @profit,
      @delivery_status, @paid_by_buyer, @paid_to_seller, @date_time
    )
  `).run(normalizeOrderRow(order));
}

function deleteOrderFromDb(targetDb, orderId) {
  targetDb.prepare('DELETE FROM orders WHERE id = ?').run(orderId);
}

function getOrderRow(db, orderId) {
  return db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
}

function buildOrderRecord(orderData, orderId = null) {
  const {
    buyer_id, seller_id, buyer_site, product,
    buying_price, selling_price, quantity,
    delivery_status, paid_by_buyer, paid_to_seller, date_time
  } = orderData;
  const profit = (selling_price - buying_price) * quantity;
  const record = {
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
    date_time: date_time || new Date().toISOString()
  };
  if (orderId != null) record.id = orderId;
  return record;
}

function assertOrderInWeek(dateTime, weekKey) {
  if (!isDateTimeInWeek(dateTime, weekKey)) {
    throw new Error(
      `Order date must fall in ${formatWeekLabel(weekKey)}. Change the date or select a different week.`
    );
  }
}

/**
 * Dual-write: mutate weekly archive and mirror the same change in app.db.
 */
export function createArchiveOrder(appDb, weekKey, orderData) {
  const date_time = orderData.date_time || new Date().toISOString();
  assertOrderInWeek(date_time, weekKey);

  const record = buildOrderRecord({ ...orderData, date_time });
  const { db: archiveDb } = openArchiveWritable(weekKey);

  try {
    const tx = archiveDb.transaction(() => {
      syncMasterDataToArchive(archiveDb, appDb);
      const result = archiveDb.prepare(`
        INSERT INTO orders (
          buyer_id, seller_id, buyer_site, product,
          buying_price, selling_price, quantity, profit,
          delivery_status, paid_by_buyer, paid_to_seller, date_time
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        record.buyer_id, record.seller_id, record.buyer_site, record.product,
        record.buying_price, record.selling_price, record.quantity, record.profit,
        record.delivery_status, record.paid_by_buyer, record.paid_to_seller, record.date_time
      );
      record.id = result.lastInsertRowid;
      upsertOrderInDb(appDb, record);
      refreshArchiveMetadata(archiveDb);
    });
    tx();
    logInfo('Created order in archive (synced to app.db)', { weekKey, orderId: record.id });
    return record;
  } finally {
    archiveDb.close();
  }
}

export function updateArchiveOrder(appDb, weekKey, orderId, orderData) {
  const existing = getOrderRow(appDb, orderId);
  if (!existing) {
    throw new Error(`Order ${orderId} not found`);
  }

  const date_time = orderData.date_time ?? existing.date_time;
  assertOrderInWeek(date_time, weekKey);

  const record = buildOrderRecord(
    {
      buyer_id: orderData.buyer_id ?? existing.buyer_id,
      seller_id: orderData.seller_id ?? existing.seller_id,
      buyer_site: orderData.buyer_site ?? existing.buyer_site,
      product: orderData.product ?? existing.product,
      buying_price: orderData.buying_price ?? existing.buying_price,
      selling_price: orderData.selling_price ?? existing.selling_price,
      quantity: orderData.quantity ?? existing.quantity,
      delivery_status: orderData.delivery_status ?? existing.delivery_status,
      paid_by_buyer: orderData.paid_by_buyer ?? existing.paid_by_buyer,
      paid_to_seller: orderData.paid_to_seller ?? existing.paid_to_seller,
      date_time
    },
    orderId
  );

  upsertOrderInDb(appDb, record);

  const archivePath = getArchiveDbPath(weekKey);
  if (!existsSync(archivePath)) {
    logInfo('Updated order in app.db (no archive file yet)', { weekKey, orderId });
    return record;
  }

  const { db: archiveDb } = openArchiveWritable(weekKey);
  try {
    const tx = archiveDb.transaction(() => {
      syncMasterDataToArchive(archiveDb, appDb);
      upsertOrderInDb(archiveDb, record);
      refreshArchiveMetadata(archiveDb);
    });
    tx();
    logInfo('Updated archive order (synced to app.db)', { weekKey, orderId });
    return record;
  } finally {
    archiveDb.close();
  }
}

export function updateArchiveOrderPayment(appDb, weekKey, orderId, paidByBuyer, paidToSeller) {
  const existing = getOrderRow(appDb, orderId);
  if (!existing) {
    throw new Error(`Order ${orderId} not found`);
  }
  if (!isDateTimeInWeek(existing.date_time, weekKey)) {
    throw new Error(`Order ${orderId} does not belong to ${formatWeekLabel(weekKey)}`);
  }

  appDb.prepare(
    'UPDATE orders SET paid_by_buyer = ?, paid_to_seller = ? WHERE id = ?'
  ).run(paidByBuyer ? 1 : 0, paidToSeller ? 1 : 0, orderId);

  const archivePath = getArchiveDbPath(weekKey);
  if (!existsSync(archivePath)) {
    logInfo('Updated order payment in app.db (no archive file yet)', { weekKey, orderId });
    return;
  }

  const { db: archiveDb } = openArchiveWritable(weekKey);
  try {
    const tx = archiveDb.transaction(() => {
      archiveDb.prepare(
        'UPDATE orders SET paid_by_buyer = ?, paid_to_seller = ? WHERE id = ?'
      ).run(paidByBuyer ? 1 : 0, paidToSeller ? 1 : 0, orderId);
      refreshArchiveMetadata(archiveDb);
    });
    tx();
    logInfo('Updated archive order payment (synced to app.db)', { weekKey, orderId });
  } finally {
    archiveDb.close();
  }
}

export function deleteArchiveOrder(appDb, weekKey, orderId) {
  const existing = getOrderRow(appDb, orderId);
  if (!existing) {
    throw new Error(`Order ${orderId} not found`);
  }
  if (!isDateTimeInWeek(existing.date_time, weekKey)) {
    throw new Error(`Order ${orderId} does not belong to ${formatWeekLabel(weekKey)}`);
  }

  const archivePath = getArchiveDbPath(weekKey);
  if (!existsSync(archivePath)) {
    deleteOrderFromDb(appDb, orderId);
    logInfo('Deleted order from app.db (no archive file yet)', { weekKey, orderId });
    return;
  }

  const { db: archiveDb } = openArchiveWritable(weekKey);
  try {
    const tx = archiveDb.transaction(() => {
      deleteOrderFromDb(archiveDb, orderId);
      deleteOrderFromDb(appDb, orderId);
      refreshArchiveMetadata(archiveDb);
    });
    tx();

    const remaining = countTable(archiveDb, 'orders');
    archiveDb.close();

    if (remaining === 0) {
      removeArchiveFile(weekKey);
      logInfo('Removed empty weekly archive after last order deleted', { weekKey });
    } else {
      logInfo('Deleted archive order (synced to app.db)', { weekKey, orderId });
    }
  } catch (err) {
    archiveDb.close();
    throw err;
  }
}

export function fetchArchiveBuyers(weekKey) {
  const path = getArchiveDbPath(weekKey);
  if (!existsSync(path)) return [];
  const db = openDb(path, { readonly: true });
  try {
    return db.prepare('SELECT * FROM buyers ORDER BY name').all();
  } finally {
    db.close();
  }
}

export function fetchArchiveSellers(weekKey) {
  const path = getArchiveDbPath(weekKey);
  if (!existsSync(path)) return [];
  const db = openDb(path, { readonly: true });
  try {
    return db.prepare('SELECT * FROM sellers ORDER BY name').all();
  } finally {
    db.close();
  }
}

function removeArchiveFile(weekKey) {
  const path = getArchiveDbPath(weekKey);
  if (existsSync(path)) {
    unlinkSync(path);
    deleteDbSidecars(path);
    logInfo('Deleted archive file', { weekKey, path });
  }
}

/** Delete one week's archive file and all orders for that ISO week in app.db. */
export function deleteWeeklyData(appDb, weekKey) {
  parseWeekKey(weekKey);
  logInfo('Deleting weekly data', { weekKey });

  const orders = appDb.prepare('SELECT id, date_time FROM orders').all();
  const idsToRemove = orders
    .filter((o) => isDateTimeInWeek(o.date_time, weekKey))
    .map((o) => o.id);

  const tx = appDb.transaction(() => {
    for (const id of idsToRemove) {
      appDb.prepare('DELETE FROM orders WHERE id = ?').run(id);
    }
  });
  tx();

  removeArchiveFile(weekKey);

  const buyers = countTable(appDb, 'buyers');
  const sellers = countTable(appDb, 'sellers');
  const orderCount = countTable(appDb, 'orders');
  appDb.prepare(`
    INSERT INTO storage_metadata (id, schema_version, last_export_at, buyers_count, sellers_count, orders_count)
    VALUES (1, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      last_export_at = excluded.last_export_at,
      buyers_count = excluded.buyers_count,
      sellers_count = excluded.sellers_count,
      orders_count = excluded.orders_count
  `).run(SCHEMA_VERSION, new Date().toISOString(), buyers, sellers, orderCount);

  logInfo('Weekly data deleted', { weekKey, ordersRemoved: idsToRemove.length });
  return { weekKey, ordersRemoved: idsToRemove.length };
}

/** Delete all archives and clear app.db — clean slate. */
export function deleteAllData(appDb) {
  logWarn('Deleting all application data');

  const tx = appDb.transaction(() => {
    appDb.prepare('DELETE FROM orders').run();
    appDb.prepare('DELETE FROM buyers').run();
    appDb.prepare('DELETE FROM sellers').run();
    appDb.prepare('DELETE FROM storage_metadata').run();
  });
  tx();

  ensureArchiveDir();
  for (const weekKey of listArchiveWeekKeys()) {
    removeArchiveFile(weekKey);
  }

  logInfo('All data deleted — clean slate');
  return { success: true };
}

export function exportAppDbToWeeklyArchives(appDb) {
  ensureArchiveDir();
  const currentWeekKey = getWeekKey();
  logInfo('Starting weekly archive export', { currentWeekKey });

  const buyers = appDb.prepare('SELECT * FROM buyers').all();
  const sellers = appDb.prepare('SELECT * FROM sellers').all();
  const orders = appDb.prepare('SELECT * FROM orders').all();

  const ordersByWeek = new Map();
  for (const order of orders) {
    const weekKey = getWeekKeyFromDateTime(order.date_time);
    if (!ordersByWeek.has(weekKey)) {
      ordersByWeek.set(weekKey, []);
    }
    ordersByWeek.get(weekKey).push(order);
  }

  const touchedWeeks = new Set([currentWeekKey, ...ordersByWeek.keys()]);
  const exportResults = [];

  for (const weekKey of [...touchedWeeks].sort(compareWeekKeys)) {
    const finalPath = getArchiveDbPath(weekKey);
    const tempPath = `${finalPath}.tmp`;
    if (existsSync(tempPath)) {
      unlinkSync(tempPath);
    }

    const weekOrders = ordersByWeek.get(weekKey) || [];
    let archiveDb = openDb(tempPath);

    try {
      const exportTx = archiveDb.transaction(() => {
        upsertBuyers(archiveDb, buyers);
        upsertSellers(archiveDb, sellers);
        upsertOrders(archiveDb, weekOrders);
        updateArchiveMetadata(archiveDb, {
          buyers: buyers.length,
          sellers: sellers.length,
          orders: weekOrders.length
        });
      });
      exportTx();

      archiveDb.pragma('wal_checkpoint(TRUNCATE)');
      archiveDb.close();
      archiveDb = null;

      const validation = validateArchiveFile(tempPath, {
        buyers: buyers.length,
        sellers: sellers.length,
        orders: weekOrders.length
      });

      writeToTempThenRename(tempPath, finalPath);
      exportResults.push({ weekKey, path: finalPath, ...validation });
      logInfo('Weekly archive written', { weekKey, orders: weekOrders.length });
    } catch (err) {
      try {
        archiveDb?.close();
      } catch {
        // ignore
      }
      if (existsSync(tempPath)) {
        unlinkSync(tempPath);
      }
      logError('Weekly archive export failed', { weekKey, error: err.message });
      throw err;
    }
  }

  logInfo('Weekly archive export completed', {
    archives: exportResults.length,
    totalOrders: orders.length
  });

  return { currentWeekKey, exportResults, totalOrders: orders.length };
}

export function importArchivesIntoAppDb(appDb) {
  const weekKeys = listArchiveWeekKeys();
  if (!weekKeys.length) {
    logInfo('No archives found to import');
    return { imported: false };
  }

  const latestWeekKey = weekKeys[weekKeys.length - 1];
  logInfo('Importing archives into app.db', { latestWeekKey, archiveCount: weekKeys.length });

  const latestPath = getArchiveDbPath(latestWeekKey);
  appDb.prepare('ATTACH DATABASE ? AS latest_src').run(latestPath);
  const buyers = appDb.prepare('SELECT * FROM latest_src.buyers').all();
  const sellers = appDb.prepare('SELECT * FROM latest_src.sellers').all();
  appDb.exec('DETACH DATABASE latest_src');

  const ordersById = new Map();
  for (const weekKey of weekKeys) {
    const archivePath = getArchiveDbPath(weekKey);
    appDb.prepare('ATTACH DATABASE ? AS week_src').run(archivePath);
    const weekOrders = appDb.prepare('SELECT * FROM week_src.orders').all();
    appDb.exec('DETACH DATABASE week_src');
    for (const order of weekOrders) {
      ordersById.set(order.id, order);
    }
    logInfo('Loaded orders from archive', { weekKey, count: weekOrders.length });
  }

  const importTx = appDb.transaction(() => {
    appDb.prepare('DELETE FROM buyers').run();
    appDb.prepare('DELETE FROM sellers').run();
    appDb.prepare('DELETE FROM orders').run();
    upsertBuyers(appDb, buyers);
    upsertSellers(appDb, sellers);
    upsertOrders(appDb, [...ordersById.values()]);
    appDb.prepare(`
      INSERT INTO storage_metadata (id, schema_version, last_export_at, buyers_count, sellers_count, orders_count)
      VALUES (1, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        last_export_at = excluded.last_export_at,
        buyers_count = excluded.buyers_count,
        sellers_count = excluded.sellers_count,
        orders_count = excluded.orders_count
    `).run(
      SCHEMA_VERSION,
      new Date().toISOString(),
      buyers.length,
      sellers.length,
      ordersById.size
    );
  });
  importTx();

  logInfo('Archive import completed', {
    buyers: buyers.length,
    sellers: sellers.length,
    orders: ordersById.size
  });

  return {
    imported: true,
    latestWeekKey,
    buyers: buyers.length,
    sellers: sellers.length,
    orders: ordersById.size
  };
}

export function deleteAppDbFile() {
  const appPath = getAppDbPath();
  if (existsSync(appPath)) {
    unlinkSync(appPath);
    logInfo('Deleted app.db after successful archive export');
  }
  deleteDbSidecars(appPath);
}

export function migrateLegacyDatabaseIfNeeded() {
  const legacyPath = getLegacyDbPath();
  const appPath = getAppDbPath();
  const hasArchives = listArchiveWeekKeys().length > 0;

  if (!existsSync(legacyPath)) {
    return { migrated: false };
  }
  if (existsSync(appPath) || hasArchives) {
    logInfo('Legacy database present but app.db or archives already exist; skipping auto-migration');
    return { migrated: false, skipped: true };
  }

  logInfo('Migrating legacy construction_orders.db to app.db');
  copyFileSync(legacyPath, appPath);
  const appDb = openDb(appPath);
  try {
    initSchema(appDb);
    applyLegacyBackupMetadata(appDb);
    exportAppDbToWeeklyArchives(appDb);
    logInfo('Legacy migration completed; weekly archive created');
    return { migrated: true };
  } finally {
    appDb.close();
  }
}

function applyLegacyBackupMetadata(appDb) {
  try {
    const row = appDb.prepare('SELECT last_backup_date FROM backup_metadata ORDER BY id DESC LIMIT 1').get();
    if (row?.last_backup_date) {
      logInfo('Legacy backup_metadata found', { last_backup_date: row.last_backup_date });
    }
  } catch {
    // legacy table may not exist
  }
}

export function listArchives(appDb = null) {
  ensureArchiveDir();
  const weekOrderCounts = new Map();
  const buyerCount = appDb ? countTable(appDb, 'buyers') : 0;
  const sellerCount = appDb ? countTable(appDb, 'sellers') : 0;
  const meta = appDb
    ? appDb.prepare('SELECT last_export_at FROM storage_metadata WHERE id = 1').get()
    : null;

  if (appDb) {
    for (const row of appDb.prepare('SELECT date_time FROM orders').all()) {
      const weekKey = getWeekKeyFromDateTime(row.date_time);
      weekOrderCounts.set(weekKey, (weekOrderCounts.get(weekKey) || 0) + 1);
    }
  }

  const weekKeys = new Set([...listArchiveWeekKeys(), ...weekOrderCounts.keys()]);
  weekKeys.add(getWeekKey());

  return [...weekKeys]
    .sort(compareWeekKeys)
    .map((weekKey) => ({
      weekKey,
      label: formatWeekLabel(weekKey),
      path: getArchiveDbPath(weekKey),
      buyers_count: buyerCount,
      sellers_count: sellerCount,
      orders_count: weekOrderCounts.get(weekKey) || 0,
      last_export_at: meta?.last_export_at || null,
      hasArchiveFile: existsSync(getArchiveDbPath(weekKey))
    }));
}

/** All ISO weeks that have orders in app.db and/or an archive file. */
export function listWeeksWithData(appDb) {
  const weekOrderCounts = new Map();

  for (const weekKey of listArchiveWeekKeys()) {
    weekOrderCounts.set(weekKey, 0);
  }

  const orders = appDb.prepare('SELECT date_time FROM orders').all();
  for (const order of orders) {
    const weekKey = getWeekKeyFromDateTime(order.date_time);
    weekOrderCounts.set(weekKey, (weekOrderCounts.get(weekKey) || 0) + 1);
  }

  weekOrderCounts.set(getWeekKey(), weekOrderCounts.get(getWeekKey()) || 0);

  return [...weekOrderCounts.keys()]
    .sort(compareWeekKeys)
    .map((weekKey) => ({
      weekKey,
      label: formatWeekLabel(weekKey),
      orders_count: weekOrderCounts.get(weekKey) || 0,
      hasArchiveFile: existsSync(getArchiveDbPath(weekKey))
    }));
}

export function openArchiveReadOnly(weekKey) {
  parseWeekKey(weekKey);
  const path = getArchiveDbPath(weekKey);
  if (!existsSync(path)) {
    throw new Error(`Archive not found: ${weekKey}`);
  }
  return openDb(path, { readonly: true });
}

export function fetchArchiveOrders(weekKey, startDate, endDate) {
  const path = getArchiveDbPath(weekKey);
  if (!existsSync(path)) return [];

  const db = openArchiveReadOnly(weekKey);
  try {
    let sql = `
      SELECT o.*, b.name as buyer_name, s.name as seller_name
      FROM orders o
      LEFT JOIN buyers b ON o.buyer_id = b.id
      LEFT JOIN sellers s ON o.seller_id = s.id
    `;
    const params = [];
    if (startDate && endDate) {
      sql += ' WHERE o.date_time >= ? AND o.date_time <= ?';
      params.push(startDate, endDate);
    }
    sql += ' ORDER BY o.date_time DESC';
    return db.prepare(sql).all(...params);
  } finally {
    db.close();
  }
}

export function getArchiveConsolidatedReport(weekKey, startDate, endDate) {
  parseWeekKey(weekKey);
  const { start, end } = getWeekDateRange(weekKey);
  const rangeStart = startDate && startDate > start ? startDate : start;
  const rangeEnd = endDate && endDate < end ? endDate : end;

  const path = getArchiveDbPath(weekKey);
  if (!existsSync(path)) {
    return {
      total_bought: 0, total_sold: 0, total_to_pay: 0, total_to_receive: 0, total_profit: 0
    };
  }

  const archiveDb = openArchiveReadOnly(weekKey);
  try {
    const stmt = archiveDb.prepare(`
      SELECT
        SUM(buying_price * quantity) as total_bought,
        SUM(selling_price * quantity) as total_sold,
        SUM(CASE WHEN paid_to_seller = 0 THEN buying_price * quantity ELSE 0 END) as total_to_pay,
        SUM(CASE WHEN paid_by_buyer = 0 THEN selling_price * quantity ELSE 0 END) as total_to_receive,
        SUM(profit) as total_profit
      FROM orders
      WHERE date_time >= ? AND date_time <= ?
    `);
    const result = stmt.get(rangeStart, rangeEnd);
    return {
      total_bought: result.total_bought || 0,
      total_sold: result.total_sold || 0,
      total_to_pay: result.total_to_pay || 0,
      total_to_receive: result.total_to_receive || 0,
      total_profit: result.total_profit || 0
    };
  } finally {
    archiveDb.close();
  }
}

export function getArchiveDirForUser() {
  return getArchiveDir();
}
