import { useState } from 'react'
import { useNavigate } from 'react-router'
import { addDays, addMonths, addWeeks, addYears, endOfMonth, endOfWeek, format, isSameMonth, parseISO, startOfMonth, startOfWeek } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Modal, useCtrlN, useItems } from '@/items'
import { occursOn, type CalEvent } from '../../../shared/events'

type Task = { id: string; title: string; due: string; status: string }
type View = 'month' | 'week' | 'day' | 'year'
const COLORS: Record<string, string> = {
  sky: 'bg-sky-200/60 text-sky-950 dark:bg-sky-400/25 dark:text-sky-200',
  amber: 'bg-amber-200/60 text-amber-950 dark:bg-amber-400/25 dark:text-amber-200',
  violet: 'bg-violet-200/60 text-violet-950 dark:bg-violet-400/25 dark:text-violet-200',
  rose: 'bg-rose-200/60 text-rose-950 dark:bg-rose-400/25 dark:text-rose-200',
  emerald: 'bg-emerald-200/60 text-emerald-950 dark:bg-emerald-400/25 dark:text-emerald-200'
}
const HOUR = 48
const key = (d: Date) => format(d, 'yyyy-MM-dd')
const mins = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3)
const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const blank = (date: string, start = '', end = ''): CalEvent => ({ id: crypto.randomUUID(), title: '', date, start, end, color: 'sky',
  location: '', notes: '', repeat: '', every: 1, remind: -1, taskId: '' })
const range = (from: Date, to: Date) => { const out: Date[] = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out }
const grid = (m: Date) => range(startOfWeek(startOfMonth(m), { weekStartsOn: 1 }), endOfWeek(endOfMonth(m), { weekStartsOn: 1 }))

// Side-by-side lanes for events that overlap
function layout(events: CalEvent[]) {
  const out: { e: CalEvent; lane: number; lanes: number }[] = []
  let group: typeof out = [], ends: number[] = [], until = 0
  const flush = () => { group.forEach((g) => (g.lanes = ends.length)); group = []; ends = [] }
  for (const e of [...events].sort((a, b) => a.start.localeCompare(b.start))) {
    if (mins(e.start) >= until) flush()
    let lane = ends.findIndex((end) => end <= mins(e.start))
    if (lane < 0) lane = ends.length
    ends[lane] = mins(e.end)
    until = Math.max(until, mins(e.end))
    const item = { e, lane, lanes: 1 }
    group.push(item); out.push(item)
  }
  flush()
  return out
}

