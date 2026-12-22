import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('paths', {
  getSettings: () => ipcRenderer.invoke('settings:all'),
  setSetting: (key: string, value: string) => ipcRenderer.invoke('settings:set', key, value)
})
