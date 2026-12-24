import { useEffect, useState } from 'react'
import { NavLink, Route, Routes, useNavigate } from 'react-router'
import Tasks from '@/pages/Tasks'
import Habits from '@/pages/Habits'
import Calendar from '@/pages/Calendar'
import Journal from '@/pages/Journal'
import Storage from '@/pages/Storage'
import Profile from '@/components/Profile'
import { useSettings } from '@/store'

const TABS = [
  ['Dashboard', 8], ['Tasks', 2], ['Finance', 6], ['Inbox', 4], ['Calendar', 3],
  ['Habits', 2], ['Storage', 4], ['Journal', 5], ['Settings', 8], ['Coding', 7]
] as const
const path = (name: string) => (name === 'Dashboard' ? '/' : `/${name.toLowerCase()}`)

export default function App() {
  const { ready, error, theme, load, set } = useSettings()
  const [search, setSearch] = useState<string | null>(null)
  const go = useNavigate()

  useEffect(() => { load() }, [load])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch((s) => (s === null ? '' : null)) }
      if (e.key === 'Escape') setSearch(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!ready) return null

  const commands = [
    ...TABS.map(([n]) => ({ label: `Open ${n}`, run: () => { go(path(n)) } })),
    { label: 'Switch light or dark mode', run: () => { set('theme', theme === 'light' ? 'dark' : 'light') } }
  ].filter((c) => c.label.toLowerCase().includes((search ?? '').toLowerCase()))
  const run = (c?: { run(): void }) => { c?.run(); setSearch(null) }

  return (
    <div className="flex h-screen flex-col gap-4 p-4">
      <header className="pane relative z-10 flex items-center gap-4 px-4 py-2">
        <strong className="text-xl">Paths</strong>
        <nav className="flex min-w-0 flex-1 gap-1 overflow-x-auto p-1">
          {TABS.map(([n]) => (
            <NavLink key={n} to={path(n)} end
              className={({ isActive }) => `rounded-full px-3 py-2 whitespace-nowrap ${isActive ? 'bg-(--cb-pill) text-(--cb-on-pill)' : 'text-(--cb-muted) hover:bg-(--cb-well)'}`}>{n}</NavLink>
          ))}
        </nav>
        <Profile />
      </header>
      {error && <p role="alert" className="text-(--cb-down)">{error}</p>}
      <main className="pane min-h-0 flex-1 overflow-auto p-8">
        <Routes>
          {TABS.map(([n, part]) => (
            <Route key={n} path={path(n)} element={n === 'Storage' ? <Storage /> : n === 'Journal' ? <Journal /> : n === 'Calendar' ? <Calendar /> : n === 'Tasks' ? <Tasks /> : n === 'Habits' ? <Habits /> : <>
              <h1 className="text-3xl font-bold">{n}</h1>
              <p className="mt-2 text-(--cb-muted)">This screen arrives in Part {part}.</p>
            </>} />
          ))}
        </Routes>
      </main>
      {search !== null && (
        <div className="fixed inset-0 z-30 bg-black/30 pt-24" onClick={() => setSearch(null)}>
          <div role="dialog" aria-label="Commands" className="float mx-auto w-full max-w-md rounded-2xl p-3" onClick={(e) => e.stopPropagation()}>
            <input autoFocus className="field" placeholder="Type a command" value={search}
              onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run(commands[0])} />
            <div className="mt-2 max-h-80 overflow-auto">
              {commands.map((c) => <button key={c.label} className="item" onClick={() => run(c)}>{c.label}</button>)}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
