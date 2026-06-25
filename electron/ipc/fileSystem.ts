import { ipcMain, dialog, BrowserWindow, shell } from 'electron'
import * as fs from 'fs/promises'
import * as fsSync from 'fs'
import * as path from 'path'

export interface FileItem {
  name: string
  path: string
  isDirectory: boolean
  children?: FileItem[]
}

const authorizedRoots = new Set<string>()
const watchers = new Map<number, fsSync.FSWatcher>()
let watcherIdCounter = 0

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'dist-electron', 'release', '.next', 'build', '__pycache__', '.cache'])

export function normalizePath(targetPath: string) {
  return path.resolve(targetPath)
}

export function authorizeRoot(rootPath: string) {
  authorizedRoots.add(normalizePath(rootPath).toLowerCase())
}

function isAuthorized(targetPath: string) {
  const resolved = normalizePath(targetPath).toLowerCase()
  for (const root of authorizedRoots) {
    if (resolved === root || resolved.startsWith(root + path.sep)) return true
  }
  return false
}

function assertAuthorized(targetPath: string) {
  if (!isAuthorized(targetPath)) {
    throw new Error('File access is only allowed inside the opened workspace folder.')
  }
}

function authorizeWriteTarget(targetPath: string) {
  if (!isAuthorized(targetPath)) {
    const resolved = normalizePath(targetPath)
    authorizeRoot(path.dirname(resolved))
  }
}

async function readDir(dirPath: string): Promise<FileItem[]> {
  const entries = await fs.readdir(dirPath, { withFileTypes: true })
  const items: FileItem[] = []

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name)
    items.push({
      name: entry.name,
      path: fullPath,
      isDirectory: entry.isDirectory()
    })
  }

  return items.sort((a, b) => {
    if (a.isDirectory && !b.isDirectory) return -1
    if (!a.isDirectory && b.isDirectory) return 1
    return a.name.localeCompare(b.name)
  })
}

async function walkDirectory(dirPath: string, results: FileItem[] = []): Promise<FileItem[]> {
  const entries = await fs.readdir(dirPath, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.name.startsWith('.') && entry.name !== '.env') continue
    if (entry.isDirectory() && SKIP_DIRS.has(entry.name)) continue

    const fullPath = path.join(dirPath, entry.name)
    const item: FileItem = {
      name: entry.name,
      path: fullPath,
      isDirectory: entry.isDirectory()
    }
    results.push(item)

    if (entry.isDirectory()) {
      await walkDirectory(fullPath, results)
    }
  }
  return results
}

function globMatch(name: string, pattern: string): boolean {
  const regex = new RegExp(
    '^' + pattern
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*\*/g, '{{GLOBSTAR}}')
      .replace(/\*/g, '[^/\\\\]*')
      .replace(/\?/g, '.')
      .replace(/{{GLOBSTAR}}/g, '.*') + '$',
    'i'
  )
  return regex.test(name.replace(/\\/g, '/'))
}

