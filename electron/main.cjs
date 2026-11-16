const { app, BrowserWindow, shell, ipcMain, session, desktopCapturer } = require('electron')
const path = require('path')
const { existsSync } = require('fs')
const { autoUpdater } = require('electron-updater')

const DIST_DIR = path.join(__dirname, '..', 'dist')
const INDEX_HTML = path.join(DIST_DIR, 'index.html')

// Generic update server. Change this to your own endpoint (e.g. Firebase Hosting).
const UPDATE_URL = process.env.STAIE_DESKTOP_UPDATE_URL || 'https://staie-desktop-updates.example.com'

autoUpdater.setFeedURL({
  provider: 'generic',
  url: UPDATE_URL,
})

let mainWindow = null

function sendToRenderer(channel, data) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, data)
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 360,
    minHeight: 640,
    title: 'staie',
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

function setupAutoUpdater() {
  // Only auto-update in packaged apps, not in dev.
  if (!app.isPackaged) {
    return
  }

  autoUpdater.checkForUpdatesAndNotify().catch(() => {
    // Non-fatal: update server may be unreachable.
  })

  autoUpdater.on('checking-for-update', () => {
    sendToRenderer('staie-update-message', {
      type: 'checking',
      message: 'Checking for updates…',
    })
  })

  autoUpdater.on('update-available', (info) => {
    sendToRenderer('staie-update-message', {
      type: 'available',
      version: info.version,
      message: `A new version (${info.version}) is available. Downloading…`,
    })
  })

  autoUpdater.on('update-not-available', () => {
    sendToRenderer('staie-update-message', {
      type: 'up-to-date',
      message: 'staie is up to date.',
    })
  })

  autoUpdater.on('download-progress', (progress) => {
    sendToRenderer('staie-update-message', {
      type: 'progress',
      percent: Math.round(progress.percent),
      message: `Downloading update… ${Math.round(progress.percent)}%`,
    })
  })

  autoUpdater.on('update-downloaded', (info) => {
    sendToRenderer('staie-update-message', {
      type: 'ready',
      version: info.version,
      message: `staie ${info.version} is ready. Restart to install.`,
    })
  })

  autoUpdater.on('error', (err) => {
    sendToRenderer('staie-update-message', {
      type: 'error',
      message: 'Update check failed.',
      error: err.message,
    })
  })

  // Let the renderer ask to install now.
  ipcMain.on('staie-install-update', () => {
    autoUpdater.quitAndInstall(false, true)
  })

  // Periodic recheck every 60 minutes while app is open.
  setInterval(() => {
    autoUpdater.checkForUpdates().catch(() => {})
  }, 60 * 60 * 1000)
}

app.whenReady().then(() => {
  // getDisplayMedia (call screenshare) needs a main-process handler: grant
  // the whole primary screen. A source picker UI can come later.
  session.defaultSession.setDisplayMediaRequestHandler(async (request, callback) => {
    try {
      const sources = await desktopCapturer.getSources({ types: ['screen'] })
      if (sources.length > 0) {
        callback({ video: sources[0], audio: 'loopback' })
      } else {
        callback({})
      }
    } catch {
      callback({})
    }
  })

  mainWindow = createWindow()
  setupAutoUpdater()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createWindow()
      setupAutoUpdater()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
