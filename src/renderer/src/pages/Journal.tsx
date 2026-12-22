import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { addDays, format, parseISO } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import '@fontsource/caveat/600.css'
import { useCtrlN, useItems } from '@/items'

type Entry = { id: string; title: string; date: string; text: string; mood: string; photos: string[]; created: string }
const MOODS = ['😄 Great', '🙂 Good', '😐 Okay', '😔 Low', '😣 Rough']
const key = (d: Date) => format(d, 'yyyy-MM-dd')
const blank = (date: string): Entry => ({ id: `day-${date}`, title: '', date, text: '', mood: '', photos: [], created: new Date().toISOString() })

export default function Journal() {
  const { items, save, remove, error, ready } = useItems<Entry>('journal')
  const [at, setAt] = useState({ id: `day-${key(new Date())}`, sheet: 0 })
  const [asked, setAsked] = useState('')
  const [turn, setTurn] = useState('')
  const [query, setQuery] = useState('')
  const [problem, setProblem] = useState('')
  const [undo, setUndo] = useState<{ id: string; name: string } | null>(null)
  const latest = useRef(items)
  latest.current = items

  // Blank pages for today, a chosen date and the day after the last one. Nothing is stored until used.
  const dates = new Set(items.map((e) => e.date))
  const wanted = [key(new Date()), asked].filter(Boolean)
  const last = [...dates, ...wanted].sort().at(-1)!
  wanted.push(key(addDays(parseISO(last), 1)))
  const entries = [...items, ...[...new Set(wanted)].filter((d) => !dates.has(d)).map(blank)]
    .sort((a, b) => `${a.date} ${a.created}`.localeCompare(`${b.date} ${b.created}`))
  // First sheet: 4 photos and the writing. Extra sheets: photos on both sides, 4 per page.
  const sheets = entries.flatMap((entry) =>
    Array.from({ length: 1 + Math.ceil(Math.max(0, entry.photos.length - 4) / 8) }, (_, sheet) => ({ entry, sheet })))
  let index = sheets.findIndex((s) => s.entry.id === at.id && s.sheet === at.sheet)
  if (index < 0) index = Math.max(0, sheets.findIndex((s) => s.entry.id === at.id))
  const { entry, sheet } = sheets[index]

  const open = (i: number) => {
    const s = sheets[i]
    if (!s || i === index) return
    setTurn(i > index ? 'turn-next' : 'turn-prev')
    setAt({ id: s.entry.id, sheet: s.sheet })
  }
  const jump = (date: string) => {
    if (!date) return
    setAsked(date)
    setAt({ id: entries.find((e) => e.date === date)?.id ?? `day-${date}`, sheet: 0 })
  }
  useCtrlN(() => jump(key(new Date())))

  function change(e: Entry) {
    if (e.text || e.mood || e.title || e.photos.length) save(e)
    else if (latest.current.some((i) => i.id === e.id)) remove(e.id)
  }

  async function addPhotos(target: Entry, files: File[]) {
    setProblem('')
    const names: string[] = []
    for (const f of files) {
      try { names.push(await window.paths.saveMedia(new Uint8Array(await f.arrayBuffer()), f.name.split('.').pop() ?? '')) }
      catch { setProblem('Some files were not added. Use JPG, PNG, WebP or GIF under 50 MB.') }
    }
    if (!names.length) return
    // Re-read the page, so text typed while the photos were saving is kept
    const now = latest.current.find((i) => i.id === target.id) ?? target
    change({ ...now, photos: [...now.photos, ...names] })
  }
  const pick = (e: ChangeEvent<HTMLInputElement>) => { addPhotos(entry, Array.from(e.target.files ?? [])); e.target.value = '' }
  const drop = (e: DragEvent) => { e.preventDefault(); if (ready) addPhotos(entry, Array.from(e.dataTransfer.files)) }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select')) return
      if (e.key === 'ArrowLeft') open(index - 1)
      if (e.key === 'ArrowRight') open(index + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const photoPage = (photos: string[]) => (
    <article className="leaf flex flex-col gap-2" onDragOver={(e) => e.preventDefault()} onDrop={drop}>
      <div className={`grid min-h-0 flex-1 gap-3 ${photos.length > 2 ? 'grid-cols-2' : ''} ${photos.length > 1 ? 'grid-rows-2' : 'grid-rows-1'}`}>
        {photos.map((p, i) => (
          <figure key={p} className={`group relative m-0 min-h-0 bg-white p-2 shadow-lg ${photos.length === 3 && i === 0 ? 'col-span-2' : ''}`}>
            <img src={`paths-media://media/${p}`} alt="Journal photo" className="size-full object-contain" />
            <button aria-label="Remove photo" className="absolute top-1 right-1 size-6 rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 focus:opacity-100"
              onClick={() => { setUndo({ id: entry.id, name: p }); change({ ...entry, photos: entry.photos.filter((x) => x !== p) }) }}>×</button>
          </figure>
        ))}
      </div>
      <label className="cursor-pointer text-center opacity-70">+ Add or drop photos
        <input type="file" multiple accept=".jpg,.jpeg,.png,.webp,.gif" className="sr-only" disabled={!ready} onChange={pick} /></label>
    </article>
  )
  const written = entries.filter((e) => items.includes(e) && `${e.date} ${e.title} ${e.text}`.toLowerCase().includes(query.toLowerCase()))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-3xl font-bold">Journal</h1>
        <input type="date" aria-label="Go to date" className="field !w-44" value={entry.date} onChange={(e) => jump(e.target.value)} />
        <input className="field !w-56" placeholder="Search pages" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {(error || problem) && <p role="alert" className="text-(--cb-down)">{error || problem}</p>}
      <div key={`${entry.id} ${sheet}`} className={`book ${turn}`}>
        {photoPage(sheet === 0 ? entry.photos.slice(0, 4) : entry.photos.slice(sheet * 8 - 4, sheet * 8))}
        {sheet === 0 ? (
          <article className="leaf flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="hand">{format(parseISO(entry.date), 'EEEE, d MMMM yyyy')}</span>
              <select aria-label="Mood" className="bg-transparent" disabled={!ready} value={entry.mood} onChange={(e) => change({ ...entry, mood: e.target.value })}>
                <option value="">Mood</option>{MOODS.map((m) => <option key={m}>{m}</option>)}
              </select>
            </div>
            {entry.title && <strong className="hand">{entry.title}</strong>}
            <textarea aria-label="Journal page" className="hand min-h-0 flex-1 resize-none bg-transparent outline-none" placeholder="Write here…"
              readOnly={!ready} maxLength={50000} value={entry.text} onChange={(e) => change({ ...entry, text: e.target.value })} />
          </article>
        ) : photoPage(entry.photos.slice(sheet * 8, sheet * 8 + 4))}
      </div>
      <div className="flex items-center justify-center gap-3">
        <button className="chip" aria-label="Previous page" disabled={index === 0} onClick={() => open(index - 1)}><ChevronLeft size={16} /></button>
        <span>{format(parseISO(entry.date), 'd MMM yyyy')}{sheet > 0 && `, photo page ${sheet + 1}`}</span>
        <button className="chip" aria-label="Next page" disabled={index === sheets.length - 1} onClick={() => open(index + 1)}><ChevronRight size={16} /></button>
        {undo && <button className="chip" onClick={() => {
          const e = latest.current.find((i) => i.id === undo.id) ?? blank(undo.id.slice(4))
          change({ ...e, photos: [...e.photos, undo.name] }); setUndo(null)
        }}>Undo remove photo</button>}
      </div>
      <div className="flex gap-2 overflow-x-auto pb-2">
        {written.map((e) => <button key={e.id} className={`chip ${e.id === entry.id ? 'chip-on' : ''}`} onClick={() => open(sheets.findIndex((s) => s.entry.id === e.id))}>{format(parseISO(e.date), 'd MMM yy')}</button>)}
      </div>
    </div>
  )
}
