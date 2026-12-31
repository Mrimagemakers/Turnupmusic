// Turn Up Music — Microsoft Store desktop wrapper.
// Opens the live web app; ?source=msstore hides membership purchases (store policy).
const { app, BrowserWindow, shell, session, Menu } = require('electron');

const START = 'https://turnupmusic.online/app/?source=msstore';
const HOST = 'turnupmusic.online';

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('enable-features', 'WebXR,SharedArrayBuffer');

if (!app.requestSingleInstanceLock()) app.quit();

function create() {
  const win = new BrowserWindow({
    width: 1400,
    height: 860,
    minWidth: 800,
    minHeight: 500,
    backgroundColor: '#120c09',
    title: 'Turn Up Music',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false
    }
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => win.show());

  // Microphone (sing-along / voice), media, fullscreen and gamepads are allowed for our own site only.
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb, details) => {
    const ok = ['media', 'fullscreen', 'pointerLock', 'clipboard-sanitized-write', 'xr-spatial-tracking', 'speaker-selection'];
    let fromUs = false;
    try { fromUs = new URL(details.requestingUrl || wc.getURL()).hostname.endsWith(HOST); } catch (e) {}
    cb(fromUs && ok.includes(perm));
  });

  // Links to other sites open in the user's browser.
  const external = (url) => { try { return !new URL(url).hostname.endsWith(HOST); } catch (e) { return true; } };
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (external(url)) { shell.openExternal(url); return { action: 'deny' }; }
    return { action: 'allow' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (external(url)) { e.preventDefault(); shell.openExternal(url); }
  });

  // F11 toggles full screen.
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });

  // Offline / load failure: show a simple retry page.
  win.webContents.on('did-fail-load', (e, code, desc, url, isMain) => {
    if (!isMain || code === -3) return;
    win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(
      '<body style="background:#120c09;color:#f5d48a;font-family:Segoe UI,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center">' +
      '<div><h1>Turn Up Music</h1><p>Can\'t reach the internet right now. Turn Up Music streams live radio, so it needs a connection.</p>' +
      '<button style="font-size:18px;padding:10px 24px;border-radius:24px;border:0;background:#f5b833;cursor:pointer" onclick="location.href=\'' + START + '\'">Try again</button></div></body>'));
  });

  win.loadURL(START);
  return win;
}

app.on('second-instance', () => {
  const w = BrowserWindow.getAllWindows()[0];
  if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
});
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());
