const { contextBridge } = require('electron')

// Expose a minimal, safe bridge if needed later.
// Currently the app runs as a standard web app.
contextBridge.exposeInMainWorld('bridgeElectron', {
  platform: process.platform,
})