export function registerFileSystemHandlers() {
  ipcMain.handle('dialog:openFolder', async (event) => {
    const webContents = event.sender
    const win = BrowserWindow.fromWebContents(webContents)
    if (!win) return null

    const result = await dialog.showOpenDialog(win, {
      properties: ['openDirectory']
    })

    if (result.canceled || result.filePaths.length === 0) return null

    const folderPath = result.filePaths[0]
    authorizeRoot(folderPath)
    return {
      path: folderPath,
      name: path.basename(folderPath),
      items: await readDir(folderPath)
    }
  })

  ipcMain.handle('dialog:createProject', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return null

    const result = await dialog.showOpenDialog(win, {
      properties: ['openDirectory', 'createDirectory'],
      title: 'Choose parent folder for new project'
    })

    if (result.canceled || result.filePaths.length === 0) return null
    const parentPath = result.filePaths[0]
    authorizeRoot(parentPath)
    return { parentPath: parentPath }
  })

  ipcMain.handle('fs:createProject', async (_, parentPath: string, projectName: string) => {
    try {
      authorizeRoot(parentPath)
      const projectPath = path.join(parentPath, projectName)
      await fs.mkdir(projectPath, { recursive: true })
      authorizeRoot(projectPath)
      return {
        success: true,
        path: projectPath,
        name: projectName,
        items: await readDir(projectPath)
      }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('fs:openWorkspace', async (_, folderPath: string) => {
    try {
      const resolved = normalizePath(folderPath)
      const stat = await fs.stat(resolved)
      if (!stat.isDirectory()) {
        return { success: false, error: 'Path is not a directory' }
      }
      authorizeRoot(resolved)
      return {
        success: true,
        path: resolved,
        name: path.basename(resolved),
        items: await readDir(resolved)
      }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('fs:readFile', async (_, filePath: string) => {
    try {
      assertAuthorized(filePath)
      const data = await fs.readFile(filePath, 'utf-8')
      return { content: data, success: true }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('fs:writeFile', async (_, filePath: string, content: string) => {
    try {
      authorizeWriteTarget(filePath)
      await fs.mkdir(path.dirname(filePath), { recursive: true })
      await fs.writeFile(filePath, content, 'utf-8')
      return { success: true }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('fs:appendFile', async (_, filePath: string, content: string) => {
    try {
      authorizeWriteTarget(filePath)
      await fs.mkdir(path.dirname(filePath), { recursive: true })
      await fs.appendFile(filePath, content, 'utf-8')
      return { success: true }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('fs:listDirectory', async (_, dirPath: string) => {
    try {
      assertAuthorized(dirPath)
      const items = await readDir(dirPath)
      return { items, success: true }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('fs:listDirectoryRecursive', async (_, dirPath: string) => {
    try {
      assertAuthorized(dirPath)
      const items = await walkDirectory(dirPath)
      return { items, success: true }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('fs:createFile', async (_, filePath: string, content?: string) => {
    try {
      authorizeWriteTarget(filePath)
      await fs.mkdir(path.dirname(filePath), { recursive: true })
      await fs.writeFile(filePath, content ?? '', { flag: 'wx' })
      return { success: true }
    } catch (error: any) {
      if (error.code === 'EEXIST') {
        return { success: false, error: 'File already exists' }
      }
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('fs:createDirectory', async (_, dirPath: string) => {
    try {
      authorizeWriteTarget(path.join(dirPath, '.hikari-write-check'))
      await fs.mkdir(dirPath, { recursive: true })
      return { success: true }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('fs:renamePath', async (_, oldPath: string, newPath: string) => {
    try {
      assertAuthorized(oldPath)
      assertAuthorized(newPath)
      await fs.rename(oldPath, newPath)
      return { success: true }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('fs:deletePath', async (_, targetPath: string) => {
    try {
      assertAuthorized(targetPath)
      await fs.rm(targetPath, { recursive: true, force: true })
      return { success: true }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('fs:copyPath', async (_, sourcePath: string, destPath: string) => {
    try {
      assertAuthorized(sourcePath)
      assertAuthorized(destPath)
      const stat = await fs.stat(sourcePath)
      if (stat.isDirectory()) {
        await fs.cp(sourcePath, destPath, { recursive: true })
      } else {
        await fs.mkdir(path.dirname(destPath), { recursive: true })
        await fs.copyFile(sourcePath, destPath)
      }
      return { success: true }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('fs:movePath', async (_, sourcePath: string, destPath: string) => {
    try {
      assertAuthorized(sourcePath)
      assertAuthorized(destPath)
      await fs.rename(sourcePath, destPath)
      return { success: true }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('fs:exists', async (_, targetPath: string) => {
    try {
      assertAuthorized(targetPath)
      await fs.access(targetPath)
      return { success: true, exists: true }
    } catch {
      return { success: true, exists: false }
    }
  })

  ipcMain.handle('fs:searchFiles', async (_, rootPath: string, pattern: string) => {
    try {
      assertAuthorized(rootPath)
      const allItems = await walkDirectory(rootPath)
      const matches = allItems
        .filter(item => !item.isDirectory)
        .filter(item => globMatch(item.name, pattern) || globMatch(item.path.replace(/\\/g, '/'), pattern))
        .map(item => ({ name: item.name, path: item.path }))
      return { success: true, results: matches }
    } catch (error: any) {
      return { success: false, error: error.message, results: [] }
    }
  })

  ipcMain.handle('fs:searchText', async (_, rootPath: string, query: string, useRegex: boolean) => {
    try {
      assertAuthorized(rootPath)
      const allItems = await walkDirectory(rootPath)
      const files = allItems.filter(item => !item.isDirectory)
      const results: Array<{ path: string; line: number; column: number; text: string }> = []

      let regex: RegExp
      if (useRegex) {
        try {
          regex = new RegExp(query, 'gi')
        } catch {
          return { success: false, error: 'Invalid regex pattern', results: [] }
        }
      } else {
        regex = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')
      }

      for (const file of files) {
        const ext = path.extname(file.name).toLowerCase()
        const binaryExts = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.woff', '.woff2', '.ttf', '.eot', '.zip', '.exe', '.dll', '.so', '.dylib']
        if (binaryExts.includes(ext)) continue

        try {
          const content = await fs.readFile(file.path, 'utf-8')
          const lines = content.split('\n')
          lines.forEach((line, idx) => {
            const match = line.match(regex)
            if (match) {
              results.push({
                path: file.path,
                line: idx + 1,
                column: (match.index ?? 0) + 1,
                text: line.trim().slice(0, 200)
              })
            }
          })
        } catch {
          // Skip unreadable files
        }
        if (results.length >= 500) break
      }

      return { success: true, results }
    } catch (error: any) {
      return { success: false, error: error.message, results: [] }
    }
  })

  ipcMain.handle('fs:revealInExplorer', async (_, targetPath: string) => {
    try {
      assertAuthorized(targetPath)
      shell.showItemInFolder(normalizePath(targetPath))
      return { success: true }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('fs:watchWorkspace', async (event, rootPath: string) => {
    try {
      assertAuthorized(rootPath)
      const id = ++watcherIdCounter
      const resolved = normalizePath(rootPath)

      const watcher = fsSync.watch(resolved, { recursive: true }, (_eventType, filename) => {
        if (!filename) return
        event.sender.send('fs:watch-event', {
          watcherId: id,
          path: path.join(resolved, filename.toString()),
          filename: filename.toString()
        })
      })

      watchers.set(id, watcher)
      return { success: true, watcherId: id }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('fs:unwatchWorkspace', async (_, watcherId: number) => {
    const watcher = watchers.get(watcherId)
    if (watcher) {
      watcher.close()
      watchers.delete(watcherId)
    }
    return { success: true }
  })
}
