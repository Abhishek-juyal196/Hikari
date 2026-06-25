import { app, BrowserWindow, ipcMain } from 'electron'
import * as path from 'path'
import express from 'express'
import cors from 'cors'
import { registerFileSystemHandlers } from './ipc/fileSystem'
import { registerOllamaHandlers } from './ipc/ollama'
import { registerTerminalHandlers } from './ipc/terminal'

const expressApp = express()
expressApp.use(cors())
expressApp.use(express.json())

expressApp.get('/health', (req, res) => {
  res.json({ status: 'ok', name: 'Hikari Backend API' })
})

let serverInstance: any = null
const startExpressServer = () => {
  const PORT = 54321
  serverInstance = expressApp.listen(PORT, '127.0.0.1', () => {
    console.log(`[Hikari Backend] Express running on http://127.0.0.1:${PORT}`)
  })
}

const stopExpressServer = () => {
  if (serverInstance) {
    serverInstance.close()
  }
}

let mainWindow: BrowserWindow | null = null

function registerWindowHandlers() {
  ipcMain.handle('window:minimize', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.minimize()
  })

  ipcMain.handle('window:toggleMaximize', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return false

    if (win.isMaximized()) {
      win.unmaximize()
      return false
    }

    win.maximize()
    return true
  })

  ipcMain.handle('window:close', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.close()
  })
}

function createWindow() {
  mainWindow = new BrowserWindow({
    title: 'Hikari',
    frame: false,
    width: 1200,
    height: 800,
    icon: path.join(__dirname, '../build/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  // Prevent renderer title changes from overwriting the product title.
  mainWindow.on('page-title-updated', (e) => {
    e.preventDefault()
  })

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

app.whenReady().then(() => {
  startExpressServer()
  registerWindowHandlers()
  registerFileSystemHandlers()
  registerOllamaHandlers()
  registerTerminalHandlers()

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  stopExpressServer()
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
