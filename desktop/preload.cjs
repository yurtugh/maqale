const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('maqale', {
  read: (url) => ipcRenderer.invoke('read', url),
  generate: (prompt) => ipcRenderer.invoke('generate', prompt),
  cancel: () => ipcRenderer.invoke('cancel'),
  artwork: () => ipcRenderer.invoke('artwork'),
  status: () => ipcRenderer.invoke('status'),
  save: (name, ext, data) => ipcRenderer.invoke('save', { name, ext, data }),
  pdf: (name) => ipcRenderer.invoke('pdf', name),
  onCommand: (callback) => ipcRenderer.on('command', (_, command) => callback(command)),
})
