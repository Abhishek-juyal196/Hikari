import { fileService } from './fileService'
import { useFileStore } from '../store/fileStore'
import { useWorkspaceStore } from '../store/workspaceStore'
import { useSettingsStore } from '../store/settingsStore'
import type { FileItem } from '../types'

function joinPath(base: string, ...parts: string[]): string {
  const sep = base.includes('\\') ? '\\' : '/'
  return [base, ...parts].join(sep).replace(/[/\\]+/g, sep)
}

function normalizePath(filePath: string): string {
  return filePath.replace(/\\/g, '/').replace(/\/+$/g, '')
}

function getParentPath(filePath: string): string {
  return filePath.replace(/[/\\][^/\\]+$/, '')
}

function getBaseName(filePath: string): string {
  return filePath.replace(/\\/g, '/').split('/').pop() || ''
}

function isAbsolutePath(filePath: string): boolean {
  return /^[a-zA-Z]:[\\/]/.test(filePath) || filePath.startsWith('/') || filePath.startsWith('\\')
}

function globMatch(name: string, pattern: string): boolean {
  const regex = new RegExp(
    '^' + pattern
      .replace(/[.+^${}()|[\\]\\]/g, '\\$&')
      .replace(/\\*\\*/g, '{{GLOBSTAR}}')
      .replace(/\\*/g, '[^/\\\\]*')
      .replace(/\\?/g, '.')
      .replace(/{{GLOBSTAR}}/g, '.*') + '$',
    'i'
  )
  return regex.test(name.replace(/\\/g, '/'))
}

class WorkspaceServiceImpl {
  private watcherId: number | null = null
  private watchCleanup: (() => void) | null = null
  private refreshDebounce: ReturnType<typeof setTimeout> | null = null
  private workspaceIndexRoot: string | null = null
  private pathIndex: Map<string, FileItem> = new Map()
  private dirIndex: Map<string, FileItem[]> = new Map()
  private indexDebounce: ReturnType<typeof setTimeout> | null = null

  getWorkspacePath(): string | null {
    return useFileStore.getState().workspacePath
  }

  assertInWorkspace(targetPath: string): void {
    const root = this.getWorkspacePath()
    if (!root) throw new Error('No workspace open')
    const normalized = targetPath.replace(/\\/g, '/').toLowerCase()
    const rootNorm = root.replace(/\\/g, '/').toLowerCase()
    if (normalized !== rootNorm && !normalized.startsWith(rootNorm + '/')) {
      throw new Error('Path is outside the workspace')
    }
  }

  resolvePath(relativeOrAbsolute: string): string {
    const root = this.getWorkspacePath()
    if (!root) throw new Error('No workspace open')

    if (isAbsolutePath(relativeOrAbsolute)) {
      return relativeOrAbsolute
    }

    const relative = relativeOrAbsolute.replace(/^[/\\]+/, '')
    const absolutePath = joinPath(root, relative)
    const normalizedPath = normalizePath(absolutePath)

    if (this.workspaceIndexRoot) {
      const candidate = this.findIndexedPath(relative)
      if (candidate) return candidate
      if (this.pathIndex.has(normalizedPath)) return normalizedPath
    }

    return absolutePath
  }

  private findIndexedPath(relativePath: string): string | null {
    if (!this.workspaceIndexRoot) return null
    const normalizedRelative = normalizePath(relativePath)
    const directPath = normalizePath(joinPath(this.workspaceIndexRoot, normalizedRelative))

    if (this.pathIndex.has(directPath)) {
      return directPath
    }

    const candidates = Array.from(this.pathIndex.values()).filter((item) => {
      const itemPath = normalizePath(item.path)
      return itemPath.endsWith(`/${normalizedRelative}`) || itemPath === normalizedRelative
    })

    if (candidates.length === 1) {
      return normalizePath(candidates[0].path)
    }

    const exactMatch = candidates.find((item) => normalizePath(item.path) === directPath)
    return exactMatch ? normalizePath(exactMatch.path) : null
  }

