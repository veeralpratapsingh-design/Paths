import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('paths', {
  getSettings: () => ipcRenderer.invoke('settings:all'),
  setSetting: (key: string, value: string) => ipcRenderer.invoke('settings:set', key, value),
  testReminder: () => ipcRenderer.invoke('reminder:test'),
  saveMedia: (bytes: Uint8Array, ext: string) => ipcRenderer.invoke('media:save', bytes, ext),
  list: (kind: string) => ipcRenderer.invoke('items:list', kind),
  save: (kind: string, item: unknown) => ipcRenderer.invoke('items:save', kind, item),
  remove: (kind: string, id: string) => ipcRenderer.invoke('items:delete', kind, id)
})
