export const SCHEMA_VERSION = 1;

export const CREATE_TABLES_SQL = `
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

  CREATE TABLE IF NOT EXISTS storage_metadata (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    schema_version INTEGER NOT NULL DEFAULT 1,
    last_export_at TEXT,
    buyers_count INTEGER DEFAULT 0,
    sellers_count INTEGER DEFAULT 0,
    orders_count INTEGER DEFAULT 0
  );
`;

export function applyMigrations(db) {
  try {
    db.exec('ALTER TABLE orders ADD COLUMN product TEXT');
  } catch {
    // column exists
  }
  try {
    db.exec('ALTER TABLE orders ADD COLUMN paid_by_buyer INTEGER DEFAULT 0');
  } catch {
    // column exists
  }
  try {
    db.exec('ALTER TABLE orders ADD COLUMN paid_to_seller INTEGER DEFAULT 0');
  } catch {
    // column exists
  }
}

export function initSchema(db) {
  db.exec(CREATE_TABLES_SQL);
  applyMigrations(db);
  db.prepare(
    `INSERT OR IGNORE INTO storage_metadata (id, schema_version) VALUES (1, ?)`
  ).run(SCHEMA_VERSION);
}

export function configureDatabasePragmas(db) {
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
}
