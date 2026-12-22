import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('paths', {
  getSettings: () => ipcRenderer.invoke('settings:all'),
  setSetting: (key: string, value: string) => ipcRenderer.invoke('settings:set', key, value),
  list: (kind: string) => ipcRenderer.invoke('items:list', kind),
  save: (kind: string, item: unknown) => ipcRenderer.invoke('items:save', kind, item),
  remove: (kind: string, id: string) => ipcRenderer.invoke('items:delete', kind, id)
})
