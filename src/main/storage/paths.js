import { app } from 'electron';
import { join } from 'path';

export const APP_DB_NAME = 'app.db';
export const ARCHIVE_DIR_NAME = 'archives';
export const LEGACY_DB_NAME = 'construction_orders.db';

export function getStorageRoot() {
  return app.getPath('userData');
}

export function getAppDbPath() {
  return join(getStorageRoot(), APP_DB_NAME);
}

export function getArchiveDir() {
  return join(getStorageRoot(), ARCHIVE_DIR_NAME);
}

export function getArchiveDbPath(weekKey) {
  return join(getArchiveDir(), `${weekKey}.db`);
}

export function getLegacyDbPath() {
  return join(getStorageRoot(), LEGACY_DB_NAME);
}

export function getLogsPath() {
  return join(getStorageRoot(), 'storage.log');
}