  private async indexWorkspace(rootPath: string): Promise<void> {
    try {
      const root = normalizePath(rootPath)
      const res = await fileService.listDirectoryRecursive(root)
      if (!res.success || !res.items) {
        this.workspaceIndexRoot = null
        this.pathIndex.clear()
        this.dirIndex.clear()
        return
      }

      this.workspaceIndexRoot = root
      this.pathIndex.clear()
      this.dirIndex.clear()

      const rootChildrenRes = await fileService.listDirectory(root)
      if (rootChildrenRes.success && rootChildrenRes.items) {
        const rootItems = rootChildrenRes.items.map((item) => ({ ...item, path: normalizePath(item.path) }))
        this.dirIndex.set(root, rootItems)
        for (const item of rootItems) {
          this.pathIndex.set(item.path, item)
        }
      }

      for (const item of res.items) {
        const normalizedItemPath = normalizePath(item.path)
        const normalizedParent = normalizePath(getParentPath(normalizedItemPath) || root)
        const entry = { ...item, path: normalizedItemPath }
        this.pathIndex.set(normalizedItemPath, entry)

        const existing = this.dirIndex.get(normalizedParent) ?? []
        if (!existing.find((child) => normalizePath(child.path) === normalizedItemPath)) {
          this.dirIndex.set(normalizedParent, [...existing, entry])
        }
      }
    } catch (error) {
      console.error('Workspace indexing failed:', error)
      this.workspaceIndexRoot = null
      this.pathIndex.clear()
      this.dirIndex.clear()
    }
  }

  async openWorkspace(folderPath: string): Promise<boolean> {
    const res = await fileService.openWorkspace(folderPath)
    if (!res.success || !res.path || !res.name || !res.items) {
      return false
    }

    useFileStore.getState().setWorkspace(res.path, res.name, res.items)
    useWorkspaceStore.getState().resetTree(res.path)
    useSettingsStore.getState().setLastWorkspace(res.path)
    await this.indexWorkspace(res.path)
    await this.startWatching(res.path)
    return true
  }

  async openFolderDialog(): Promise<boolean> {
    const folder = await fileService.openFolder()
    if (!folder) return false
    useFileStore.getState().setWorkspace(folder.path, folder.name, folder.items)
    useWorkspaceStore.getState().resetTree(folder.path)
    useSettingsStore.getState().setLastWorkspace(folder.path)
    await this.indexWorkspace(folder.path)
    await this.startWatching(folder.path)
    return true
  }

