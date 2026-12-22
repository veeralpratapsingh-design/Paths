import { useState } from 'react'
import { addDays, addMonths, addWeeks, addYears, format, getDaysInMonth, parseISO, setDate } from 'date-fns'
import { Modal, useCtrlN, useItems } from '@/items'

type Unit = 'day' | 'week' | 'month' | 'year'
type Status = 'todo' | 'doing' | 'done'
type Task = {
  id: string; title: string; notes: string; due: string; time: string; tags: string; project: string
  priority: number; status: Status; subtasks: { title: string; done: boolean }[]
  repeat: { unit: Unit; every: number; day?: number } | null; spawned?: boolean; created: string
}
const PRIORITY = ['Urgent', 'High', 'Medium', 'Low']
const COLUMNS: [Status, string, string][] = [['todo', 'Todo', 'bg-zinc-400'], ['doing', 'In progress', 'bg-amber-400'], ['done', 'Done', 'bg-emerald-500']]
const ADD = { day: addDays, week: addWeeks, month: addMonths, year: addYears }
const today = () => format(new Date(), 'yyyy-MM-dd')
const blank = (status: Status = 'todo'): Task => ({ id: crypto.randomUUID(), title: '', notes: '', due: '', time: '', tags: '',
  project: '', priority: 2, status, subtasks: [], repeat: null, created: new Date().toISOString() })
const overdue = (t: Task) => t.status !== 'done' && !!t.due &&
  (t.due < today() || (t.due === today() && !!t.time && t.time < format(new Date(), 'HH:mm')))

function nextTask(t: Task): Task {
  const { unit, every } = t.repeat!
  const from = parseISO(t.due || today())
  const day = t.repeat!.day ?? from.getDate()
  let next = ADD[unit](from, every)
  if (unit === 'month' || unit === 'year') next = setDate(next, Math.min(day, getDaysInMonth(next)))
  return { ...t, id: crypto.randomUUID(), status: 'todo', due: format(next, 'yyyy-MM-dd'), repeat: { unit, every, day },
    spawned: false, subtasks: t.subtasks.map((s) => ({ ...s, done: false })), created: new Date().toISOString() }
}

