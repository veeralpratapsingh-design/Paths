import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { format, parseISO } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import '@fontsource/caveat/600.css'
import { Modal, useCtrlN, useItems } from '@/items'

type Entry = { id: string; title: string; date: string; text: string; mood: string; photos: string[]; audio: string[]; place: string; lat: string; lng: string; created: string }
const MOODS = ['😄 Great', '🙂 Good', '😐 Okay', '😔 Low', '😣 Rough']
const src = (name: string) => `paths-media://media/${name}`
const blank = (): Entry => ({ id: crypto.randomUUID(), title: '', date: format(new Date(), 'yyyy-MM-dd'), text: '', mood: '', photos: [], audio: [], place: '', lat: '', lng: '', created: new Date().toISOString() })

export default function Journal() {
  const { items, save, remove, error } = useItems<Entry>('journal')
  const [picked, setPicked] = useState('')
  const [turn, setTurn] = useState('')
  const [query, setQuery] = useState('')
  const [edit, setEdit] = useState<Entry | null>(null)
  const [recording, setRecording] = useState(false)
  const [problem, setProblem] = useState('')
  const recorder = useRef<MediaRecorder | null>(null)
  useCtrlN(() => setEdit(blank()))
  useEffect(() => () => recorder.current?.stream.getTracks().forEach((t) => t.stop()), [])

  const shown = items
    .filter((e) => [e.title, e.text, e.place, e.mood, e.date].join(' ').toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => `${a.date} ${a.created}`.localeCompare(`${b.date} ${b.created}`))
  const found = shown.findIndex((e) => e.id === picked)
  const index = found < 0 ? shown.length - 1 : found
  const entry = shown[index]
  const open = (i: number) => { if (shown[i] && i !== index) { setTurn(i > index ? 'turn-next' : 'turn-prev'); setPicked(shown[i].id) } }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (edit || (e.target as HTMLElement).closest('input, textarea, audio')) return
      if (e.key === 'ArrowLeft') open(index - 1)
      if (e.key === 'ArrowRight') open(index + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const patch = (p: Partial<Entry>) => setEdit((e) => e && { ...e, ...p })
  const attach = (field: 'photos' | 'audio', name: string) => setEdit((e) => e && { ...e, [field]: [...e[field], name] })
  async function store(field: 'photos' | 'audio', blob: Blob, ext: string) {
    try { attach(field, await window.paths.saveMedia(new Uint8Array(await blob.arrayBuffer()), ext)); setProblem('') }
    catch { setProblem('That file could not be saved. Check its type and that it is under 50 MB.') }
  }
  async function pick(field: 'photos' | 'audio', e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    for (const f of files) await store(field, f, f.name.split('.').pop() ?? '')
  }
  const stop = () => { if (recorder.current?.state === 'recording') recorder.current.stop(); setRecording(false) }
  async function record() {
    if (recording) return stop()
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const rec = new MediaRecorder(stream, { mimeType: 'audio/webm' })
      const chunks: Blob[] = []
      rec.ondataavailable = (e) => chunks.push(e.data)
      rec.onstop = () => { stream.getTracks().forEach((t) => t.stop()); store('audio', new Blob(chunks), 'webm') }
      rec.start()
      recorder.current = rec
      setRecording(true)
    } catch { setProblem('Microphone not available. Check Windows microphone privacy settings.') }
  }
  const close = () => { if (recorder.current) recorder.current.onstop = null; recorder.current?.stream.getTracks().forEach((t) => t.stop()); setRecording(false); setProblem(''); setEdit(null) }
  const existing = edit && items.some((e) => e.id === edit.id)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-3xl font-bold">Journal</h1>
        <input className="field !w-64" placeholder="Search entries" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button className="chip chip-on" onClick={() => setEdit(blank())}>New entry</button>
      </div>
      {error && <p role="alert" className="text-(--cb-down)">{error}</p>}
      {!entry ? <p>{query ? 'No entries match your search.' : 'No entries yet. Press Ctrl+N to write your first one.'}</p> : <>
        <div key={entry.id} className={`book ${turn}`}>
          <article className="leaf space-y-3">
            <div className="hand">{format(parseISO(entry.date), 'EEEE, d MMMM yyyy')}</div>
            <div>{[entry.mood, entry.place, entry.lat && entry.lng && `${entry.lat}, ${entry.lng}`].filter(Boolean).join(' · ')}</div>
            <div className="grid grid-cols-2 gap-3">
              {entry.photos.map((p, i) => <figure key={p} className={`bg-white p-2 pb-6 shadow-lg ${i % 2 ? 'rotate-2' : '-rotate-2'}`}><img src={src(p)} alt={`Photo ${i + 1}`} className="w-full" /></figure>)}
            </div>
            {entry.audio.map((a) => <audio key={a} controls src={src(a)} className="w-full" />)}
          </article>
          <article className="leaf">
            <h2 className="hand !text-3xl">{entry.title}</h2>
            <p className="hand whitespace-pre-wrap">{entry.text}</p>
          </article>
        </div>
        <div className="flex items-center justify-center gap-3">
          <button className="chip" aria-label="Previous entry" disabled={index === 0} onClick={() => open(index - 1)}><ChevronLeft size={16} /></button>
          <span>{index + 1} of {shown.length}</span>
          <button className="chip" aria-label="Next entry" disabled={index === shown.length - 1} onClick={() => open(index + 1)}><ChevronRight size={16} /></button>
          <button className="chip" onClick={() => setEdit(entry)}>Edit entry</button>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2" aria-label="Timeline">
          {shown.map((e, i) => <button key={e.id} className={`chip ${i === index ? 'chip-on' : ''}`} onClick={() => open(i)}>{format(parseISO(e.date), 'd MMM yy')} · {e.title}</button>)}
        </div>
      </>}
      {edit && (
        <Modal title={existing ? 'Edit entry' : 'New entry'} onClose={close}
          onSave={() => { if (recording) return setProblem('Stop the recording before saving.'); if (edit.title.trim()) { save(edit); setPicked(edit.id); setQuery(''); close() } }}
          onDelete={existing ? () => { remove(edit.id); close() } : undefined}>
          <input autoFocus required className="field" placeholder="Title" value={edit.title} onChange={(e) => patch({ title: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <input type="date" required aria-label="Date" className="field" value={edit.date} onChange={(e) => patch({ date: e.target.value })} />
            <select className="field" aria-label="Mood" value={edit.mood} onChange={(e) => patch({ mood: e.target.value })}>
              <option value="">Mood</option>{MOODS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </div>
          <textarea className="field !h-40 py-2" placeholder="What happened today?" maxLength={50000} value={edit.text} onChange={(e) => patch({ text: e.target.value })} />
          <input className="field" placeholder="Place name" value={edit.place} onChange={(e) => patch({ place: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <input type="number" step="any" min={-90} max={90} className="field" placeholder="Latitude (optional)" value={edit.lat} onChange={(e) => patch({ lat: e.target.value })} />
            <input type="number" step="any" min={-180} max={180} className="field" placeholder="Longitude (optional)" value={edit.lng} onChange={(e) => patch({ lng: e.target.value })} />
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="chip cursor-pointer">Add photos<input type="file" multiple accept=".jpg,.jpeg,.png,.webp,.gif" className="sr-only" onChange={(e) => pick('photos', e)} /></label>
            <label className="chip cursor-pointer">Import audio<input type="file" multiple accept=".mp3,.wav,.m4a,.ogg,.webm" className="sr-only" onChange={(e) => pick('audio', e)} /></label>
            <button type="button" className={`chip ${recording ? 'chip-on' : ''}`} onClick={record}>{recording ? 'Stop recording' : 'Record audio'}</button>
          </div>
          <div className="flex flex-wrap gap-2">
            {edit.photos.map((p) => <button type="button" key={p} aria-label="Remove photo" onClick={() => patch({ photos: edit.photos.filter((x) => x !== p) })}><img src={src(p)} alt="" className="size-16 rounded-lg object-cover" /><span className="text-xs">Remove</span></button>)}
          </div>
          {edit.audio.map((a) => <div key={a} className="flex items-center gap-2"><audio controls src={src(a)} className="min-w-0 flex-1" /><button type="button" className="chip" onClick={() => patch({ audio: edit.audio.filter((x) => x !== a) })}>Remove</button></div>)}
          {problem && <p role="alert" className="text-(--cb-down)">{problem}</p>}
        </Modal>
      )}
    </div>
  )
}
