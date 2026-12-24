import { create } from 'zustand'

export type Settings = { name: string; photo: string; theme: 'light' | 'dark'; palette: string }
declare global {
  interface Window {
    storage_: {
      list(): Promise<any[]>; add(files: File[], parent: string): Promise<number>; folder(name: string, parent: string): Promise<void>
      update(id: string, change: object): Promise<void>; purge(id: string): Promise<void>; open(id: string): Promise<void>
    }
    paths: { getSettings(): Promise<Partial<Settings>>; setSetting(key: string, value: string): Promise<void>
      testReminder(): Promise<void>
      saveMedia(bytes: Uint8Array, ext: string): Promise<string>
      list(kind: string): Promise<any[]>; save(kind: string, item: unknown): Promise<void>; remove(kind: string, id: string): Promise<void> }
  }
}

function apply(s: Settings) {
  document.documentElement.dataset.theme = s.theme
  document.documentElement.dataset.palette = s.palette
}

type State = Settings & { ready: boolean; error: string; load(): Promise<void>; set(key: keyof Settings, value: string): Promise<void> }

export const useSettings = create<State>((set, get) => ({
  name: '', photo: '', theme: 'light', palette: 'mono', ready: false, error: '',
  async load() {
    try {
      set({ ...(await window.paths.getSettings()), ready: true })
      apply(get())
    } catch {
      set({ ready: true, error: 'Settings could not be loaded. Check D:\\PathsData\\paths.log.' })
    }
  },
  async set(key, value) {
    set({ [key]: value, error: '' })
    apply(get())
    try { await window.paths.setSetting(key, value) }
    catch { set({ error: 'That change could not be saved.' }) }
  }
}))
