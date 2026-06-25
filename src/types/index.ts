export interface FileItem {
  name: string
  path: string
  isDirectory: boolean
  children?: FileItem[]
  isOpen?: boolean
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system' | 'tool'
  content: string
  timestamp: number
  isError?: boolean
  toolCalls?: ToolCall[]
  toolName?: string
}

export interface ToolCall {
  id: string
  name: string
  arguments: Record<string, unknown>
  status?: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'
  result?: string
}

export interface SearchResult {
  path: string
  line?: number
  column?: number
  text?: string
  name?: string
}

export interface PendingConfirmation {
  id: string
  title: string
  message: string
  action: () => Promise<void>
  resolve: (approved: boolean) => void
}

export interface OllamaModel {
  name: string
  size?: number
  digest?: string
  modified_at?: string
}

export interface Settings {
  baseUrl: string
  defaultModel: string
  autoApproveAiActions: boolean
  lastWorkspacePath: string | null
  recentWorkspaces: string[]
}

export interface ElectronAPI {
  minimizeWindow: () => Promise<void>
  toggleMaximizeWindow: () => Promise<boolean>
  closeWindow: () => Promise<void>
  readClipboardText: () => string
  writeClipboardText: (text: string) => void

  openFolder: () => Promise<{ path: string; name: string; items: FileItem[] } | null>
  createProjectDialog: () => Promise<{ parentPath: string } | null>
  createProject: (parentPath: string, projectName: string) => Promise<{ success: boolean; path?: string; name?: string; items?: FileItem[]; error?: string }>
  openWorkspace: (folderPath: string) => Promise<{ success: boolean; path?: string; name?: string; items?: FileItem[]; error?: string }>
  readFile: (filePath: string) => Promise<{ content: string; success: boolean; error?: string }>
  writeFile: (filePath: string, content: string) => Promise<{ success: boolean; error?: string }>
  appendFile: (filePath: string, content: string) => Promise<{ success: boolean; error?: string }>
  listDirectory: (dirPath: string) => Promise<{ items: FileItem[]; success: boolean; error?: string }>
  listDirectoryRecursive: (dirPath: string) => Promise<{ items: FileItem[]; success: boolean; error?: string }>
  createFile: (filePath: string, content?: string) => Promise<{ success: boolean; error?: string }>
  createDirectory: (dirPath: string) => Promise<{ success: boolean; error?: string }>
  renamePath: (oldPath: string, newPath: string) => Promise<{ success: boolean; error?: string }>
  deletePath: (targetPath: string) => Promise<{ success: boolean; error?: string }>
  copyPath: (sourcePath: string, destPath: string) => Promise<{ success: boolean; error?: string }>
  movePath: (sourcePath: string, destPath: string) => Promise<{ success: boolean; error?: string }>
  exists: (targetPath: string) => Promise<{ success: boolean; exists: boolean; error?: string }>
  searchFiles: (rootPath: string, pattern: string) => Promise<{ success: boolean; results: SearchResult[]; error?: string }>
  searchText: (rootPath: string, query: string, useRegex: boolean) => Promise<{ success: boolean; results: SearchResult[]; error?: string }>
  revealInExplorer: (targetPath: string) => Promise<{ success: boolean; error?: string }>
  watchWorkspace: (rootPath: string) => Promise<{ success: boolean; watcherId?: number; error?: string }>
  unwatchWorkspace: (watcherId: number) => Promise<{ success: boolean }>
  onWatchEvent: (callback: (event: unknown, data: { watcherId: number; path: string; filename: string }) => void) => () => void

  terminalExecute: (payload: { command: string; cwd: string }) => Promise<{ success: boolean; processId?: number; stdout?: string; stderr?: string; exitCode?: number | null; error?: string }>
  terminalKill: (processId: number) => Promise<{ success: boolean }>
  onTerminalOutput: (callback: (event: unknown, data: { processId: number; type: string; text?: string; code?: number | null }) => void) => () => void

  ollamaChat: (payload: { model: string; messages: unknown[]; options?: unknown; baseUrl?: string }) => Promise<{ success: boolean; error?: string }>
  ollamaCancelChat: () => Promise<{ success: boolean; error?: string }>
  onChatStream: (callback: (event: unknown, data: { text?: string; done: boolean; error?: string; cancelled?: boolean }) => void) => () => void

  ollamaListModels: (baseUrl?: string) => Promise<{ success: boolean; error?: string; models: OllamaModel[] }>

  ollamaPullModel: (modelName: string, baseUrl?: string) => Promise<{ success: boolean; error?: string }>
  onPullProgress: (callback: (event: unknown, data: { status: string; completed?: number; total?: number; done: boolean; error?: string }) => void) => () => void

  checkOllamaStatus: (baseUrl?: string) => Promise<{ success: boolean; error?: string }>
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}
