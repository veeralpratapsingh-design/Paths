import { useEffect, useState, type ReactNode } from 'react'

export function useItems<T extends { id: string }>(kind: 'task' | 'habit' | 'event' | 'journal') {
  const [items, setItems] = useState<T[]>([])
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)
  useEffect(() => { window.paths.list(kind).then((l) => { setItems(l); setReady(true) }).catch(() => setError('Could not load. Check paths.log.')) }, [kind])
  const fail = () => setError('That change could not be saved.')
  return {
    items, error, ready,
    save(item: T) {
      setItems((l) => (l.some((i) => i.id === item.id) ? l.map((i) => (i.id === item.id ? item : i)) : [...l, item]))
      window.paths.save(kind, item).catch(fail)
    },
    remove(id: string) {
      setItems((l) => l.filter((i) => i.id !== id))
      window.paths.remove(kind, id).catch(fail)
    }
  }
}

export function useCtrlN(run: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.ctrlKey && e.key.toLowerCase() === 'n') { e.preventDefault(); run() } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
}

export function Modal({ title, onClose, onSave, onDelete, children }:
  { title: string; onClose(): void; onSave(): void; onDelete?: () => void; children: ReactNode }) {
  const [confirm, setConfirm] = useState(false)
  return (
    <div className="fixed inset-0 z-30 grid place-items-center bg-black/30 p-4" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <form role="dialog" aria-label={title} className="float max-h-full w-full max-w-lg space-y-3 overflow-auto rounded-3xl p-5"
        onSubmit={(e) => { e.preventDefault(); onSave() }}>
        <h2 className="text-xl font-bold">{title}</h2>
        {children}
        <div className="flex gap-2">
          {onDelete && <button type="button" className="chip text-(--cb-down)" onClick={() => (confirm ? onDelete() : setConfirm(true))}>{confirm ? 'Confirm delete' : 'Delete'}</button>}
          <button type="button" className="chip ml-auto" onClick={onClose}>Cancel</button>
          <button className="chip chip-on">Save</button>
        </div>
      </form>
    </div>
  )
}
