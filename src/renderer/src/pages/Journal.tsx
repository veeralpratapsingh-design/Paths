import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { addDays, format, isValid, parse, parseISO } from 'date-fns'
import { ChevronLeft, ChevronRight, Plus, Lock, LockOpen, RotateCw } from 'lucide-react'
import '@fontsource/caveat/600.css'
import '@fontsource/caveat/700.css'
import PageFlip from '@/components/PageFlip'
import InkArea from '@/components/InkArea'
import { useCtrlN, useItems } from '@/items'

type Entry = { id: string; title: string; date: string; text: string; mood: string; photos: string[]; more?: string[]; spots?: Record<string, number[]>; locked?: string[]; angles?: Record<string, number>; created: string }
// Where prints sit for 1 to 4 photos: left, top, width, height in % of the page
const SPOTS = [
  [[10, 6, 80, 70]],
  [[0, 0, 76, 50], [24, 50, 76, 50]],
  [[0, 0, 52, 50], [48, 3, 52, 50], [13, 51, 74, 49]],
  [[0, 0, 51, 50], [49, 2, 51, 50], [0, 50, 51, 50], [49, 49, 51, 50]]
]
const GLUE = ['206 112 118', '112 160 140', '120 148 200', '214 164 72', '160 128 188', '222 136 96']
const RATIOS = new Map<string, number>() // width / height of each loaded photo
const CACHE = new Map<string, HTMLImageElement>() // photos of nearby pages, ready before a turn

function preload(name: string) {
  if (CACHE.has(name)) return
  const img = new Image()
  img.onload = () => RATIOS.set(name, img.naturalWidth / img.naturalHeight)
  img.src = `paths-media://media/${name}`
  img.decode().catch(() => CACHE.delete(name))
  CACHE.set(name, img)
  if (CACHE.size > 24) CACHE.delete(CACHE.keys().next().value!)
}
const MOODS = ['😄 Great', '🙂 Good', '😐 Okay', '😔 Low', '😣 Rough']
const key = (d: Date) => format(d, 'yyyy-MM-dd')
// Reads a typed date, day first: 23-12-2026, 23/12, 23 Dec, December 23rd 2026, 2026-12-23, today
function readDate(text: string) {
  const t = text.trim().toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, '$1').replace(/[\s,./-]+/g, ' ')
  const shift: Record<string, number> = { yesterday: -1, today: 0, tomorrow: 1 }
  if (t in shift) return key(addDays(new Date(), shift[t]))
  const forms = ['yyyy M d', 'd M yyyy', 'd MMM yyyy', 'd MMMM yyyy', 'MMM d yyyy', 'MMMM d yyyy', 'd M yy', 'd MMM yy', 'd M', 'd MMM', 'd MMMM', 'MMM d', 'MMMM d']
  for (const form of forms) {
    const d = parse(t, form, new Date())
    if (isValid(d) && d.getFullYear() >= 1900 && d.getFullYear() <= 2200) return key(d)
  }
  return ''
}
const blank = (date: string): Entry => ({ id: `day-${date}`, title: '', date, text: '', mood: '', photos: [], created: new Date().toISOString() })

