const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('bridgeElectron', {
  platform: process.platform,

  onUpdateMessage: (callback) => {
    ipcRenderer.on('bridge-update-message', (_event, data) => callback(data))
  },

  installUpdate: () => {
    ipcRenderer.send('bridge-install-update')
  },
})
