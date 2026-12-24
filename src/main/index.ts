import { app, BrowserWindow, ipcMain, Menu, Tray, Notification, nativeImage, dialog, protocol, net } from 'electron'
import { join } from 'node:path'
import { mkdirSync, appendFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'

import { dueReminder } from '../shared/events'

import { registerStorage } from './storage'

const DATA = 'D:\\PathsData'
const KEYS = ['name', 'photo', 'theme', 'palette']
const MEDIA = /^[a-f0-9-]{36}\.(jpg|jpeg|png|webp|gif|webm|mp3|wav|m4a|ogg)$/
protocol.registerSchemesAsPrivileged([{ scheme: 'paths-media', privileges: { standard: true, secure: true, stream: true } }, { scheme: 'paths-store', privileges: { standard: true, secure: true, stream: true } }])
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
  db.exec('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL); CREATE TABLE IF NOT EXISTS items (kind TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY (kind, id)); PRAGMA user_version = 2;')
  return db
}

function show() { win?.show(); win?.focus() }

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 820, minWidth: 900, minHeight: 600,
    title: 'Paths', autoHideMenuBar: true, show: false,
    webPreferences: { preload: join(__dirname, '../preload/index.js'), contextIsolation: true, sandbox: true, plugins: true }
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
    const kindOf = (k: unknown) => { if (k !== 'task' && k !== 'habit' && k !== 'event' && k !== 'journal') throw new Error('Invalid kind'); return k }
    const list = (k: string) => db.prepare('SELECT data FROM items WHERE kind = ?').all(k).map((r) => JSON.parse(String(r.data)))
    ipcMain.handle('items:list', (_e, k: unknown) => list(kindOf(k)))
    ipcMain.handle('items:save', (_e, k: unknown, item: { id?: unknown; title?: unknown }) => {
      const data = JSON.stringify(item)
      if (typeof item?.id !== 'string' || typeof item.title !== 'string' || data.length > 200_000) throw new Error('Invalid item')
      db.prepare('INSERT INTO items VALUES (?, ?, ?) ON CONFLICT(kind, id) DO UPDATE SET data = excluded.data').run(kindOf(k), item.id, data)
    })
    ipcMain.handle('items:delete', (_e, k: unknown, id: unknown) => {
      db.prepare('DELETE FROM items WHERE kind = ? AND id = ?').run(kindOf(k), String(id))
    })

    app.setAppUserModelId(app.isPackaged ? 'com.paths.app' : process.execPath)
    const sent = new Set<string>()
    ipcMain.handle('reminder:test', () => { new Notification({ title: 'Paths', body: 'Test reminder: notifications work.' }).show() })
    setInterval(() => {
      try {
        const now = new Date()
        const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
        const time = now.toTimeString().slice(0, 5)
        for (const h of list('habit')) {
          const key = `${h.id} ${day} ${time}`
          if (h.reminder !== time || !h.days.includes(now.getDay()) || h.done.includes(day) || sent.has(key)) continue
          sent.add(key)
          new Notification({ title: 'Paths', body: `Time for: ${h.title}` }).show()
        }
        for (const e of list('event')) {
          const key = `${e.id} ${day} ${time}`
          if (sent.has(key) || !dueReminder(e, now)) continue
          sent.add(key)
          new Notification({ title: e.title, body: [e.start || 'All day', e.location].filter(Boolean).join(', ') }).show()
        }
      } catch (e) { log(e) }
    }, 20_000)
    const folder = join(DATA, 'journal')
    mkdirSync(folder, { recursive: true })
    protocol.handle('paths-media', (req) => {
      const name = new URL(req.url).pathname.slice(1)
      return MEDIA.test(name) ? net.fetch(pathToFileURL(join(folder, name)).toString()) : new Response(null, { status: 404 })
    })
    ipcMain.handle('media:save', (_e, bytes: unknown, ext: unknown) => {
      const name = `${randomUUID()}.${String(ext).toLowerCase()}`
      if (!(bytes instanceof Uint8Array) || bytes.length > 50_000_000 || !MEDIA.test(name)) throw new Error('Unsupported file')
      writeFileSync(join(folder, name), bytes)
      return name
    })
    registerStorage(db, DATA)
    createWindow()
    createTray()
  }).catch((e) => { log(e); dialog.showErrorBox('Paths could not start', String(e)); app.quit() })
}
