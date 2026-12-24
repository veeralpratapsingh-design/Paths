import { contextBridge, ipcRenderer, webUtils } from 'electron'

contextBridge.exposeInMainWorld('paths', {
  getSettings: () => ipcRenderer.invoke('settings:all'),
  setSetting: (key: string, value: string) => ipcRenderer.invoke('settings:set', key, value),
  testReminder: () => ipcRenderer.invoke('reminder:test'),
  saveMedia: (bytes: Uint8Array, ext: string) => ipcRenderer.invoke('media:save', bytes, ext),
  list: (kind: string) => ipcRenderer.invoke('items:list', kind),
  save: (kind: string, item: unknown) => ipcRenderer.invoke('items:save', kind, item),
  remove: (kind: string, id: string) => ipcRenderer.invoke('items:delete', kind, id)
})

contextBridge.exposeInMainWorld('storage_', {
  list: () => ipcRenderer.invoke('storage:list'),
  add: (files: File[], parent: string) => ipcRenderer.invoke('storage:add', files.map((f) => webUtils.getPathForFile(f)), parent),
  folder: (name: string, parent: string) => ipcRenderer.invoke('storage:folder', name, parent),
  update: (id: string, change: object) => ipcRenderer.invoke('storage:update', id, change),
  purge: (id: string) => ipcRenderer.invoke('storage:purge', id),
  open: (id: string) => ipcRenderer.invoke('storage:open', id)
})
