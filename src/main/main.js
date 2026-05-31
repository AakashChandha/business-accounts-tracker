import { app, BrowserWindow } from 'electron';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { initDatabase, shutdownStorage } from './database.js';
import { setupIPC } from './ipc-handlers.js';
import { logInfo, logError } from './storage/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

let mainWindow;
let isQuitting = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  if (process.env.NODE_ENV === 'development' || !app.isPackaged) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(join(__dirname, '../../dist/renderer/index.html'));
  }
}

async function performGracefulShutdown() {
  logInfo('Application graceful shutdown');
  const result = await shutdownStorage();
  if (!result.success) {
    logError('Archive export on shutdown failed; app.db preserved', { error: result.error });
  }
  return result;
}

app.whenReady().then(async () => {
  try {
    await initDatabase();
    setupIPC();
    createWindow();
  } catch (error) {
    logError('Failed to initialize application', { error: error.message });
    console.error('Failed to initialize application:', error);
    createWindow();
    if (mainWindow) {
      mainWindow.webContents.once('did-finish-load', () => {
        mainWindow.webContents.executeJavaScript(`
          alert('Database initialization failed: ${error.message.replace(/'/g, "\\'")}. Please restart the application.');
        `);
      });
    }
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('before-quit', (event) => {
  if (isQuitting) return;
  event.preventDefault();
  isQuitting = true;
  performGracefulShutdown()
    .finally(() => {
      app.exit(0);
    });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
