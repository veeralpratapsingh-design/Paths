import { app, BrowserWindow, ipcMain, Menu, Tray, nativeImage, dialog } from 'electron'
import { join } from 'node:path'
import { mkdirSync, appendFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

const DATA = 'D:\\PathsData'
const KEYS = ['name', 'photo', 'theme', 'palette']
let win: BrowserWindow | null = null
let tray: Tray | null = null
let quitting = false

function log(error: unknown) {
  try {
    appendFileSync(join(DATA, 'paths.log'), `${new Date().toISOString()} ${error instanceof Error ? error.stack : error}\n`)
  } catch { console.error(error) }
}

function openDb() {
  mkdirSync(DATA, { recursive: true })
  const db = new DatabaseSync(join(DATA, 'paths.db'))
  db.exec('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL); PRAGMA user_version = 1;')
  return db
}

function show() { win?.show(); win?.focus() }

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 820, minWidth: 900, minHeight: 600,
    title: 'Paths', autoHideMenuBar: true, show: false,
    webPreferences: { preload: join(__dirname, '../preload/index.js'), contextIsolation: true, sandbox: true }
  })
  win.setMenu(null)
  win.once('ready-to-show', show)
  win.on('close', (e) => { if (!quitting) { e.preventDefault(); win?.hide() } })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else win.loadFile(join(__dirname, '../renderer/index.html'))
}

function createTray() {
  // Drawn in code: a dark disc with a light centre (BGRA pixels)
  const size = 32
  const px = Buffer.alloc(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d = Math.hypot(x - 15.5, y - 15.5)
    if (d > 15) continue
    const c = d < 6 ? 240 : 30
    px.set([c, c, c, 255], (y * size + x) * 4)
  }
  tray = new Tray(nativeImage.createFromBitmap(px, { width: size, height: size }))
  tray.setToolTip('Paths')
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open Paths', click: show },
    { label: 'Quit', click: () => app.quit() }
  ]))
  tray.on('click', show)
}

process.on('uncaughtException', log)

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', show)
  app.on('before-quit', () => { quitting = true })
  app.whenReady().then(() => {
    const db = openDb()
    ipcMain.handle('settings:all', () =>
      Object.fromEntries(db.prepare('SELECT key, value FROM settings').all().map((r) => [r.key, r.value])))
    ipcMain.handle('settings:set', (_e, key: unknown, value: unknown) => {
      if (typeof key !== 'string' || !KEYS.includes(key) || typeof value !== 'string' || value.length > 2_000_000)
        throw new Error('Invalid setting')
      db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value)
    })
    createWindow()
    createTray()
  }).catch((e) => { log(e); dialog.showErrorBox('Paths could not start', String(e)); app.quit() })
}