export default function Calendar() {
  const { items, save, remove, error } = useItems<CalEvent>('event')
  const tasks = useItems<Task>('task').items
  const [view, setView] = useState<View>('month')
  const [date, setDate] = useState(new Date())
  const [edit, setEdit] = useState<CalEvent | null>(null)
  const [drag, setDrag] = useState<{ day: string; from: number; to: number } | null>(null)
  const go = useNavigate()
  useCtrlN(() => setEdit(blank(key(date))))

  const on = (day: string) => items.filter((e) => occursOn(e, day)).sort((a, b) => a.start.localeCompare(b.start))
  const due = (day: string) => tasks.filter((t) => t.due === day && t.status !== 'done')
  const step = { month: addMonths, week: addWeeks, day: addDays, year: addYears }[view]
  const patch = (p: Partial<CalEvent>) => setEdit((e) => e && { ...e, ...p })
  const chip = (e: CalEvent) => (
    <button key={e.id} className={`block w-full truncate rounded-md px-1.5 text-left text-xs ${COLORS[e.color]}`}
      onClick={(ev) => { ev.stopPropagation(); setEdit(e) }}>{e.start} {e.title}</button>
  )
  const taskChip = (t: Task) => (
    <button key={t.id} className="block w-full truncate rounded-md border border-(--cb-line-2) px-1.5 text-left text-xs"
      onClick={(ev) => { ev.stopPropagation(); go('/tasks') }}>Due: {t.title}</button>
  )
  const days = view === 'day' ? [date] : range(startOfWeek(date, { weekStartsOn: 1 }), endOfWeek(date, { weekStartsOn: 1 }))
  const slot = (ev: React.PointerEvent) => Math.min(47, Math.max(0, Math.floor((ev.clientY - ev.currentTarget.getBoundingClientRect().top) / (HOUR / 2)))) * 30
  const existing = edit && items.some((e) => e.id === edit.id)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-3xl font-bold">{format(date, view === 'year' ? 'yyyy' : view === 'day' ? 'd MMMM yyyy' : 'MMMM yyyy')}</h1>
        <button className="chip" aria-label="Previous" onClick={() => setDate(step(date, -1))}><ChevronLeft size={16} /></button>
        <button className="chip" onClick={() => setDate(new Date())}>Today</button>
        <button className="chip" aria-label="Next" onClick={() => setDate(step(date, 1))}><ChevronRight size={16} /></button>
        {(['month', 'week', 'day', 'year'] as View[]).map((v) => <button key={v} className={`chip capitalize ${view === v ? 'chip-on' : ''}`} onClick={() => setView(v)}>{v}</button>)}
        <button className="chip" onClick={() => window.paths.testReminder()}>Test reminder</button>
        <button className="chip chip-on" onClick={() => setEdit(blank(key(date)))}>Add event</button>
      </div>
      {error && <p role="alert" className="text-(--cb-down)">{error}</p>}

      {view === 'month' && (
        <div className="grid grid-cols-7 gap-px overflow-hidden rounded-2xl border border-(--cb-line) bg-(--cb-line)">
          {grid(date).slice(0, 7).map((d) => <div key={key(d)} className="bg-(--cb-float) p-2 text-center font-bold">{format(d, 'EEE')}</div>)}
          {grid(date).map((d) => (
            <div key={key(d)} className={`min-h-24 space-y-0.5 bg-(--cb-float) p-1 ${isSameMonth(d, date) ? '' : 'opacity-50'}`} onClick={() => setEdit(blank(key(d)))}>
              <button className={`size-6 rounded-full text-xs ${key(d) === key(new Date()) ? 'chip-on' : ''}`}
                onClick={(e) => { e.stopPropagation(); setDate(d); setView('day') }}>{d.getDate()}</button>
              {on(key(d)).map(chip)}
              {due(key(d)).map(taskChip)}
            </div>
          ))}
        </div>
      )}

      {(view === 'week' || view === 'day') && (
        <div className="grid" style={{ gridTemplateColumns: `3rem repeat(${days.length}, minmax(0, 1fr))` }}>
          <div />
          {days.map((d) => (
            <div key={key(d)} className="space-y-0.5 border-l border-(--cb-line) p-1">
              <div className="text-center font-bold">{format(d, 'EEE d')}</div>
              {on(key(d)).filter((e) => !e.start).map(chip)}
              {due(key(d)).map(taskChip)}
            </div>
          ))}
          <div>{Array.from({ length: 24 }, (_, h) => <div key={h} className="text-xs text-(--cb-muted)" style={{ height: HOUR }}>{clock(h * 60)}</div>)}</div>
          {days.map((d) => {
            const day = key(d)
            return (
              <div key={day} className="relative touch-none border-l border-(--cb-line) select-none"
                style={{ height: 24 * HOUR, background: `repeating-linear-gradient(to bottom, var(--cb-line) 0 1px, transparent 1px ${HOUR}px)` }}
                onPointerDown={(e) => { if (e.button !== 0 || e.target !== e.currentTarget) return; e.currentTarget.setPointerCapture(e.pointerId); setDrag({ day, from: slot(e), to: slot(e) }) }}
                onPointerMove={(e) => { if (drag?.day === day) setDrag({ ...drag, to: slot(e) }) }}
                onPointerCancel={() => setDrag(null)}
                onPointerUp={() => {
                  if (!drag) return
                  setEdit(blank(day, clock(Math.min(drag.from, drag.to)), clock(Math.min(1439, Math.max(drag.from, drag.to) + 30))))
                  setDrag(null)
                }}>
                {layout(on(day).filter((e) => e.start)).map(({ e, lane, lanes }) => (
                  <button key={e.id} onClick={() => setEdit(e)} className={`absolute overflow-hidden rounded-lg px-1.5 text-left text-xs ${COLORS[e.color]}`}
                    style={{ top: (mins(e.start) / 60) * HOUR, height: Math.max(20, ((mins(e.end) - mins(e.start)) / 60) * HOUR - 2), left: `${(lane / lanes) * 100}%`, width: `${100 / lanes}%` }}>
                    <b>{e.title}</b><div>{e.start} to {e.end}</div>
                  </button>
                ))}
                {drag?.day === day && <div className="pointer-events-none absolute inset-x-0 rounded-lg border border-dashed border-sky-400 bg-sky-400/20"
                  style={{ top: (Math.min(drag.from, drag.to) / 60) * HOUR, height: ((Math.abs(drag.to - drag.from) + 30) / 60) * HOUR }} />}
              </div>
            )
          })}
        </div>
      )}

      {view === 'year' && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-4">
          {Array.from({ length: 12 }, (_, i) => new Date(date.getFullYear(), i, 1)).map((m) => (
            <section key={key(m)} className="rounded-2xl border border-(--cb-line) p-3">
              <button className="font-bold" onClick={() => { setDate(m); setView('month') }}>{format(m, 'MMMM')}</button>
              <div className="grid grid-cols-7 text-center text-xs">
                {grid(m).map((d) => !isSameMonth(d, m) ? <span key={key(d)} /> : (
                  <button key={key(d)} onClick={() => { setDate(d); setView('day') }}
                    className={`rounded-full py-1 ${key(d) === key(new Date()) ? 'chip-on' : on(key(d)).length || due(key(d)).length ? 'bg-sky-400/30' : ''}`}>{d.getDate()}</button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {edit && (
        <Modal title={existing ? 'Edit event' : 'New event'} onClose={() => setEdit(null)}
          onSave={() => { if (edit.title.trim() && (!edit.start || edit.end > edit.start)) { save(edit); setDate(parseISO(edit.date)); setEdit(null) } }}
          onDelete={existing ? () => { remove(edit.id); setEdit(null) } : undefined}>
          <select className="field" aria-label="Link a task" value={edit.taskId}
            onChange={(e) => patch({ taskId: e.target.value, title: edit.title || (tasks.find((t) => t.id === e.target.value)?.title ?? '') })}>
            <option value="">No linked task</option>{tasks.filter((t) => t.status !== 'done' || t.id === edit.taskId).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
          </select>
          <input autoFocus required className="field" placeholder="Title" value={edit.title} onChange={(e) => patch({ title: e.target.value })} />
          <input type="date" required aria-label="Date" className="field" value={edit.date} onChange={(e) => patch({ date: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <label>Starts (empty for all day)<input type="time" className="field" value={edit.start} onChange={(e) => patch({ start: e.target.value, end: e.target.value ? edit.end || clock(Math.min(1439, mins(e.target.value) + 60)) : '' })} /></label>
            <label>Ends<input type="time" className="field" required={!!edit.start} min={edit.start} value={edit.end} onChange={(e) => patch({ end: e.target.value })} /></label>
            <select className="field" aria-label="Repeat" value={edit.repeat} onChange={(e) => patch({ repeat: e.target.value as CalEvent['repeat'] })}>
              <option value="">Does not repeat</option><option value="day">Daily</option><option value="week">Weekly</option><option value="month">Monthly</option><option value="year">Yearly</option>
            </select>
            {edit.repeat && <label className="flex items-center gap-2">Every<input type="number" min={1} max={365} className="field" value={edit.every} onChange={(e) => patch({ every: Math.max(1, Math.floor(+e.target.value)) })} /></label>}
            <select className="field" aria-label="Reminder" value={edit.remind} onChange={(e) => patch({ remind: +e.target.value })}>
              <option value={-1}>No reminder</option><option value={0}>At start</option><option value={5}>5 minutes before</option><option value={10}>10 minutes before</option>
              <option value={30}>30 minutes before</option><option value={60}>1 hour before</option><option value={1440}>1 day before</option>
            </select>
          </div>
          <div className="flex gap-2">{Object.keys(COLORS).map((c) => <button type="button" key={c} aria-pressed={edit.color === c} onClick={() => patch({ color: c })}
            className={`chip capitalize ${COLORS[c]} ${edit.color === c ? 'ring-2 ring-(--cb-text)' : ''}`}>{c}</button>)}</div>
          <input className="field" placeholder="Location" value={edit.location} onChange={(e) => patch({ location: e.target.value })} />
          <textarea className="field !h-20 py-2" placeholder="Notes" value={edit.notes} onChange={(e) => patch({ notes: e.target.value })} />
          {edit.repeat && existing && <p className="text-xs text-(--cb-muted)">Saving or deleting changes every repeat of this event.</p>}
        </Modal>
      )}
    </div>
  )
}
