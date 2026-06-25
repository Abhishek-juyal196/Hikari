import { create } from 'zustand'
import type { FileItem, PendingConfirmation } from '../types'

interface WorkspaceStoreState {
  expandedPaths: Set<string>
  loadedChildren: Record<string, FileItem[]>
  clipboard: { path: string; operation: 'copy' | 'cut' } | null
  pendingConfirmation: PendingConfirmation | null
  isSearchOpen: boolean
  isTerminalOpen: boolean
  searchQuery: string
  searchMode: 'files' | 'text'
  useRegex: boolean

  resetTree: (rootPath: string) => void
  clearTree: () => void
  toggleExpanded: (path: string) => void
  setExpanded: (path: string, expanded: boolean) => void
  setLoadedChildren: (path: string, items: FileItem[]) => void
  clearLoadedChildren: () => void
  setClipboard: (clipboard: { path: string; operation: 'copy' | 'cut' } | null) => void
  requestConfirmation: (title: string, message: string, action: () => Promise<void>) => Promise<boolean>
  resolveConfirmation: (approved: boolean) => void
  setSearchOpen: (open: boolean) => void
  setTerminalOpen: (open: boolean) => void
  setSearchQuery: (query: string) => void
  setSearchMode: (mode: 'files' | 'text') => void
  setUseRegex: (use: boolean) => void
}

export const useWorkspaceStore = create<WorkspaceStoreState>((set, get) => ({
  expandedPaths: new Set(),
  loadedChildren: {},
  clipboard: null,
  pendingConfirmation: null,
  isSearchOpen: false,
  isTerminalOpen: false,
  searchQuery: '',
  searchMode: 'files',
  useRegex: false,

  resetTree: (rootPath) => set({
    expandedPaths: new Set([rootPath]),
    loadedChildren: {},
    clipboard: null,
  }),

  clearTree: () => set({
    expandedPaths: new Set(),
    loadedChildren: {},
    clipboard: null,
  }),

  toggleExpanded: (path) => set((state) => {
    const next = new Set(state.expandedPaths)
    if (next.has(path)) next.delete(path)
    else next.add(path)
    return { expandedPaths: next }
  }),

  setExpanded: (path, expanded) => set((state) => {
    const next = new Set(state.expandedPaths)
    if (expanded) next.add(path)
    else next.delete(path)
    return { expandedPaths: next }
  }),

  setLoadedChildren: (path, items) => set((state) => ({
    loadedChildren: { ...state.loadedChildren, [path]: items }
  })),

  clearLoadedChildren: () => set({ loadedChildren: {} }),

  setClipboard: (clipboard) => set({ clipboard }),

  requestConfirmation: (title, message, action) => {
    return new Promise((resolve) => {
      set({
        pendingConfirmation: {
          id: Math.random().toString(36).slice(2),
          title,
          message,
          action,
          resolve,
        }
      })
    })
  },

  resolveConfirmation: (approved) => {
    const pending = get().pendingConfirmation
    if (!pending) return

    set({ pendingConfirmation: null })
    pending.resolve(approved)

    if (approved) {
      pending.action().catch((err) => {
        console.error('Confirmation action failed:', err)
      })
    }
  },

  setSearchOpen: (open) => set({ isSearchOpen: open }),
  setTerminalOpen: (open) => set({ isTerminalOpen: open }),
  setSearchQuery: (query) => set({ searchQuery: query }),
  setSearchMode: (mode) => set({ searchMode: mode }),
  setUseRegex: (use) => set({ useRegex: use }),
}))
