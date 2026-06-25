import { create } from 'zustand'
import type { FileItem } from '../types'

interface FileStoreState {
  workspacePath: string | null
  workspaceName: string | null
  fileItems: FileItem[]
  openTabs: string[]
  activeTab: string | null
  tabContents: Record<string, string>
  savedContents: Record<string, string>
  cursorPosition: { line: number; col: number }
  selectedText: string
  pendingInsert: { id: number; text: string } | null
  pendingOpenFile: string | null

  setWorkspace: (path: string | null, name: string | null, items: FileItem[]) => void
  setFileItems: (items: FileItem[]) => void
  openFile: (filePath: string, content: string) => void
  closeFile: (filePath: string) => void
  updateFileContent: (filePath: string, content: string) => void
  saveFile: (filePath: string) => void
  setActiveTab: (filePath: string | null) => void
  setCursorPosition: (line: number, col: number) => void
  setSelectedText: (text: string) => void
  requestInsertText: (text: string) => void
  requestOpenFile: (filePath: string) => void
  clearPendingOpenFile: () => void
  handlePathRenamed: (oldPath: string, newPath: string) => void
  handlePathDeleted: (deletedPath: string) => void
  clearWorkspace: () => void
  isDirty: (filePath: string) => boolean
}

export const useFileStore = create<FileStoreState>((set, get) => ({
  workspacePath: null,
  workspaceName: null,
  fileItems: [],
  openTabs: [],
  activeTab: null,
  tabContents: {},
  savedContents: {},
  cursorPosition: { line: 1, col: 1 },
  selectedText: '',
  pendingInsert: null,
  pendingOpenFile: null,

  setWorkspace: (path, name, items) => set({
    workspacePath: path,
    workspaceName: name,
    fileItems: items,
    openTabs: [],
    activeTab: null,
    tabContents: {},
    savedContents: {},
    selectedText: '',
    pendingInsert: null,
    pendingOpenFile: null,
  }),

  setFileItems: (items) => set({ fileItems: items }),

  openFile: (filePath, content) => set((state) => {
    const isAlreadyOpen = state.openTabs.includes(filePath)
    const newTabs = isAlreadyOpen ? state.openTabs : [...state.openTabs, filePath]

    return {
      openTabs: newTabs,
      activeTab: filePath,
      tabContents: {
        ...state.tabContents,
        [filePath]: state.tabContents[filePath] !== undefined ? state.tabContents[filePath] : content
      },
      savedContents: {
        ...state.savedContents,
        [filePath]: state.savedContents[filePath] !== undefined ? state.savedContents[filePath] : content
      }
    }
  }),

  closeFile: (filePath) => set((state) => {
    const newTabs = state.openTabs.filter((tab) => tab !== filePath)
    let newActive = state.activeTab

    if (state.activeTab === filePath) {
      newActive = newTabs.length > 0 ? newTabs[newTabs.length - 1] : null
    }

    const newContents = { ...state.tabContents }
    const newSavedContents = { ...state.savedContents }
    delete newContents[filePath]
    delete newSavedContents[filePath]

    return {
      openTabs: newTabs,
      activeTab: newActive,
      tabContents: newContents,
      savedContents: newSavedContents,
      cursorPosition: newActive ? state.cursorPosition : { line: 1, col: 1 }
    }
  }),

  updateFileContent: (filePath, content) => set((state) => ({
    tabContents: {
      ...state.tabContents,
      [filePath]: content
    }
  })),

  saveFile: (filePath) => set((state) => ({
    savedContents: {
      ...state.savedContents,
      [filePath]: state.tabContents[filePath] || ''
    }
  })),

  setActiveTab: (filePath) => set({ activeTab: filePath, selectedText: '' }),

  setCursorPosition: (line, col) => set({ cursorPosition: { line, col } }),

  setSelectedText: (text) => set({ selectedText: text }),

  requestInsertText: (text) => set({ pendingInsert: { id: Date.now(), text } }),

  requestOpenFile: (filePath) => set({ pendingOpenFile: filePath }),

  clearPendingOpenFile: () => set({ pendingOpenFile: null }),

  handlePathRenamed: (oldPath, newPath) => set((state) => {
    const newTabs = state.openTabs.map(t => t === oldPath ? newPath : t)
    const newActive = state.activeTab === oldPath ? newPath : state.activeTab
    const newContents = { ...state.tabContents }
    const newSaved = { ...state.savedContents }

    if (newContents[oldPath] !== undefined) {
      newContents[newPath] = newContents[oldPath]
      delete newContents[oldPath]
    }
    if (newSaved[oldPath] !== undefined) {
      newSaved[newPath] = newSaved[oldPath]
      delete newSaved[oldPath]
    }

    return {
      openTabs: newTabs,
      activeTab: newActive,
      tabContents: newContents,
      savedContents: newSaved,
    }
  }),

  handlePathDeleted: (deletedPath) => set((state) => {
    if (!state.openTabs.includes(deletedPath)) return state
    const newTabs = state.openTabs.filter(t => t !== deletedPath)
    const newActive = state.activeTab === deletedPath
      ? (newTabs.length > 0 ? newTabs[newTabs.length - 1] : null)
      : state.activeTab
    const newContents = { ...state.tabContents }
    const newSaved = { ...state.savedContents }
    delete newContents[deletedPath]
    delete newSaved[deletedPath]
    return {
      openTabs: newTabs,
      activeTab: newActive,
      tabContents: newContents,
      savedContents: newSaved,
    }
  }),

  clearWorkspace: () => set({
    workspacePath: null,
    workspaceName: null,
    fileItems: [],
    openTabs: [],
    activeTab: null,
    tabContents: {},
    savedContents: {},
    cursorPosition: { line: 1, col: 1 },
    selectedText: '',
    pendingInsert: null,
    pendingOpenFile: null,
  }),

  isDirty: (filePath) => {
    const state = get()
    return state.tabContents[filePath] !== state.savedContents[filePath]
  },
}))
