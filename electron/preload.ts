import { clipboard, contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  toggleMaximizeWindow: () => ipcRenderer.invoke('window:toggleMaximize'),
  closeWindow: () => ipcRenderer.invoke('window:close'),
  readClipboardText: () => clipboard.readText(),
  writeClipboardText: (text: string) => clipboard.writeText(text),

  openFolder: () => ipcRenderer.invoke('dialog:openFolder'),
  createProjectDialog: () => ipcRenderer.invoke('dialog:createProject'),
  createProject: (parentPath: string, projectName: string) => ipcRenderer.invoke('fs:createProject', parentPath, projectName),
  openWorkspace: (folderPath: string) => ipcRenderer.invoke('fs:openWorkspace', folderPath),
  readFile: (filePath: string) => ipcRenderer.invoke('fs:readFile', filePath),
  writeFile: (filePath: string, content: string) => ipcRenderer.invoke('fs:writeFile', filePath, content),
  appendFile: (filePath: string, content: string) => ipcRenderer.invoke('fs:appendFile', filePath, content),
  listDirectory: (dirPath: string) => ipcRenderer.invoke('fs:listDirectory', dirPath),
  listDirectoryRecursive: (dirPath: string) => ipcRenderer.invoke('fs:listDirectoryRecursive', dirPath),
  createFile: (filePath: string, content?: string) => ipcRenderer.invoke('fs:createFile', filePath, content),
  createDirectory: (dirPath: string) => ipcRenderer.invoke('fs:createDirectory', dirPath),
  renamePath: (oldPath: string, newPath: string) => ipcRenderer.invoke('fs:renamePath', oldPath, newPath),
  deletePath: (targetPath: string) => ipcRenderer.invoke('fs:deletePath', targetPath),
  copyPath: (sourcePath: string, destPath: string) => ipcRenderer.invoke('fs:copyPath', sourcePath, destPath),
  movePath: (sourcePath: string, destPath: string) => ipcRenderer.invoke('fs:movePath', sourcePath, destPath),
  exists: (targetPath: string) => ipcRenderer.invoke('fs:exists', targetPath),
  searchFiles: (rootPath: string, pattern: string) => ipcRenderer.invoke('fs:searchFiles', rootPath, pattern),
  searchText: (rootPath: string, query: string, useRegex: boolean) => ipcRenderer.invoke('fs:searchText', rootPath, query, useRegex),
  revealInExplorer: (targetPath: string) => ipcRenderer.invoke('fs:revealInExplorer', targetPath),
  watchWorkspace: (rootPath: string) => ipcRenderer.invoke('fs:watchWorkspace', rootPath),
  unwatchWorkspace: (watcherId: number) => ipcRenderer.invoke('fs:unwatchWorkspace', watcherId),
  onWatchEvent: (callback: (event: unknown, data: { watcherId: number; path: string; filename: string }) => void) => {
    const listener = (event: unknown, data: unknown) => callback(event, data as { watcherId: number; path: string; filename: string })
    ipcRenderer.on('fs:watch-event', listener)
    return () => ipcRenderer.removeListener('fs:watch-event', listener)
  },

  terminalExecute: (payload: { command: string; cwd: string }) => ipcRenderer.invoke('terminal:execute', payload),
  terminalKill: (processId: number) => ipcRenderer.invoke('terminal:kill', processId),
  onTerminalOutput: (callback: (event: unknown, data: { processId: number; type: string; text?: string; code?: number | null }) => void) => {
    const listener = (event: unknown, data: unknown) => callback(event, data as { processId: number; type: string; text?: string; code?: number | null })
    ipcRenderer.on('terminal:output', listener)
    return () => ipcRenderer.removeListener('terminal:output', listener)
  },

  ollamaChat: (payload: { model: string; messages: unknown[]; options?: unknown; baseUrl?: string }) =>
    ipcRenderer.invoke('ollama:chat', payload),
  ollamaCancelChat: () => ipcRenderer.invoke('ollama:cancelChat'),
  onChatStream: (callback: (event: unknown, data: { text?: string; done: boolean; error?: string }) => void) => {
    const listener = (event: unknown, data: unknown) => callback(event, data as { text?: string; done: boolean; error?: string })
    ipcRenderer.on('ollama:chat-stream', listener)
    return () => ipcRenderer.removeListener('ollama:chat-stream', listener)
  },

  ollamaListModels: (baseUrl?: string) => ipcRenderer.invoke('ollama:listModels', baseUrl),

  ollamaPullModel: (modelName: string, baseUrl?: string) =>
    ipcRenderer.invoke('ollama:pullModel', modelName, baseUrl),
  onPullProgress: (callback: (event: unknown, data: { status: string; completed?: number; total?: number; done: boolean; error?: string }) => void) => {
    const listener = (event: unknown, data: unknown) => callback(event, data as { status: string; completed?: number; total?: number; done: boolean; error?: string })
    ipcRenderer.on('ollama:pull-progress', listener)
    return () => ipcRenderer.removeListener('ollama:pull-progress', listener)
  },

  checkOllamaStatus: (baseUrl?: string) => ipcRenderer.invoke('ollama:checkStatus', baseUrl)
})
