import { create } from 'zustand'
import type { ChatMessage } from '../types'

interface ChatStoreState {
  messages: ChatMessage[]
  isStreaming: boolean
  streamedResponse: string
  chatInput: string

  // Actions
  addMessage: (role: 'user' | 'assistant' | 'system' | 'tool', content: string, isError?: boolean) => string
  updateMessage: (id: string, content: string) => void
  setChatInput: (input: string) => void
  startStreaming: () => void
  appendStreamToken: (token: string) => void
  endStreaming: (errorText?: string) => void
  stopStreaming: () => void
  clearMessages: () => void
}

export const useChatStore = create<ChatStoreState>((set) => ({
  messages: [],
  isStreaming: false,
  streamedResponse: '',
  chatInput: '',

  addMessage: (role, content, isError = false) => {
    const id = Math.random().toString(36).substring(2, 9)
    const newMessage: ChatMessage = {
      id,
      role,
      content,
      timestamp: Date.now(),
      isError
    }
    set((state) => ({
      messages: [...state.messages, newMessage]
    }))
    return id
  },

  updateMessage: (id, content) => set((state) => ({
    messages: state.messages.map((msg) =>
      msg.id === id ? { ...msg, content } : msg
    )
  })),

  setChatInput: (input) => set({ chatInput: input }),

  startStreaming: () => set({
    isStreaming: true,
    streamedResponse: ''
  }),

  appendStreamToken: (token) => set((state) => ({
    streamedResponse: state.streamedResponse + token
  })),

  endStreaming: (errorText) => set((state) => {
    const content = errorText || state.streamedResponse.trim()
    if (content) {
      const id = Math.random().toString(36).substring(2, 9)
      const newMessage: ChatMessage = {
        id,
        role: 'assistant',
        content,
        timestamp: Date.now(),
        isError: !!errorText
      }
      return {
        messages: [...state.messages, newMessage],
        isStreaming: false,
        streamedResponse: ''
      }
    }
    return {
      isStreaming: false,
      streamedResponse: ''
    }
  }),

  stopStreaming: () => set({
    isStreaming: false,
    streamedResponse: '',
  }),

  clearMessages: () => set({ messages: [], streamedResponse: '', isStreaming: false })
}))