  async createProject(projectName: string): Promise<boolean> {
    const cleanName = projectName.trim()
    if (!cleanName) return false
    if (/[<>:"/\\|?*]/.test(cleanName)) {
      alert('Project name cannot contain: < > : " / \\ | ? *')
      return false
    }

    const dialog = await fileService.createProjectDialog()
    if (!dialog) return false

    const result = await fileService.createProject(dialog.parentPath, cleanName)
    if (!result.success || !result.path || !result.name || !result.items) {
      alert(`Failed to create project: ${result.error}`)
      return false
    }

    useFileStore.getState().setWorkspace(result.path, result.name, result.items)
    useWorkspaceStore.getState().resetTree(result.path)
    useSettingsStore.getState().setLastWorkspace(result.path)
    await this.startWatching(result.path)
    return true
  }

  async restoreLastWorkspace(): Promise<boolean> {
    const { lastWorkspacePath } = useSettingsStore.getState()
    if (!lastWorkspacePath) return false
    return this.openWorkspace(lastWorkspacePath)
  }

  async closeWorkspace(): Promise<void> {
    await this.stopWatching()
    this.workspaceIndexRoot = null
    this.pathIndex.clear()
    this.dirIndex.clear()
    useFileStore.getState().clearWorkspace()
    useWorkspaceStore.getState().clearTree()
  }

  async readFile(filePath: string): Promise<{ success: boolean; content?: string; error?: string }> {
    const resolved = this.resolvePath(filePath)
    return fileService.readFile(resolved)
  }

  async writeFile(filePath: string, content: string): Promise<{ success: boolean; error?: string }> {
    const resolved = this.resolvePath(filePath)
    const res = await fileService.writeFile(resolved, content)
    if (res.success) {
      const store = useFileStore.getState()
      if (store.openTabs.includes(resolved)) {
        store.updateFileContent(resolved, content)
        store.saveFile(resolved)
      }
      await this.refreshDirectory(getParentPath(resolved))
    }
    return res
  }

  async appendFile(filePath: string, content: string): Promise<{ success: boolean; error?: string }> {
    const resolved = this.resolvePath(filePath)
    const res = await fileService.appendFile(resolved, content)
    if (res.success) {
      const read = await fileService.readFile(resolved)
      if (read.success) {
        const store = useFileStore.getState()
        if (store.openTabs.includes(resolved)) {
          store.updateFileContent(resolved, read.content)
          store.saveFile(resolved)
        }
      }
      await this.refreshDirectory(getParentPath(resolved))
    }
    return res
  }

  async createFile(filePath: string, content = ''): Promise<{ success: boolean; error?: string }> {
    const resolved = this.resolvePath(filePath)
    const exists = await fileService.exists(resolved)
    if (exists.exists) {
      return { success: false, error: 'File already exists' }
    }
    const res = await fileService.createFile(resolved, content)
    if (res.success) {
      await this.refreshDirectory(getParentPath(resolved))
    }
    return res
  }

  async createFolder(dirPath: string): Promise<{ success: boolean; error?: string }> {
    const resolved = this.resolvePath(dirPath)
    const exists = await fileService.exists(resolved)
    if (exists.exists) {
      return { success: false, error: 'Folder already exists' }
    }
    const res = await fileService.createDirectory(resolved)
    if (res.success) {
      await this.refreshDirectory(getParentPath(resolved))
    }
    return res
  }

  async deletePath(targetPath: string): Promise<{ success: boolean; error?: string }> {
    const resolved = this.resolvePath(targetPath)
    const parent = getParentPath(resolved)
    const res = await fileService.deletePath(resolved)
    if (res.success) {
      useFileStore.getState().handlePathDeleted(resolved)
      await this.refreshDirectory(parent)
    }
    return res
  }

  async rename(oldPath: string, newName: string): Promise<{ success: boolean; error?: string }> {
    const resolved = this.resolvePath(oldPath)
    const parent = getParentPath(resolved)
    const newPath = joinPath(parent, newName)
    const res = await fileService.renamePath(resolved, newPath)
    if (res.success) {
      useFileStore.getState().handlePathRenamed(resolved, newPath)
      await this.refreshDirectory(parent)
    }
    return res
  }

  async copy(sourcePath: string, destPath: string): Promise<{ success: boolean; error?: string }> {
    const src = this.resolvePath(sourcePath)
    const dest = this.resolvePath(destPath)
    const res = await fileService.copyPath(src, dest)
    if (res.success) {
      await this.refreshDirectory(getParentPath(dest))
    }
    return res
  }

  async move(sourcePath: string, destPath: string): Promise<{ success: boolean; error?: string }> {
    const src = this.resolvePath(sourcePath)
    const dest = this.resolvePath(destPath)
    const sourceParent = getParentPath(src)
    const res = await fileService.movePath(src, dest)
    if (res.success) {
      useFileStore.getState().handlePathRenamed(src, dest)
      await this.refreshDirectory(sourceParent)
      await this.refreshDirectory(getParentPath(dest))
    }
    return res
  }

  async listDirectory(dirPath?: string): Promise<FileItem[]> {
    const resolved = dirPath ? this.resolvePath(dirPath) : this.getWorkspacePath()
    if (!resolved) return []
    const normalized = normalizePath(resolved)
    if (this.workspaceIndexRoot && this.dirIndex.has(normalized)) {
      return [...this.dirIndex.get(normalized)!]
    }
    const res = await fileService.listDirectory(resolved)
    return res.success && res.items ? res.items : []
  }

  async listDirectoryRecursive(dirPath?: string): Promise<FileItem[]> {
    const resolved = dirPath ? this.resolvePath(dirPath) : this.getWorkspacePath()
    if (!resolved) return []
    const normalized = normalizePath(resolved)
    if (this.workspaceIndexRoot && this.pathIndex.size > 0) {
      if (normalized === this.workspaceIndexRoot || this.dirIndex.has(normalized)) {
        const collected: FileItem[] = []
        const stack = [normalized]
        while (stack.length) {
          const current = stack.pop()!
          const children = this.dirIndex.get(current) || []
          for (const child of children) {
            collected.push(child)
            if (child.isDirectory) stack.push(normalizePath(child.path))
          }
        }
        return collected
      }
    }
    const res = await fileService.listDirectoryRecursive(resolved)
    return res.success && res.items ? res.items : []
  }

  async openFileInEditor(filePath: string): Promise<boolean> {
    const resolved = this.resolvePath(filePath)
    const store = useFileStore.getState()

    if (store.openTabs.includes(resolved)) {
      store.setActiveTab(resolved)
      return true
    }

    const res = await fileService.readFile(resolved)
    if (!res.success) return false
    store.openFile(resolved, res.content)
    return true
  }

  async refreshDirectory(dirPath: string): Promise<void> {
    const root = this.getWorkspacePath()
    if (!root) return

    const resolved = this.resolvePath(dirPath)
    const items = await this.listDirectory(resolved)

    if (resolved === root) {
      useFileStore.getState().setFileItems(items)
    }
    useWorkspaceStore.getState().setLoadedChildren(resolved, items)
  }

  async refreshWorkspace(): Promise<void> {
    const root = this.getWorkspacePath()
    if (!root) return
    await this.indexWorkspace(root)
    await this.refreshDirectory(root)
    useWorkspaceStore.getState().clearLoadedChildren()
  }

  async searchFiles(pattern: string) {
    const root = this.getWorkspacePath()
    if (!root) return { success: false, results: [], error: 'No workspace open' }
    if (this.workspaceIndexRoot && this.pathIndex.size > 0) {
      const results = Array.from(this.pathIndex.values())
        .filter((item) => !item.isDirectory && (globMatch(item.name, pattern) || globMatch(item.path.replace(/\\/g, '/'), pattern)))
        .slice(0, 500)
        .map((item) => ({ path: item.path, name: item.name }))
      return { success: true, results }
    }
    return fileService.searchFiles(root, pattern)
  }

  async searchText(query: string, useRegex = false) {
    const root = this.getWorkspacePath()
    if (!root) return { success: false, results: [], error: 'No workspace open' }

    const files = (await this.listDirectoryRecursive()).filter((item) => !item.isDirectory)
    const results: Array<{ path: string; line: number; column: number; text: string }> = []

    let regex: RegExp
    if (useRegex) {
      try {
        regex = new RegExp(query, 'gi')
      } catch {
        return { success: false, error: 'Invalid regex pattern', results: [] }
      }
    } else {
      regex = new RegExp(query.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&'), 'gi')
    }

    const binaryExts = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.woff', '.woff2', '.ttf', '.eot', '.zip', '.exe', '.dll', '.so', '.dylib']

    for (const file of files) {
      const ext = file.name.toLowerCase().split('.').pop() || ''
      if (binaryExts.includes(`.${ext}`)) continue

      const read = await fileService.readFile(file.path)
      if (!read.success || typeof read.content !== 'string') continue

      const lines = read.content.split(/\r?\n/)
      for (let idx = 0; idx < lines.length; idx += 1) {
        const line = lines[idx]
        const match = line.match(regex)
        if (match) {
          results.push({
            path: file.path,
            line: idx + 1,
            column: (match.index ?? 0) + 1,
            text: line.trim().slice(0, 200),
          })
          if (results.length >= 500) break
        }
      }
      if (results.length >= 500) break
    }

    return { success: true, results }
  }

  async revealInExplorer(targetPath: string) {
    const resolved = this.resolvePath(targetPath)
    return fileService.revealInExplorer(resolved)
  }

  async duplicatePath(sourcePath: string): Promise<{ success: boolean; error?: string }> {
    const resolved = this.resolvePath(sourcePath)
    const parent = getParentPath(resolved)
    const base = getBaseName(resolved)
    const ext = base.includes('.') ? base.slice(base.lastIndexOf('.')) : ''
    const nameWithoutExt = ext ? base.slice(0, -ext.length) : base
    let counter = 1
    let destPath = joinPath(parent, `${nameWithoutExt} copy${ext}`)
    while ((await fileService.exists(destPath)).exists) {
      counter++
      destPath = joinPath(parent, `${nameWithoutExt} copy ${counter}${ext}`)
    }
    return this.copy(resolved, destPath)
  }

  private async startWatching(rootPath: string): Promise<void> {
    await this.stopWatching()

    const res = await fileService.watchWorkspace(rootPath)
    if (!res.success || res.watcherId === undefined) return

    this.watcherId = res.watcherId
    this.watchCleanup = fileService.onWatchEvent(() => {
      if (this.refreshDebounce) clearTimeout(this.refreshDebounce)
      this.refreshDebounce = setTimeout(() => {
        this.refreshWorkspace()
      }, 300)
    })
  }

  async stopWatching(): Promise<void> {
    if (this.watchCleanup) {
      this.watchCleanup()
      this.watchCleanup = null
    }
    if (this.watcherId !== null) {
      await fileService.unwatchWorkspace(this.watcherId)
      this.watcherId = null
    }
  }

  toRelativePath(absolutePath: string): string {
    const root = this.getWorkspacePath()
    if (!root) return absolutePath
    const normRoot = root.replace(/\\/g, '/').replace(/\/$/, '')
    const normPath = absolutePath.replace(/\\/g, '/')
    if (normPath.startsWith(normRoot + '/')) {
      return normPath.slice(normRoot.length + 1)
    }
    return absolutePath
  }
}

export const workspaceService = new WorkspaceServiceImpl()
