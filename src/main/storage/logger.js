import { appendFileSync, existsSync, mkdirSync } from 'fs';
import { dirname } from 'path';
import { getLogsPath } from './paths.js';

let logFilePath = null;

function ensureLogFile() {
  if (!logFilePath) {
    logFilePath = getLogsPath();
  }
  const dir = dirname(logFilePath);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

function formatMessage(level, message, meta) {
  const ts = new Date().toISOString();
  const extra = meta ? ` ${JSON.stringify(meta)}` : '';
  return `[${ts}] [${level}] ${message}${extra}\n`;
}

export function logInfo(message, meta) {
  ensureLogFile();
  const line = formatMessage('INFO', message, meta);
  console.log(line.trim());
  appendFileSync(logFilePath, line, 'utf8');
}

export function logWarn(message, meta) {
  ensureLogFile();
  const line = formatMessage('WARN', message, meta);
  console.warn(line.trim());
  appendFileSync(logFilePath, line, 'utf8');
}

export function logError(message, meta) {
  ensureLogFile();
  const line = formatMessage('ERROR', message, meta);
  console.error(line.trim());
  appendFileSync(logFilePath, line, 'utf8');
}
