import { useModelStore } from '../store/modelStore'
import { useChatStore } from '../store/chatStore'
import { useSettingsStore } from '../store/settingsStore'

export const ollamaService = {
  cancelChat: async () => window.electronAPI.ollamaCancelChat(),

  checkOllamaStatus: async () => {
    const baseUrl = useSettingsStore.getState().baseUrl
    return window.electronAPI.checkOllamaStatus(baseUrl)
  },

  listModels: async () => {
    const baseUrl = useSettingsStore.getState().baseUrl
    return window.electronAPI.ollamaListModels(baseUrl)
  },

  pullModel: async (modelName: string) => {
    const baseUrl = useSettingsStore.getState().baseUrl
    const store = useModelStore.getState()
    
    store.startPulling(modelName)
    
    const cleanup = window.electronAPI.onPullProgress((_, data) => {
      if (data.error) {
        store.finishPulling(false, data.error)
        cleanup()
      } else if (data.done || data.status === 'success') {
        store.finishPulling(true)
        // Refresh list
        ollamaService.listModels().then((res) => {
          if (res.success) {
            useModelStore.getState().setModels(res.models)
          }
        })
        cleanup()
      } else {
        let percent = 0
        if (data.total && data.completed) {
          percent = Math.round((data.completed / data.total) * 100)
        }
        // If status is "success" or done, make progress 100
        const displayStatus = `${data.status} ${percent > 0 ? `(${percent}%)` : ''}`
        store.updatePullProgress(displayStatus, percent)
      }
    })

    const result = await window.electronAPI.ollamaPullModel(modelName, baseUrl)
    if (!result.success) {
      store.finishPulling(false, result.error || 'Failed to initiate pull')
      cleanup()
    }
    return result
  },

  sendChatMessage: async (messages: any[]) => {
    const { baseUrl } = useSettingsStore.getState()
    const selectedModel = useModelStore.getState().selectedModel
    const store = useChatStore.getState()

    if (!selectedModel) {
      return { success: false, error: 'No model selected. Please select or add an Ollama model first.' }
    }

    store.startStreaming()

    const cleanup = window.electronAPI.onChatStream((_, data) => {
      if (data.error) {
        store.endStreaming(data.error)
        cleanup()
      } else if (data.done) {
        store.endStreaming()
        cleanup()
      } else if (data.text !== undefined) {
        store.appendStreamToken(data.text)
      }
    })

    const result = await window.electronAPI.ollamaChat({
      model: selectedModel,
      messages,
      baseUrl,
    })

    if (!result.success) {
      store.endStreaming(result.error || 'Failed to connect to model')
      cleanup()
    }
    return result
  },

  sendChatMessageRaw: async (messages: any[]) => {
    const { baseUrl } = useSettingsStore.getState()
    const selectedModel = useModelStore.getState().selectedModel

    if (!selectedModel) {
      return { success: false, error: 'No model selected.' }
    }

    return window.electronAPI.ollamaChat({
      model: selectedModel,
      messages,
      baseUrl,
    })
  }
}
