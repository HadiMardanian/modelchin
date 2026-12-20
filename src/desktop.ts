import { app, BrowserWindow, dialog, shell } from 'electron';
import type { INestApplication } from '@nestjs/common';
import { startServer } from './main.js';
import { downloadLinks } from './downloads.js';

let server: INestApplication | undefined;
let serverUrl: string;

function createWindow() {
  const window = new BrowserWindow({
    width: 860,
    height: 900,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    title: 'مدیریت ارائه‌دهندگان OpenCode',
    autoHideMenuBar: true,
    backgroundColor: '#f5f7fb',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });
  const downloads = downloadLinks(process.platform, process.arch);
  const allowedExternalUrls = new Set([downloads.opencode.url, downloads.codex.url, 'https://opencode.ai/download']);
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (allowedExternalUrls.has(url)) void shell.openExternal(url).catch(() => dialog.showErrorBox('خطا', 'باز کردن لینک دانلود ناموفق بود.'));
    return { action: 'deny' };
  });
  window.webContents.on('will-navigate', (event, url) => {
    if (new URL(url).origin !== serverUrl) event.preventDefault();
  });
  void window.loadURL(serverUrl);
}

app.whenReady().then(async () => {
  try {
    server = await startServer();
    serverUrl = await server.getUrl();
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  } catch (error) {
    dialog.showErrorBox('خطا در اجرای برنامه', error instanceof Error ? error.message : String(error));
    app.quit();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (server) void server.close();
});
