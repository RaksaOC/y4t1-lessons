/* Spacebar for the desktop: a window around the live site, so a push to main updates this too. Only what a browser can't do is here:
   signing in with Google through the person's own browser, the menu, the shortcut for a new note, the timer by the clock, and updates of this shell.
   The pages are the site's and get nothing from this computer except the few things in preload.js. */
const { app, BrowserWindow, Menu, Tray, clipboard, dialog, globalShortcut, ipcMain, nativeImage, session, shell, systemPreferences } = require("electron");
const { createHash, randomBytes } = require("node:crypto");
const fs = require("node:fs"), path = require("node:path");

const APP = new URL((!app.isPackaged && process.env.SPACEBAR_URL) || "https://app.spacebar.chanraksa.com").origin;
const RELEASES = "https://github.com/RaksaOC/Spacebar/releases/latest", MAC = process.platform === "darwin", QUICK = "CommandOrControl+Shift+Space";
let win = null, tray = null, asked = null, quitting = false;

const originOf = (u) => { try { return new URL(u).origin; } catch { return ""; } };
const ours = (u) => originOf(u) === APP;
function outside(u) { try { if (/^(https?|mailto):$/.test(new URL(u).protocol)) shell.openExternal(u); } catch { /* not an address */ } }

/* ---------- signing in: Google refuses windows like this one, so the browser does it and hands over a code that only works here ---------- */
function signIn() {
  asked = { verifier: randomBytes(32).toString("base64url"), until: Date.now() + 15 * 60_000 };
  shell.openExternal(`${APP}/login?desktop=${createHash("sha256").update(asked.verifier).digest("base64url")}`);
}
async function link(url) {
  const code = (/^spacebar:\/\/signin\/?\?code=([\w-]{43})$/.exec(url || "") || [])[1]; front(); if (!code) return;
  const a = asked; asked = null;
  if (a && a.until > Date.now()) {
    const r = await session.defaultSession.fetch(`${APP}/api/auth/desktop`, { method: "POST", credentials: "include", headers: { "content-type": "application/json", origin: APP }, body: JSON.stringify({ do: "take", code, verifier: a.verifier }) }).catch(() => null);
    if (r && r.ok) return void win.loadURL(`${APP}/projects`);
  }
  dialog.showMessageBox(win, { type: "info", message: "That sign-in has run out", detail: "Start again from here.", buttons: ["OK"] });
}

/* ---------- windows ---------- */
const STATE = () => path.join(app.getPath("userData"), "window.json");
function lastState() { try { const s = JSON.parse(fs.readFileSync(STATE(), "utf8")); return s.width > 300 && s.height > 300 ? s : {}; } catch { return {}; } }
const PREFS = { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true };

function open(url) {
  const s = lastState(), w = new BrowserWindow({ width: s.width || 1320, height: s.height || 860, minWidth: 380, minHeight: 480, show: false, backgroundColor: "#0e0e0e", title: "Spacebar", webPreferences: PREFS });
  if (s.max) w.maximize();
  w.once("ready-to-show", () => w.show());
  w.on("close", () => { try { fs.writeFileSync(STATE(), JSON.stringify({ ...w.getNormalBounds(), max: w.isMaximized() })); } catch { /* next time it opens at its usual size */ } });
  w.on("focus", () => { win = w; });
  w.on("closed", () => { if (win === w) win = BrowserWindow.getAllWindows().find((x) => !x.isDestroyed()) || null; });
  win = w; w.loadURL(url || `${APP}/projects`); return w;
}
function front() { if (!win) return open(); if (win.isMinimized()) win.restore(); win.show(); win.focus(); return win; }
function newNote() { const w = win; if (w) { front(); w.loadURL(`${APP}/notes?project=home&new=blank`); } else open(`${APP}/notes?project=home&new=blank`); }

