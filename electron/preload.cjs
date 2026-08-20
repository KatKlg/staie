const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('staieElectron', {
  platform: process.platform,

  onUpdateMessage: (callback) => {
    ipcRenderer.on('staie-update-message', (_event, data) => callback(data))
  },

  installUpdate: () => {
    ipcRenderer.send('staie-install-update')
  },
})
