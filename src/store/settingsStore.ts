import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface SettingsState {
  baseUrl: string
  isOpen: boolean
  autoApproveAiActions: boolean
  lastWorkspacePath: string | null
  recentWorkspaces: string[]

  setBaseUrl: (url: string) => void
  setIsOpen: (isOpen: boolean) => void
  setAutoApproveAiActions: (value: boolean) => void
  setLastWorkspace: (path: string) => void
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      baseUrl: 'http://localhost:11434',
      isOpen: false,
      autoApproveAiActions: false,
      lastWorkspacePath: null,
      recentWorkspaces: [],

      setBaseUrl: (url) => set({ baseUrl: url }),
      setIsOpen: (isOpen) => set({ isOpen }),
      setAutoApproveAiActions: (value) => set({ autoApproveAiActions: value }),

      setLastWorkspace: (path) => {
        const recent = get().recentWorkspaces.filter(p => p !== path)
        recent.unshift(path)
        set({
          lastWorkspacePath: path,
          recentWorkspaces: recent.slice(0, 10),
        })
      },
    }),
    {
      name: 'hikari-settings-store',
      partialize: (state) => ({
        baseUrl: state.baseUrl,
        autoApproveAiActions: state.autoApproveAiActions,
        lastWorkspacePath: state.lastWorkspacePath,
        recentWorkspaces: state.recentWorkspaces,
      })
    }
  )
)
