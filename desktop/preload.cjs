const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('maqale', {
  ready: () => ipcRenderer.invoke('ready'),
  mac: process.platform === 'darwin',
  translate: (article) => ipcRenderer.invoke('translate', article),
  terjiman: () => ipcRenderer.invoke('terjiman'),
  stopTranslation: (id) => ipcRenderer.invoke('stopTranslation', id),
  onTranslationProgress: (cb) => ipcRenderer.on('translationProgress', (_, progress) => cb(progress)),
  read: (url) => ipcRenderer.invoke('read', url),
  generate: (prompt) => ipcRenderer.invoke('generate', prompt),
  cancel: () => ipcRenderer.invoke('cancel'),
  artwork: () => ipcRenderer.invoke('artwork'),
  status: () => ipcRenderer.invoke('status'),
  save: (name, ext, data) => ipcRenderer.invoke('save', { name, ext, data }),
  pdf: (name) => ipcRenderer.invoke('pdf', name),
  onCommand: (callback) => ipcRenderer.on('command', (_, command) => callback(command)),
})
