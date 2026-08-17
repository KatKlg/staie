const { app, BrowserWindow, shell } = require('electron')
const path = require('path')
const { existsSync } = require('fs')

const DIST_DIR = path.join(__dirname, '..', 'dist')
const INDEX_HTML = path.join(DIST_DIR, 'index.html')

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 360,
    minHeight: 640,
    title: 'Bridge',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  })

  if (existsSync(INDEX_HTML)) {
    win.loadFile(INDEX_HTML)
  } else {
    win.loadURL('http://localhost:5173/')
  }

  // Open external links in the system browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  return win
}

app.whenReady().then(() => {
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
