import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, FolderClosed } from 'lucide-react'
import GlassFolder from '@/components/ui/glass-folder-cards'
import FileIcon, { isImage } from '@/components/FileIcon'
import { useCtrlN, Modal } from '@/items'
import { useSettings } from '@/store'

type Node = { id: string; folder: boolean; name: string; parent: string; tags: string; ext: string; size: number; added: string; deleted: boolean }
const src = (n: Node) => `paths-store://file/${n.id}`
const size = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.ceil(b / 1e3)} KB`)
const ARTS = ['aurora', 'ember', 'dusk', 'glacier', 'verdant'] as const

export default function Storage() {
  const theme = useSettings((s) => s.theme)
  const [nodes, setNodes] = useState<Node[]>([])
  const [here, setHere] = useState('')
  const [query, setQuery] = useState('')
  const [trash, setTrash] = useState(false)
  const [grid, setGrid] = useState(true)
  const [edit, setEdit] = useState<Node | null>(null)
  const [naming, setNaming] = useState<string | null>(null)
  const [preview, setPreview] = useState<Node | null>(null)
  const [problem, setProblem] = useState('')

  const reload = useCallback(() => window.storage_.list().then(setNodes), [])
  const run = (job: Promise<unknown>) => job.then(reload).then(() => setProblem('')).catch(() => setProblem('That did not work. The file may be missing or in use.'))
  useEffect(() => { run(reload()) }, [])
  useCtrlN(() => setNaming(''))

  const add = (files: FileList | null) => {
    if (files?.length) run(window.storage_.add(Array.from(files), here).then((failed) => { if (failed) throw new Error('add') }))
  }
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const hidden = (n: Node): boolean => n.deleted || (!!byId.get(n.parent) && hidden(byId.get(n.parent)!))
  const inside = (n: Node, id: string): boolean => n.id === id || (!!byId.get(n.parent) && inside(byId.get(n.parent)!, id))
  const q = query.trim().toLowerCase()
  const shown = nodes
    .filter((n) => trash ? n.deleted : !hidden(n) && (q ? `${n.name} ${n.tags}`.toLowerCase().includes(q) : n.parent === here))
    .sort((a, b) => a.name.localeCompare(b.name))
  const folders = shown.filter((n) => n.folder)
  const files = shown.filter((n) => !n.folder)
  const open = (n: Node) => (n.folder ? (setHere(n.id), setQuery('')) : isImage(n.ext) || n.ext === '.pdf' ? setPreview(n) : run(window.storage_.open(n.id)))
  const actions = (n: Node) => trash ? <>
    <button className="chip" onClick={() => run(window.storage_.update(n.id, { deleted: false }))}>Restore</button>
    <button className="chip text-(--cb-down)" onClick={(e) => { const b = e.currentTarget; if (b.dataset.sure) run(window.storage_.purge(n.id)); else { b.dataset.sure = '1'; b.textContent = 'Confirm' } }}>Delete forever</button>
  </> : <button className="chip text-xs" onClick={() => setEdit(n)}>Edit</button>

  return (
    <div className="min-h-full space-y-5" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (!trash) add(e.dataTransfer.files) }}>
      <div className="flex flex-wrap items-center gap-2">
        {here && !trash && <button className="chip" aria-label="Back" onClick={() => setHere(byId.get(here)?.parent ?? '')}><ChevronLeft size={16} /></button>}
        <h1 className="mr-auto text-3xl font-bold">{trash ? 'Trash' : byId.get(here)?.name ?? 'Storage'}</h1>
        <input className="field !w-56" placeholder="Search names and tags" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button className="chip" onClick={() => setGrid(!grid)}>{grid ? 'List view' : 'Grid view'}</button>
        <button className={`chip ${trash ? 'chip-on' : ''}`} onClick={() => setTrash(!trash)}>Trash</button>
        <button className="chip" onClick={() => setNaming('')}>New folder</button>
        <label className="chip chip-on cursor-pointer">Add files<input type="file" multiple className="sr-only" onChange={(e) => { add(e.target.files); e.target.value = '' }} /></label>
      </div>
      {problem && <p role="alert" className="text-(--cb-down)">{problem}</p>}
      {!shown.length && <p>{trash ? 'Trash is empty.' : q ? 'Nothing matches.' : 'Drop files here, or press Ctrl+N for a folder.'}</p>}

      {grid ? <>
        {folders.length > 0 && (
          <div className="flex flex-wrap items-end gap-6">
            {folders.map((f, i) => {
              const kids = nodes.filter((n) => n.parent === f.id && !n.deleted)
              return (
                <div key={f.id} className="grid justify-items-center gap-2">
                  <GlassFolder key={kids.map((k) => k.id + k.name).join() + theme} width={240} label={f.name} seed={i + 3} art={ARTS[f.id.charCodeAt(0) % 5]}
                    tone={theme} action="more" appear={false} meta={`${kids.length} ${kids.length === 1 ? 'item' : 'items'}`}
                    files={kids.map((k) => ({ name: k.name, meta: k.folder ? 'Folder' : size(k.size), image: isImage(k.ext) ? src(k) : undefined }))}
                    onFileSelect={(_, index) => open(kids[index])}
                    menu={trash ? [] : [{ label: 'View all files', onSelect: () => open(f) }, { label: 'Rename, move or tag', onSelect: () => setEdit(f) }, { label: 'Move to Trash', danger: true, onSelect: () => run(window.storage_.update(f.id, { deleted: true })) }]} />
                  {trash ? <div className="flex gap-2">{actions(f)}</div> : <button className="chip" onClick={() => open(f)}>Open</button>}
                </div>
              )
            })}
          </div>
        )}
        <div className="flex flex-wrap gap-6">
          {files.map((n) => (
            <div key={n.id} className="grid w-36 content-start justify-items-center gap-2 text-center">
              <button className="transition-transform hover:-translate-y-1" aria-label={`Open ${n.name}`} onClick={() => !trash && open(n)}>
                <FileIcon ext={n.ext} src={isImage(n.ext) ? src(n) : undefined} />
              </button>
              <div className="w-full truncate" title={n.name}>{n.name}</div>
              <div className="flex flex-wrap items-center justify-center gap-1 text-xs text-(--cb-muted)">{size(n.size)} {actions(n)}</div>
            </div>
          ))}
        </div>
      </> : (
        <ul className="space-y-1">
          {[...folders, ...files].map((n) => (
            <li key={n.id} className="item">
              {n.folder ? <FolderClosed size={28} /> : <FileIcon ext={n.ext} width={30} />}
              <button className="min-w-0 flex-1 truncate text-left" onClick={() => !trash && open(n)}>{n.name}</button>
              <span className="text-xs text-(--cb-muted)">{n.tags}</span>
              <span className="w-20 text-right text-xs text-(--cb-muted)">{n.folder ? 'Folder' : size(n.size)}</span>
              {actions(n)}
            </li>
          ))}
        </ul>
      )}

      {naming !== null && (
        <Modal title="New folder" onClose={() => setNaming(null)} onSave={() => { if (naming.trim()) { run(window.storage_.folder(naming.trim(), here)); setNaming(null); setTrash(false) } }}>
          <input autoFocus required className="field" placeholder="Folder name" value={naming} onChange={(e) => setNaming(e.target.value)} />
        </Modal>
      )}
      {edit && (
        <Modal title={edit.folder ? 'Edit folder' : 'Edit file'} onClose={() => setEdit(null)}
          onSave={() => { if (edit.name.trim()) { run(window.storage_.update(edit.id, { name: edit.name.trim(), tags: edit.tags, parent: edit.parent })); setEdit(null) } }}
          onDelete={() => { run(window.storage_.update(edit.id, { deleted: true })); setEdit(null) }}>
          <input autoFocus required aria-label="Name" className="field" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
          <input className="field" placeholder="Tags, comma separated" value={edit.tags} onChange={(e) => setEdit({ ...edit, tags: e.target.value })} />
          <select className="field" aria-label="Move to" value={edit.parent} onChange={(e) => setEdit({ ...edit, parent: e.target.value })}>
            <option value="">Storage (top level)</option>
            {nodes.filter((n) => n.folder && !hidden(n) && !inside(n, edit.id)).map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
          </select>
        </Modal>
      )}
      {preview && (
        <div className="fixed inset-0 z-40 flex flex-col gap-3 bg-black/80 p-6" role="dialog" aria-label={preview.name} onKeyDown={(e) => e.key === 'Escape' && setPreview(null)}>
          <div className="flex items-center gap-2 text-white">
            <strong className="mr-auto truncate">{preview.name}</strong>
            <button className="chip" onClick={() => run(window.storage_.open(preview.id))}>Open in Windows</button>
            <button autoFocus className="chip" onClick={() => setPreview(null)}>Close</button>
          </div>
          {preview.ext === '.pdf' ? <iframe title={preview.name} src={src(preview)} className="min-h-0 flex-1 rounded-xl bg-white" />
            : <img src={src(preview)} alt={preview.name} className="min-h-0 flex-1 object-contain" />}
        </div>
      )}
    </div>
  )
}
