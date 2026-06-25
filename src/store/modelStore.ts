import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { OllamaModel } from '../types'

interface ModelStoreState {
  models: OllamaModel[]
  selectedModel: string | null
  isLoadingModels: boolean
  modelsError: string | null
  isAddModelDialogOpen: boolean
  
  // Pulling status
  isPulling: boolean
  pullingModelName: string | null
  pullStatus: string
  pullProgress: number // 0 to 100
  pullError: string | null

  // Actions
  setModels: (models: OllamaModel[]) => void
  setSelectedModel: (modelName: string | null) => void
  setIsLoadingModels: (loading: boolean) => void
  setModelsError: (error: string | null) => void
  setAddModelDialogOpen: (isOpen: boolean) => void
  
  startPulling: (modelName: string) => void
  updatePullProgress: (status: string, progress: number) => void
  finishPulling: (success: boolean, error?: string | null) => void
  resetPullState: () => void
}

export const useModelStore = create<ModelStoreState>()(
  persist(
    (set) => ({
      models: [],
      selectedModel: null,
      isLoadingModels: false,
      modelsError: null,
      isAddModelDialogOpen: false,
      
      isPulling: false,
      pullingModelName: null,
      pullStatus: '',
      pullProgress: 0,
      pullError: null,

      setModels: (models) => set((state) => {
        // If selectedModel is not in the new list, but the list isn't empty, pick the first one.
        // If selectedModel is already set, keep it.
        const modelNames = models.map((m) => m.name)
        let nextSelected = state.selectedModel
        if (models.length > 0 && (!nextSelected || !modelNames.includes(nextSelected))) {
          nextSelected = models[0].name
        }
        return { models, selectedModel: nextSelected }
      }),

      setSelectedModel: (modelName) => set({ selectedModel: modelName }),
      
      setIsLoadingModels: (loading) => set({ isLoadingModels: loading }),
      
      setModelsError: (error) => set({ modelsError: error }),

      setAddModelDialogOpen: (isOpen) => set({ isAddModelDialogOpen: isOpen }),

      startPulling: (modelName) => set({
        isPulling: true,
        pullingModelName: modelName,
        pullStatus: 'Starting download...',
        pullProgress: 0,
        pullError: null
      }),

      updatePullProgress: (status, progress) => set({
        pullStatus: status,
        pullProgress: progress
      }),

      finishPulling: (success, error = null) => set((state) => ({
        isPulling: false,
        pullStatus: success ? 'Successfully downloaded!' : `Failed: ${error}`,
        pullProgress: success ? 100 : 0,
        pullError: error,
        // Reset pulling details after a delay if needed, handled in UI
      })),

      resetPullState: () => set({
        isPulling: false,
        pullingModelName: null,
        pullStatus: '',
        pullProgress: 0,
        pullError: null
      })
    }),
    {
      name: 'hikari-model-store',
      partialize: (state) => ({
        selectedModel: state.selectedModel
      })
    }
  )
)