export default function Tasks() {
  const { items, save, remove, error } = useItems<Task>('task')
  const [edit, setEdit] = useState<Task | null>(null)
  const [mode, setMode] = useState<'board' | 'list'>('board')
  const [view, setView] = useState('All')
  const [query, setQuery] = useState('')
  const [priority, setPriority] = useState(-1)
  const [sort, setSort] = useState('due')
  const [drag, setDrag] = useState('')
  const [sub, setSub] = useState('')
  useCtrlN(() => setEdit(blank()))

  function commit(t: Task) {
    if (t.status === 'done' && t.repeat && !t.spawned) { save(nextTask(t)); t = { ...t, spawned: true } }
    save(t)
  }
  const patch = (p: Partial<Task>) => setEdit((e) => e && { ...e, ...p })
  const shown = items
    .filter((t) => [t.title, t.notes, t.tags, t.project].join(' ').toLowerCase().includes(query.toLowerCase()))
    .filter((t) => priority < 0 || t.priority === priority)
    .filter((t) => view === 'All' || (view === 'Overdue' ? overdue(t) : t.status !== 'done' && (view === 'Today' ? t.due === today() : t.due > today())))
    .sort((a, b) => sort === 'priority' ? a.priority - b.priority : sort === 'title' ? a.title.localeCompare(b.title)
      : sort === 'newest' ? b.created.localeCompare(a.created) : `${a.due || '9999'} ${a.time}`.localeCompare(`${b.due || '9999'} ${b.time}`))

  const card = (t: Task) => (
    <div key={t.id} draggable onDragStart={(e) => { e.dataTransfer.setData('text/plain', t.id); setDrag(t.id) }} onDragEnd={() => setDrag('')}
      className={`flex items-start gap-2 rounded-xl border border-(--cb-line) bg-(--cb-float) p-2.5 ${drag === t.id ? 'opacity-40' : ''}`}>
      <input type="checkbox" aria-label={`Done: ${t.title}`} className="mt-1" checked={t.status === 'done'}
        onChange={(e) => commit({ ...t, status: e.target.checked ? 'done' : 'todo' })} />
      <button className="min-w-0 flex-1 text-left" onClick={() => setEdit(t)}>
        <div className={t.status === 'done' ? 'line-through opacity-60' : ''}>{t.title}</div>
        <div className="flex flex-wrap gap-x-3 text-xs text-(--cb-muted)">
          <span>{PRIORITY[t.priority]}</span>
          {t.due && <span className={overdue(t) ? 'text-(--cb-down)' : ''}>{format(parseISO(t.due), 'd MMM')} {t.time}</span>}
          {t.subtasks.length > 0 && <span>{t.subtasks.filter((s) => s.done).length}/{t.subtasks.length} subtasks</span>}
          {t.project && <span>{t.project}</span>}
          {t.tags && <span>{t.tags}</span>}
          {t.repeat && <span>Repeats</span>}
        </div>
      </button>
    </div>
  )
  const done = items.filter((t) => t.status === 'done').length

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-3xl font-bold">Tasks <span className="text-sm text-(--cb-muted)">{done} of {items.length} done</span></h1>
        {['All', 'Today', 'Upcoming', 'Overdue'].map((v) => <button key={v} className={`chip ${view === v ? 'chip-on' : ''}`} onClick={() => setView(v)}>{v}</button>)}
        <button className="chip" onClick={() => setMode(mode === 'board' ? 'list' : 'board')}>{mode === 'board' ? 'List view' : 'Board view'}</button>
        <button className="chip chip-on" onClick={() => setEdit(blank())}>Add task</button>
      </div>
      <div className="grid grid-cols-[1fr_10rem_10rem] gap-2">
        <input className="field" placeholder="Search tasks, tags, projects" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select className="field" aria-label="Priority filter" value={priority} onChange={(e) => setPriority(+e.target.value)}>
          <option value={-1}>All priorities</option>{PRIORITY.map((p, i) => <option key={p} value={i}>{p}</option>)}
        </select>
        <select className="field" aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="due">By due date</option><option value="priority">By priority</option><option value="title">By title</option><option value="newest">Newest first</option>
        </select>
      </div>
      {error && <p role="alert" className="text-(--cb-down)">{error}</p>}
      {mode === 'list' ? <div className="space-y-2">{shown.map(card)}{!shown.length && <p>No tasks here. Press Ctrl+N to add one.</p>}</div> : (
        <div className="grid grid-cols-3 gap-3">
          {COLUMNS.map(([status, label, dot]) => (
            <section key={status} className="space-y-2 rounded-2xl bg-(--cb-well) p-2" onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { const t = items.find((i) => i.id === e.dataTransfer.getData('text/plain')); if (t) commit({ ...t, status }); setDrag('') }}>
              <h2 className="flex items-center gap-2 px-1 font-bold"><i className={`size-2 rounded-full ${dot}`} />{label} <span className="text-(--cb-muted)">{shown.filter((t) => t.status === status).length}</span></h2>
              {shown.filter((t) => t.status === status).map(card)}
              <button className="item text-(--cb-muted)" onClick={() => setEdit(blank(status))}>+ Add task</button>
            </section>
          ))}
        </div>
      )}
      {edit && (
        <Modal title={items.some((t) => t.id === edit.id) ? 'Edit task' : 'New task'} onClose={() => setEdit(null)}
          onSave={() => { if (edit.title.trim()) { commit(edit); setEdit(null) } }}
          onDelete={items.some((t) => t.id === edit.id) ? () => { remove(edit.id); setEdit(null) } : undefined}>
          <input autoFocus required className="field" placeholder="Title" value={edit.title} onChange={(e) => patch({ title: e.target.value })} />
          <textarea className="field !h-20 py-2" placeholder="Notes" value={edit.notes} onChange={(e) => patch({ notes: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <input type="date" aria-label="Due date" className="field" value={edit.due} onChange={(e) => patch({ due: e.target.value, repeat: edit.repeat && { unit: edit.repeat.unit, every: edit.repeat.every } })} />
            <input type="time" aria-label="Due time" className="field" value={edit.time} onChange={(e) => patch({ time: e.target.value })} />
            <input className="field" placeholder="Project" value={edit.project} onChange={(e) => patch({ project: e.target.value })} />
            <input className="field" placeholder="Tags, comma separated" value={edit.tags} onChange={(e) => patch({ tags: e.target.value })} />
            <select className="field" aria-label="Priority" value={edit.priority} onChange={(e) => patch({ priority: +e.target.value })}>
              {PRIORITY.map((p, i) => <option key={p} value={i}>{p}</option>)}
            </select>
            <select className="field" aria-label="Status" value={edit.status} onChange={(e) => patch({ status: e.target.value as Status })}>
              {COLUMNS.map(([s, l]) => <option key={s} value={s}>{l}</option>)}
            </select>
            <select className="field" aria-label="Repeat" value={edit.repeat?.unit ?? ''}
              onChange={(e) => patch({ repeat: e.target.value ? { unit: e.target.value as Unit, every: edit.repeat?.every ?? 1 } : null, spawned: false })}>
              <option value="">Does not repeat</option><option value="day">Daily</option><option value="week">Weekly</option><option value="month">Monthly</option><option value="year">Yearly</option>
            </select>
            {edit.repeat && <label className="flex items-center gap-2">Every
              <input type="number" min={1} max={365} className="field" value={edit.repeat.every}
                onChange={(e) => patch({ repeat: { ...edit.repeat!, every: Math.max(1, +e.target.value) } })} />{edit.repeat.unit}(s)</label>}
          </div>
          {edit.subtasks.map((s, i) => (
            <div key={i} className="flex items-center gap-2">
              <input type="checkbox" aria-label={s.title} checked={s.done} onChange={() => patch({ subtasks: edit.subtasks.map((x, j) => (j === i ? { ...x, done: !x.done } : x)) })} />
              <span className="flex-1">{s.title}</span>
              <button type="button" aria-label="Remove subtask" onClick={() => patch({ subtasks: edit.subtasks.filter((_, j) => j !== i) })}>×</button>
            </div>
          ))}
          <input className="field" placeholder="Add a subtask and press Enter" value={sub} onChange={(e) => setSub(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (sub.trim()) { patch({ subtasks: [...edit.subtasks, { title: sub.trim(), done: false }] }); setSub('') } } }} />
        </Modal>
      )}
    </div>
  )
}