/* every window and everything in it: this site stays here, any other address goes to the browser */
app.on("web-contents-created", (_e, c) => {
  const go = (e) => {
    if (!e.isMainFrame) return; const u = e.url;
    if (ours(u) && new URL(u).pathname === "/api/auth/login") { e.preventDefault(); return signIn(); }
    if (ours(u) || u.startsWith("file:") && u === offlinePage) return;
    e.preventDefault(); outside(u);
  };
  c.on("will-navigate", go); c.on("will-redirect", go);
  c.on("will-attach-webview", (e) => e.preventDefault());
  c.setWindowOpenHandler(({ url }) => {
    if (url === "about:blank" || ours(url)) return { action: "allow", overrideBrowserWindowOptions: { backgroundColor: "#0e0e0e", webPreferences: PREFS } };
    outside(url); return { action: "deny" };
  });
  c.on("will-prevent-unload", (e) => {
    const n = dialog.showMessageBoxSync(BrowserWindow.fromWebContents(c), { type: "question", message: "Leave this page?", detail: "Something is still being saved or recorded.", buttons: ["Leave", "Stay"], defaultId: 1, cancelId: 1 });
    if (n === 0) e.preventDefault(); else quitting = false;
  });
  /* no connection and nothing saved yet (after the first visit the site's own offline copy answers) */
  c.on("did-fail-load", (_x, code, _d, _u, main) => { if (main && code !== -3) c.loadURL(offlinePage); });
  c.on("context-menu", (_x, p) => {
    const has = (k) => p.editFlags[k], m = [];
    if (p.misspelledWord) { for (const w of p.dictionarySuggestions.slice(0, 5)) m.push({ label: w, click: () => c.replaceMisspelling(w) }); m.push({ label: "Add to dictionary", click: () => c.session.addWordToSpellCheckerDictionary(p.misspelledWord) }, { type: "separator" }); }
    if (p.linkURL) m.push({ label: "Copy link", click: () => clipboard.writeText(p.linkURL) }, { type: "separator" });
    if (p.isEditable) m.push({ role: "cut", enabled: has("canCut") }, { role: "copy", enabled: has("canCopy") }, { role: "paste", enabled: has("canPaste") }, { role: "selectAll" }); else if (p.selectionText) m.push({ role: "copy" });
    if (m.length) Menu.buildFromTemplate(m).popup();
  });
});
const offlinePage = require("node:url").pathToFileURL(path.join(__dirname, "offline.html")).href;

/* what the site may use, and nobody else (a lesson runs without an origin, so it gets none of this) */
const MAY = new Set(["media", "notifications", "fullscreen", "pointerLock", "clipboard-read", "clipboard-sanitized-write", "display-capture", "speaker-selection"]);
function permissions() {
  const s = session.defaultSession;
  s.setPermissionCheckHandler((_c, what, from) => originOf(from) === APP && MAY.has(what));
  s.setPermissionRequestHandler(async (_c, what, done, d) => {
    if (what === "fullscreen" && ours(d.requestingUrl || "")) return done(true);
    if (!ours(d.securityOrigin || d.requestingUrl || "") || !MAY.has(what)) return done(false);
    if (what === "media" && MAC) for (const t of d.mediaTypes || []) if (!(await systemPreferences.askForMediaAccess(t === "video" ? "camera" : "microphone"))) return done(false);
    done(true);
  });
}

