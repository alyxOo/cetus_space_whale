// The desktop app: one window that shows the game from the files inside of the app. The page gets no more rights than on the web.
import { app, BrowserWindow, ipcMain, Menu, net, protocol, screen, session, shell } from 'electron';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const HOME = 'cetus://game/';
const WEB = app.isPackaged ? path.join(process.resourcesPath, 'web') : path.join(import.meta.dirname, '../web');
const ALLOWED = new Set(['fullscreen', 'screen-wake-lock', 'clipboard-sanitized-write', 'fileSystem']);
const RULES = "default-src 'self' 'unsafe-inline' data: blob:; object-src 'none'; frame-src 'none'";
const NIGHT = '#0b0424'; // the colour of the page before anything is painted

protocol.registerSchemesAsPrivileged([{ scheme: 'cetus', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

/** gives a file of the game to the page, and nothing that lies outside of its folder */
async function answer(request) {
  const wanted = decodeURIComponent(new URL(request.url).pathname);
  const file = path.join(WEB, wanted === '/' ? 'index.html' : wanted);
  if (!file.startsWith(WEB + path.sep)) return new Response('', { status: 403 });
  try {
    const response = await net.fetch(pathToFileURL(file).toString());
    const headers = new Headers(response.headers);
    headers.set('Content-Security-Policy', RULES);
    return new Response(response.body, { status: response.status, headers });
  } catch {
    return new Response('', { status: 404 });
  }
}

/* ---- the window comes back the way it was left ---- */
const memory = path.join(app.getPath('userData'), 'window.json');
function readPlace() {
  try {
    const { bounds, isMaximized, isFullScreen } = JSON.parse(readFileSync(memory, 'utf8'));
    const { x, y, width, height } = screen.getDisplayMatching(bounds).workArea; // the screen it was on may be gone
    const isVisible = bounds.x < x + width && bounds.x + bounds.width > x && bounds.y < y + height && bounds.y + bounds.height > y;
    if (isVisible) return { bounds, isMaximized, isFullScreen };
  } catch {
    /* the first time, or somebody has changed the file */
  }
  return { bounds: { width: 1280, height: 800 }, isMaximized: true, isFullScreen: false };
}
function keepPlace(win) {
  const place = { bounds: win.getNormalBounds(), isMaximized: win.isMaximized(), isFullScreen: win.isFullScreen() };
  writeFileSync(memory, JSON.stringify(place));
}

/** The page itself fills the screen, as with the key F in the game, so that the window, the key and the setting always say the same */
const TURN = 'document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()';
const turnFullScreen = (win) => win.webContents.executeJavaScript(TURN, true).catch(() => {});

function openWindow() {
  const { bounds, isMaximized, isFullScreen } = readPlace();
  const win = new BrowserWindow({
    ...bounds,
    minWidth: 480,
    minHeight: 360,
    backgroundColor: NIGHT,
    fullscreen: isFullScreen,
    show: false,
    webPreferences: {
      preload: path.join(import.meta.dirname, 'preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      spellcheck: false,
    },
  });
  if (isMaximized) win.maximize();
  if (isFullScreen) win.webContents.once('did-finish-load', () => turnFullScreen(win));
  win.on('leave-html-full-screen', () => win.setFullScreen(false)); // it would stay, if it was opened that way
  win.once('ready-to-show', () => win.show());
  win.on('close', () => keepPlace(win));
  // links lead to the browser, and the window never shows anything but the game
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => url.startsWith(HOME) || event.preventDefault());
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11' && !input.isAutoRepeat) turnFullScreen(win);
  });
  win.loadURL(HOME);
}

function start() {
  protocol.handle('cetus', answer);
  session.defaultSession.setSpellCheckerLanguages([]); // or it loads a dictionary from the web, even for a window that checks nothing
  session.defaultSession.setPermissionRequestHandler((contents, permission, decide) => decide(ALLOWED.has(permission)));
  // only a Mac has a menu outside of the window, and there it is needed for Cmd+Q, and for Cmd+C and Cmd+V with the number of a sky
  const menu = ['appMenu', 'editMenu', 'windowMenu'].map((role) => ({ role }));
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate(menu) : null);
  openWindow();
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows();
    if (win?.isMinimized()) win.restore();
    win?.focus();
  });
  app.on('window-all-closed', () => app.quit());
  ipcMain.on('quit', () => app.quit());
  // never `await` this out here: Electron is only ready once this file has been read to its end
  app.whenReady().then(start);
}
