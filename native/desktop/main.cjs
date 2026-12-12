const { app, BrowserWindow, Menu, protocol, net, shell } = require('electron');
const { resolve, join } = require('node:path');
const { pathToFileURL } = require('node:url');
const assets = require('../../web-assets.json');

const scheme = 'cell-practice';
const home = scheme + '://app/index.html';
const webRoot = resolve(__dirname, '../../build-web');
const files = new Set(assets);

protocol.registerSchemesAsPrivileged([{
  scheme, privileges: { standard: true, secure: true, supportFetchAPI: true }
}]);
app.setName('细胞练习室');

function openExternal(rawUrl) {
  try {
    const url = new URL(rawUrl);
    if (url.protocol === 'https:') void shell.openExternal(url.toString());
  } catch {
    // Only well-formed HTTPS links can be opened in the system browser.
  }
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1280, height: 850, minWidth: 390, minHeight: 600,
    title: '细胞练习室', backgroundColor: '#f7f6fb',
    icon: join(webRoot, 'icon-512.png'),
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  });
  window.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: 'deny' };
  });
  window.webContents.on('will-navigate', (event, url) => {
    if (url !== home) {
      event.preventDefault();
      openExternal(url);
    }
  });
  void window.loadURL(home);
}

app.whenReady().then(() => {
  protocol.handle(scheme, async request => {
    const url = new URL(request.url);
    const file = url.pathname.slice(1);
    if (request.method !== 'GET' || url.host !== 'app' || !files.has(file)) return new Response(null, { status: 404 });
    return net.fetch(pathToFileURL(join(webRoot, file)).href);
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
    { label: '编辑', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: '窗口', submenu: [{ role: 'minimize' }, { role: 'togglefullscreen' }, { role: 'close' }] }
  ]));
  createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
