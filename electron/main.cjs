const { app, BrowserWindow, shell, session, desktopCapturer } = require('electron')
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
    if (/^https?:\/\//i.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })

  return win
}

function setupAutoUpdater() {
  if (!app.isPackaged) return
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true

  const check = () => autoUpdater.checkForUpdates().catch(() => {})
  check()
  setInterval(check, 60 * 60 * 1000)
}

app.whenReady().then(() => {
  // The packaged renderer runs from file://, which has no web origin to
  // identify this app to the embedded YouTube player.
  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ['https://www.youtube-nocookie.com/embed/*'] },
    ({ requestHeaders, resourceType }, done) => {
      if (resourceType === 'subFrame' && !requestHeaders.Referer) {
        requestHeaders.Referer = 'https://app.staie/'
      }
      done({ requestHeaders })
    }
  )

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
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