export default function Journal() {
  const { items, save, remove, error, ready } = useItems<Entry>('journal')
  const [at, setAt] = useState({ id: `day-${key(new Date())}`, date: key(new Date()), sheet: 0 })
  const [asked, setAsked] = useState('')
  const [flip, setFlip] = useState<{ from: { entry: Entry; sheet: number }; dir: number; width: number; n: number; landed?: boolean } | null>(null)
  const rightPage = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [problem, setProblem] = useState('')
  const [undo, setUndo] = useState<{ id: string; name: string } | null>(null)
  const latest = useRef(items)
  latest.current = items

  // Blank pages for today, a chosen date and the day after the last one. Nothing is stored until used.
  const dates = new Set(items.map((e) => e.date))
  const around = [-1, 1].map((n) => key(addDays(parseISO(at.date), n)))
  const wanted = [key(new Date()), asked, at.date, ...around].filter(Boolean)
  const entries = [...items, ...[...new Set(wanted)].filter((d) => !dates.has(d)).map(blank)]
    .sort((a, b) => `${a.date} ${a.created}`.localeCompare(`${b.date} ${b.created}`))
  // Every spread has up to 4 photos on the left and writing on the right
  const sheets = entries.flatMap((entry) => {
    const written = (entry.more ?? []).reduce((n, t, i) => (t ? i + 2 : n), 1)
    return Array.from({ length: Math.max(written, Math.ceil(entry.photos.length / 4)) }, (_, sheet) => ({ entry, sheet }))
  })
  let index = sheets.findIndex((s) => s.entry.id === at.id && s.sheet === at.sheet)
  if (index < 0) index = sheets.findIndex((s) => s.entry.id === at.id)
  if (index < 0) index = Math.max(0, sheets.findIndex((s) => s.entry.date === at.date))
  const { entry, sheet } = sheets[index]

  const open = (i: number) => {
    const s = sheets[i]
    if (!s || i === index || flip) return
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      setFlip({ from: { entry, sheet }, dir: i > index ? 1 : -1, width: rightPage.current!.offsetWidth, n: Date.now() })
    setAt({ id: s.entry.id, date: s.entry.date, sheet: s.sheet })
  }
  const jump = (date: string) => {
    if (!date) return
    setAsked(date)
    setAt({ id: entries.find((e) => e.date === date)?.id ?? `day-${date}`, date, sheet: 0 })
  }
  useCtrlN(() => jump(key(new Date())))
  const target = readDate(query)
  const goToDate = () => { if (target) { jump(target); setQuery('') } }

  function change(e: Entry) {
    if (e.text || e.mood || e.title || e.photos.length || e.more?.some(Boolean)) save(e)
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
    setAt({ id: now.id, date: now.date, sheet: Math.ceil((now.photos.length + names.length) / 4) - 1 })
  }
  const pick = (e: ChangeEvent<HTMLInputElement>) => { addPhotos(entry, Array.from(e.target.files ?? [])); e.target.value = '' }
  const drop = (e: DragEvent) => { e.preventDefault(); if (ready) addPhotos(entry, Array.from(e.dataTransfer.files)) }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select, figure')) return
      if (e.key === 'ArrowLeft') open(index - 1)
      if (e.key === 'ArrowRight') open(index + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const [drag, setDrag] = useState<{ name: string; spot: number[] } | null>(null)
  function move(ev: React.PointerEvent<HTMLElement>, target: Entry, name: string, spot: number[]) {
    if (ev.button !== 0 || (ev.target as HTMLElement).closest('button')) return
    ev.preventDefault()
    const area = ev.currentTarget.parentElement!.parentElement!.getBoundingClientRect()
    const x = ev.clientX, y = ev.clientY, [left, top, w, h] = spot
    let next: number[] | null = null
    const limit = (v: number, size: number) => Math.min(100 - size * 0.75, Math.max(-size * 0.25, v))
    const onMove = (m: PointerEvent) => {
      next = [limit(left + ((m.clientX - x) / area.width) * 100, w), limit(top + ((m.clientY - y) / area.height) * 100, h), w, h]
      setDrag({ name, spot: next })
    }
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      const now = latest.current.find((i) => i.id === target.id) ?? target
      if (next) change({ ...now, spots: { ...now.spots, [name]: next } })
      setDrag(null)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }
  const [spin, setSpin] = useState<{ name: string; angle: number } | null>(null)
  function rotate(ev: React.PointerEvent<HTMLElement>, target: Entry, name: string, angle: number) {
    if (ev.button !== 0) return
    ev.preventDefault()
    ev.stopPropagation()
    const box = ev.currentTarget.parentElement!.getBoundingClientRect()
    const cx = box.left + box.width / 2, cy = box.top + box.height / 2
    const at = (p: { clientX: number; clientY: number }) => (Math.atan2(p.clientY - cy, p.clientX - cx) * 180) / Math.PI
    const from = at(ev)
    let next: number | null = null
    const onMove = (m: PointerEvent) => {
      const raw = Math.round(angle + at(m) - from)
      const square = Math.round(raw / 90) * 90
      next = ((Math.abs(raw - square) <= 3 ? square : raw) + 360) % 360
      setSpin({ name, angle: next })
    }
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      const now = latest.current.find((i) => i.id === target.id) ?? target
      if (next !== null) change({ ...now, angles: { ...now.angles, [name]: next } })
      setSpin(null)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }
  type Sheet = { entry: Entry; sheet: number }
  const photoPage = (side: string, entry_: Entry, photos: string[], live: boolean) => (
    <article className={`leaf ${side} flex flex-col`} onDragOver={(e) => e.preventDefault()} onDrop={drop}>
      <div className="relative min-h-0 flex-1">
        {photos.map((p, i) => {
          const spot = (drag?.name === p ? drag.spot : entry_.spots?.[p]) ?? SPOTS[photos.length - 1][i]
          const [left, top, width, height] = spot
          const locked = !!entry_.locked?.includes(p)
          // A steady tilt and nudge per photo, as if glued in by hand
          const n = [...p.slice(0, 8)].reduce((a, c) => a + c.charCodeAt(0) * 7, 0)
          const angle = (spin?.name === p ? spin.angle : entry_.angles?.[p]) ?? (n % 11) - 5
          return (
            <div key={p} className="spot" style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%`, zIndex: drag?.name === p || spin?.name === p ? 5 : undefined }}>
              <figure className={`print group ${live && !locked ? 'movable' : ''}`} data-move={live && !locked ? '' : undefined}
                onPointerDown={live && !locked ? (ev) => move(ev, entry_, p, spot) : undefined} style={{ transform: `rotate(${angle}deg)`, ['--r' as string]: RATIOS.get(p) ?? 1, ['--glue' as string]: GLUE[n % GLUE.length] }}>
                <img src={`paths-media://media/${p}`} alt="Journal photo" draggable={false} decoding="sync"
                  onLoad={(ev) => { const img = ev.currentTarget, r = img.naturalWidth / img.naturalHeight; RATIOS.set(p, r); img.parentElement!.style.setProperty('--r', String(r)) }} />
                {live && !locked && <button aria-label="Rotate photo" title="Drag to rotate, or use the arrow keys"
                  className="absolute -right-2 -bottom-2 grid size-6 cursor-grab touch-none place-items-center rounded-full bg-black/70 text-white opacity-0 group-hover:opacity-100 focus:opacity-100"
                  onPointerDown={(ev) => rotate(ev, entry_, p, angle)}
                  onKeyDown={(ev) => {
                    const step = ev.key === 'ArrowRight' ? 5 : ev.key === 'ArrowLeft' ? -5 : 0
                    if (!step) return
                    ev.preventDefault()
                    ev.stopPropagation()
                    change({ ...entry_, angles: { ...entry_.angles, [p]: (angle + step + 360) % 360 } })
                  }}><RotateCw size={13} /></button>}
                {live && !locked && <button aria-label="Remove photo" className="absolute -top-2 -right-2 size-6 rounded-full bg-black/70 text-white opacity-0 group-hover:opacity-100 focus:opacity-100"
                  onClick={() => { setUndo({ id: entry.id, name: p }); change({ ...entry, photos: entry.photos.filter((x) => x !== p) }) }}>×</button>}
              </figure>
            </div>
          )
        })}
      </div>
      {live && photos.length > 0 && (() => {
        const all = photos.every((p) => entry_.locked?.includes(p))
        return (
          <button aria-label={all ? 'Unlock photos' : 'Lock photos'} title={all ? 'Unlock photos' : 'Lock photos'} aria-pressed={all}
            className={`absolute top-2 right-3 z-10 grid size-7 place-items-center rounded-full hover:bg-black/10 ${all ? '' : 'opacity-60'}`}
            onClick={() => change(all
              ? { ...entry_, locked: entry_.locked?.filter((p) => !photos.includes(p)) }
              : { ...entry_, locked: [...new Set([...(entry_.locked ?? []), ...photos])],
                  spots: { ...entry_.spots, ...Object.fromEntries(photos.map((p, i) => [p, entry_.spots?.[p] ?? SPOTS[photos.length - 1][i]])) } })}>
            {all ? <Lock size={17} /> : <LockOpen size={17} />}
          </button>
        )
      })()}
      <label title="Add photos" className="absolute top-2 left-2 z-10 grid size-7 cursor-pointer place-items-center rounded-full opacity-60 hover:bg-black/10 hover:opacity-100 focus-within:opacity-100">
        <Plus size={18} />
        {live && <input type="file" multiple aria-label="Add photos" accept=".jpg,.jpeg,.png,.webp,.gif" className="sr-only" disabled={!ready} onChange={pick} />}
      </label>
    </article>
  )
  const leftPage = ({ entry: e, sheet: n }: Sheet, live: boolean) => photoPage('leaf-l', e, e.photos.slice(n * 4, n * 4 + 4), live)
  const writingPage = ({ entry: e, sheet: n }: Sheet, live: boolean) => {
    const text = n === 0 ? e.text : e.more?.[n - 1] ?? ''
    const write = (value: string) => change(n === 0 ? { ...e, text: value }
      : { ...e, more: Array.from({ length: Math.max(n, e.more?.length ?? 0) }, (_, i) => (i === n - 1 ? value : e.more?.[i] ?? '')) })
    return (
      <article className="leaf leaf-r flex flex-col gap-2">
        <div className="mb-4 flex items-center justify-between gap-2">
          <span className="date">{format(parseISO(e.date), 'EEEE, d MMMM yyyy')}</span>
          {n === 0 && <select aria-label="Mood" className="bg-transparent" disabled={!ready} value={e.mood} onChange={(ev) => change({ ...e, mood: ev.target.value })}>
            <option value="">Mood</option>{MOODS.map((m) => <option key={m}>{m}</option>)}
          </select>}
        </div>
        {n === 0 && e.title && <strong className="hand">{e.title}</strong>}
        {live ? <InkArea aria-label="Journal page" placeholder="Write here…" readOnly={!ready} maxLength={30000} value={text} onChange={(ev) => write(ev.target.value)} />
          : <div className="hand min-h-0 flex-1 overflow-hidden whitespace-pre-wrap break-words">{text}</div>}
      </article>
    )
  }
  // Swipe with a mouse or finger drag, or a two-finger touchpad swipe
  const openRef = useRef(open)
  openRef.current = open
  const indexRef = useRef(index)
  indexRef.current = index
  function startSwipe(e: React.PointerEvent) {
    if (e.button !== 0 || (e.target as HTMLElement).closest('textarea, button, label, select, input, [data-move]')) return
    const x = e.clientX, y = e.clientY
    const stop = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
    }
    const onMove = (m: PointerEvent) => {
      const dx = m.clientX - x
      if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(m.clientY - y)) return
      stop()
      openRef.current(indexRef.current - Math.sign(dx))
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
  }
  // One turn per gesture: after turning, wait until the touchpad has been quiet, momentum included
  const wheel = useRef({ x: 0, y: 0, time: 0, turned: false })
  const onWheel = (e: React.WheelEvent) => {
    const w = wheel.current
    if (e.timeStamp - w.time > 220) { w.x = 0; w.y = 0; w.turned = false }
    w.time = e.timeStamp
    if (w.turned || flip) { w.turned = true; return }
    w.x += e.deltaX
    w.y += e.deltaY
    if (Math.abs(w.x) > 60 && Math.abs(w.x) > Math.abs(w.y) * 1.5) { w.turned = true; open(index + Math.sign(w.x)) }
  }
  useEffect(() => {
    for (const s of sheets.slice(Math.max(0, index - 1), index + 2)) s.entry.photos.slice(s.sheet * 4, s.sheet * 4 + 4).forEach(preload)
  })
  const now = { entry, sheet }
  const under = { left: flip && !flip.landed && flip.dir > 0 ? flip.from : now, right: flip && !flip.landed && flip.dir < 0 ? flip.from : now }
  const written = entries.filter((e) => items.includes(e) && `${e.date} ${e.title} ${e.text} ${e.more?.join(' ') ?? ''}`.toLowerCase().includes(query.toLowerCase()))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-3xl font-bold">Journal</h1>
        {undo && <button className="chip" onClick={() => {
          const e = latest.current.find((i) => i.id === undo.id) ?? blank(undo.id.slice(4))
          change({ ...e, photos: [...e.photos, undo.name] }); setUndo(null)
        }}>Undo remove photo</button>}
        <div className="relative">
          <input className="field !w-56" placeholder="Type a date or search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setQuery(''); if (e.key === 'Enter') goToDate() }} />
          {query && (
            <div className="float absolute right-0 z-20 mt-2 max-h-72 w-72 overflow-auto rounded-2xl p-2">
              {target && <button className="item font-bold" onClick={goToDate}>Open {format(parseISO(target), 'd MMM yyyy')}</button>}
              {written.map((e) => <button key={e.id} className="item" onClick={() => { open(sheets.findIndex((s) => s.entry.id === e.id)); setQuery('') }}>
                <span className="whitespace-nowrap">{format(parseISO(e.date), 'd MMM yy')}</span><span className="truncate text-(--cb-muted)">{e.text || e.title || 'Photos'}</span></button>)}
              {!written.length && !target && <p className="p-2">No pages found.</p>}
            </div>
          )}
        </div>
        <button className="chip" aria-label="Previous page" disabled={index === 0} onClick={() => open(index - 1)}><ChevronLeft size={16} /></button>
        <button className="chip" aria-label="Next page" disabled={index === sheets.length - 1} onClick={() => open(index + 1)}><ChevronRight size={16} /></button>
      </div>
      {(error || problem) && <p role="alert" className="text-(--cb-down)">{error || problem}</p>}
      <div className="book" onWheel={onWheel}
        onPointerDown={startSwipe}>
        <div className="side-l" key={`l ${under.left.entry.id} ${under.left.sheet}`}>{leftPage(under.left, !flip)}</div>
        <div key="right" ref={rightPage} className="spine side-r">
          <div key={`${under.right.entry.id} ${under.right.sheet}`}>{writingPage(under.right, !flip)}</div>
          {flip && <PageFlip key={flip.n} width={flip.width} reverse={flip.dir < 0} onLand={() => setFlip((f) => f && { ...f, landed: true })} onDone={() => setFlip(null)}
            front={writingPage(flip.dir > 0 ? flip.from : now, false)} back={leftPage(flip.dir > 0 ? now : flip.from, false)} />}
        </div>
      </div>
    </div>
  )
}
