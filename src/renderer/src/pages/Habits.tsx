import { useState } from 'react'
import { addDays, endOfMonth, format, isSameMonth, parseISO, startOfMonth, subDays } from 'date-fns'
import HabitCalendar from '@/components/ui/v-calendar-16'
import { Modal, useCtrlN, useItems } from '@/items'

type Habit = { id: string; title: string; color: string; days: number[]; reminder: string; done: string[]; created: string }
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const key = (d: Date) => format(d, 'yyyy-MM-dd')
const blank = (): Habit => ({ id: crypto.randomUUID(), title: '', color: '#10b981', days: [0, 1, 2, 3, 4, 5, 6], reminder: '', done: [], created: key(new Date()) })
const start = (h: Habit) => [h.created, ...h.done].sort()[0]

function stats(h: Habit, month: Date) {
  const done = new Set(h.done), today = key(new Date())
  let run = 0, best = 0, due = 0, hit = 0
  for (let d = parseISO(start(h)); key(d) <= today; d = addDays(d, 1)) {
    const k = key(d), scheduled = h.days.includes(d.getDay())
    if (done.has(k)) run++
    else if (scheduled && k !== today) run = 0
    best = Math.max(best, run)
    if (scheduled && d >= startOfMonth(month) && d <= endOfMonth(month)) { due++; if (done.has(k)) hit++ }
  }
  return { current: run, best, rate: due ? Math.round((hit / due) * 100) : 0, count: h.done.filter((k) => isSameMonth(parseISO(k), month)).length }
}

export default function Habits() {
  const { items, save, remove, error } = useItems<Habit>('habit')
  const [picked, setPicked] = useState('')
  const [month, setMonth] = useState(new Date())
  const [edit, setEdit] = useState<Habit | null>(null)
  useCtrlN(() => setEdit(blank()))
  const habit = items.find((h) => h.id === picked) ?? items[0]
  const toggle = (h: Habit, d: Date) => save({ ...h, done: h.done.includes(key(d)) ? h.done.filter((k) => k !== key(d)) : [...h.done, key(d)] })
  const patch = (p: Partial<Habit>) => setEdit((e) => e && { ...e, ...p })
  const s = habit && stats(habit, month)
  const week = Array.from({ length: 7 }, (_, i) => subDays(new Date(), 6 - i))

  return (
    <div className="space-y-4">
      <div className="flex items-center">
        <h1 className="mr-auto text-3xl font-bold">Habits</h1>
        <button className="chip chip-on" onClick={() => setEdit(blank())}>Add habit</button>
      </div>
      {error && <p role="alert" className="text-(--cb-down)">{error}</p>}
      {!habit && <p>No habits yet. Press Ctrl+N to add one.</p>}
      <div className="flex flex-wrap items-start gap-6">
        <ul className="min-w-72 flex-1 space-y-2">
          {items.map((h) => (
            <li key={h.id} className={`flex items-center gap-3 rounded-2xl p-3 ${h.id === habit?.id ? 'bg-(--cb-well)' : ''}`}>
              <button aria-label={`Check in ${h.title} today`} aria-pressed={h.done.includes(key(new Date()))} onClick={() => toggle(h, new Date())}
                className="grid size-8 place-items-center rounded-full border-2 text-white" style={{ borderColor: h.color, background: h.done.includes(key(new Date())) ? h.color : 'transparent' }}>
                {h.done.includes(key(new Date())) && '✓'}
              </button>
              <button className="flex-1 text-left" onClick={() => setPicked(h.id)}>
                <div>{h.title}</div>
                <div className="flex gap-1" aria-hidden>{week.map((d) => <i key={key(d)} className="size-2 rounded-full" style={{ background: h.done.includes(key(d)) ? h.color : 'var(--cb-line-2)' }} />)}</div>
              </button>
              <button className="chip" onClick={() => setEdit(h)}>Edit</button>
            </li>
          ))}
        </ul>
        {habit && s && (
          <div className="space-y-3">
            <HabitCalendar done={habit.done} color={habit.color} month={month} onMonth={setMonth} onToggle={(d) => toggle(habit, d)} />
            <dl className="grid grid-cols-2 gap-x-6 gap-y-1 rounded-2xl border border-(--cb-line) p-4">
              <dt>Days completed this month</dt><dd className="font-bold">{s.count}</dd>
              <dt>Completion rate</dt><dd className="font-bold">{s.rate}%</dd>
              <dt>Current streak</dt><dd className="font-bold">{s.current}</dd>
              <dt>Best streak</dt><dd className="font-bold">{s.best}</dd>
            </dl>
          </div>
        )}
      </div>
      {edit && (
        <Modal title={items.some((h) => h.id === edit.id) ? 'Edit habit' : 'New habit'} onClose={() => setEdit(null)}
          onSave={() => { if (edit.title.trim() && edit.days.length) { save(edit); setPicked(edit.id); setEdit(null) } }}
          onDelete={items.some((h) => h.id === edit.id) ? () => { remove(edit.id); setEdit(null) } : undefined}>
          <input autoFocus required className="field" placeholder="Habit name" value={edit.title} onChange={(e) => patch({ title: e.target.value })} />
          <div className="flex flex-wrap gap-1">{WEEK.map((w, i) => <button type="button" key={w} aria-pressed={edit.days.includes(i)}
            className={`chip ${edit.days.includes(i) ? 'chip-on' : ''}`} onClick={() => patch({ days: edit.days.includes(i) ? edit.days.filter((d) => d !== i) : [...edit.days, i] })}>{w}</button>)}</div>
          <label className="flex items-center gap-3">Colour <input type="color" value={edit.color} onChange={(e) => patch({ color: e.target.value })} /></label>
          <label className="block">Reminder (optional)<input type="time" className="field" value={edit.reminder} onChange={(e) => patch({ reminder: e.target.value })} /></label>
        </Modal>
      )}
    </div>
  )
}