/* ---------- the menu, and the timer by the clock ---------- */
function menus() {
  const to = (p) => () => front().loadURL(APP + p), hist = (d) => () => { const h = win && win.webContents.navigationHistory; if (h) d < 0 ? h.canGoBack() && h.goBack() : h.canGoForward() && h.goForward(); };
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(MAC ? [{ role: "appMenu" }] : []),
    { label: "File", submenu: [{ label: "New Note", accelerator: "CommandOrControl+N", click: newNote }, { label: "New Window", accelerator: "CommandOrControl+Shift+N", click: () => open() }, { type: "separator" }, { role: MAC ? "close" : "quit" }] },
    { role: "editMenu" },
    { label: "View", submenu: [{ role: "reload" }, { type: "separator" }, { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" }, { type: "separator" }, { role: "togglefullscreen" }, ...(app.isPackaged ? [] : [{ role: "toggleDevTools" }])] },
    { label: "Go", submenu: [{ label: "Back", accelerator: MAC ? "Command+[" : "Alt+Left", click: hist(-1) }, { label: "Forward", accelerator: MAC ? "Command+]" : "Alt+Right", click: hist(1) }, { type: "separator" }, { label: "Projects", click: to("/projects") }, { label: "Notes", click: to("/notes") }, { label: "Lessons", click: to("/lessons") }] },
    { role: "windowMenu" },
    { role: "help", submenu: [{ label: "Questions", click: () => outside("https://spacebar.chanraksa.com/faq") }, { label: "Check for Updates", click: () => updates(true) }] },
  ]));
  const img = nativeImage.createFromPath(path.join(__dirname, "icons", MAC ? "trayTemplate.png" : "tray.png")); if (MAC) img.setTemplateImage(true);
  tray = new Tray(img); tray.setToolTip("Spacebar");
  tray.setContextMenu(Menu.buildFromTemplate([{ label: "Open Spacebar", click: () => front() }, { label: "New Note", accelerator: QUICK, click: newNote }, { type: "separator" }, { role: "quit" }]));
  if (!MAC) tray.on("click", () => front());
}
ipcMain.on("timer", (e, t) => {
  if (!tray || !e.senderFrame || !ours(e.senderFrame.url) || typeof t !== "string" || !/^[\d:]{0,8}$/.test(t)) return;
  if (MAC) tray.setTitle(t, { fontType: "monospacedDigit" }); else tray.setToolTip(t ? `Spacebar, ${t} left` : "Spacebar");
});
ipcMain.on("home", (e) => { if (e.senderFrame && e.senderFrame.url === offlinePage) e.sender.loadURL(`${APP}/projects`); });

/* ---------- a newer shell (the site itself is always the newest) ----------
   Windows and Linux put it in by themselves. A Mac only does that for signed apps, so there it opens the download. */
async function updates(loud) {
  if (!app.isPackaged) { if (loud) dialog.showMessageBox({ message: "This is a local copy", buttons: ["OK"] }); return; }
  const { autoUpdater } = require("electron-updater"); autoUpdater.autoDownload = !MAC; autoUpdater.logger = null;
  const r = await autoUpdater.checkForUpdates().catch(() => null), fresh = r && r.isUpdateAvailable;
  if (!fresh) { if (loud) dialog.showMessageBox({ message: r ? "Spacebar is up to date" : "Couldn’t check for updates", detail: r ? `Version ${app.getVersion()}` : "Try again later.", buttons: ["OK"] }); return; }
  if (MAC) { const a = await dialog.showMessageBox({ message: "A new version of Spacebar is ready", detail: "Download it and put it in Applications.", buttons: ["Download", "Later"], defaultId: 0, cancelId: 1 }); if (a.response === 0) outside(RELEASES); return; }
  try { await r.downloadPromise; } catch { return; }
  const a = await dialog.showMessageBox({ message: "A new version of Spacebar is ready", buttons: ["Restart now", "Later"], defaultId: 0, cancelId: 1 }); if (a.response === 0) autoUpdater.quitAndInstall();
}

/* ---------- start ---------- */
if (!app.requestSingleInstanceLock()) app.quit();
else {
  if (app.isPackaged) app.setAsDefaultProtocolClient("spacebar"); else app.setAsDefaultProtocolClient("spacebar", process.execPath, [path.resolve(process.argv[1] || ".")]);
  let early = process.argv.find((a) => a.startsWith("spacebar://"));
  app.on("open-url", (e, u) => { e.preventDefault(); if (app.isReady()) link(u); else early = u; });
  app.on("second-instance", (_e, argv) => { const u = argv.find((a) => a.startsWith("spacebar://")); if (u) link(u); else front(); });
  app.on("activate", () => front());
  app.on("before-quit", () => { quitting = true; });
  app.on("window-all-closed", () => { if (!MAC || quitting) app.quit(); });
  app.on("will-quit", () => globalShortcut.unregisterAll());
  app.whenReady().then(() => {
    if (process.platform === "win32") app.setAppUserModelId("com.chanraksa.spacebar");
    permissions(); menus(); open(); globalShortcut.register(QUICK, newNote);
    if (early) link(early); setTimeout(() => updates(false), 15_000);
  });
}
