const { contextBridge } = require('electron')

contextBridge.exposeInMainWorld('staieElectron', {
  platform: process.platform,
})
