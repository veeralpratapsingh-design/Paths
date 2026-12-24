import { ipcMain, net, protocol, shell } from 'electron'
import { copyFileSync, mkdirSync, rmSync, statSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'

type Node = { id: string; folder: boolean; name: string; parent: string; tags: string; ext: string; size: number; added: string; deleted: boolean }

export function registerStorage(db: DatabaseSync, dataDir: string) {
  const dir = join(dataDir, 'storage')
  mkdirSync(dir, { recursive: true })
  db.exec('CREATE TABLE IF NOT EXISTS storage (id TEXT PRIMARY KEY, data TEXT NOT NULL)')
  const list = (): Node[] => db.prepare('SELECT data FROM storage').all().map((r) => JSON.parse(String(r.data)))
  const put = (n: Node) => db.prepare('INSERT INTO storage VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data').run(n.id, JSON.stringify(n))
  const get = (id: unknown) => { const n = list().find((x) => x.id === id); if (!n) throw new Error('Not found'); return n }
  const path = (n: Node) => join(dir, n.id + n.ext)
  const make = (p: Partial<Node>): Node => ({ id: randomUUID(), folder: false, name: 'Untitled', parent: '', tags: '', ext: '', size: 0, added: new Date().toISOString(), deleted: false, ...p })

  protocol.handle('paths-store', (req) => {
    try { return net.fetch(pathToFileURL(path(get(new URL(req.url).pathname.slice(1)))).toString()) }
    catch { return new Response(null, { status: 404 }) }
  })
  ipcMain.handle('storage:list', list)
  ipcMain.handle('storage:folder', (_e, name: unknown, parent: unknown) => { put(make({ folder: true, name: String(name).slice(0, 200), parent: String(parent) })) })
  ipcMain.handle('storage:add', (_e, sources: string[], parent: unknown) => {
    let failed = 0
    for (const source of sources) {
      try {
        const info = statSync(source)
        if (!info.isFile()) throw new Error('Not a file')
        const n = make({ name: basename(source), ext: extname(source).toLowerCase(), size: info.size, parent: String(parent) })
        copyFileSync(source, path(n))
        put(n)
      } catch { failed++ }
    }
    return failed
  })
  ipcMain.handle('storage:update', (_e, id: unknown, change: Partial<Node>) => {
    const n = get(id)
    for (const k of ['name', 'parent', 'tags'] as const) if (typeof change[k] === 'string') n[k] = change[k]!.slice(0, 300)
    if (typeof change.deleted === 'boolean') n.deleted = change.deleted
    put(n)
  })
  ipcMain.handle('storage:purge', (_e, id: unknown) => {
    const all = list()
    const drop = (n: Node) => {
      all.filter((c) => c.parent === n.id).forEach(drop)
      if (!n.folder) rmSync(path(n), { force: true })
      db.prepare('DELETE FROM storage WHERE id = ?').run(n.id)
    }
    drop(get(id))
  })
  ipcMain.handle('storage:open', async (_e, id: unknown) => {
    const n = get(id)
    // Programs and scripts are shown in Explorer, not run
    if (['.exe', '.bat', '.cmd', '.ps1', '.msi', '.vbs', '.js', '.scr', '.lnk'].includes(n.ext)) shell.showItemInFolder(path(n))
    else { const problem = await shell.openPath(path(n)); if (problem) throw new Error(problem) }
  })
}
