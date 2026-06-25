import { ollamaService } from './ollamaService'
import { useChatStore } from '../store/chatStore'
import { useFileStore } from '../store/fileStore'
import { useModelStore } from '../store/modelStore'
import { useSettingsStore } from '../store/settingsStore'
import { workspaceService } from './workspaceService'
import { executeTool, parseToolCalls, stripToolCalls, getToolsSystemPrompt } from './tools/fileTools'

const MAX_TOOL_ITERATIONS = 10
const EMPTY_RESPONSE_TEXT = 'The model finished without returning a response. Try again, or ask Hikari to inspect a specific file or folder.'
let cancelRequested = false

async function streamChat(messages: Array<{ role: string; content: string }>, onToken: (token: string) => void): Promise<{ success: boolean; error?: string }> {
  const { baseUrl } = useSettingsStore.getState()
  const selectedModel = useModelStore.getState().selectedModel
  if (!selectedModel) return { success: false, error: 'No model selected.' }

  return new Promise((resolve) => {
    const cleanup = window.electronAPI.onChatStream((_, data) => {
      if (data.error) {
        cleanup()
        resolve({ success: false, error: data.error })
      } else if (data.done) {
        cleanup()
        resolve({ success: true })
      } else if (data.text !== undefined) {
        onToken(data.text)
      }
    })

    window.electronAPI.ollamaChat({ model: selectedModel, messages, baseUrl }).then((result) => {
      if (!result.success) {
        cleanup()
        resolve(result)
      }
    })
  })
}

export const agentService = {
  async cancel(): Promise<void> {
    cancelRequested = true
    await window.electronAPI.ollamaCancelChat()
    useChatStore.getState().stopStreaming()
  },

  async sendMessage(userText: string): Promise<void> {
    cancelRequested = false
    const chatStore = useChatStore.getState()
    const fileStore = useFileStore.getState()
    const selectedModel = useModelStore.getState().selectedModel

    if (!selectedModel) {
      chatStore.addMessage('assistant', 'No model selected. Please select or add an Ollama model first.', true)
      return
    }

    const workspacePath = fileStore.workspacePath
    const activeFileName = fileStore.activeTab
      ? workspaceService.toRelativePath(fileStore.activeTab)
      : null
    const currentCode = fileStore.activeTab ? (fileStore.tabContents[fileStore.activeTab] || '') : ''

    const systemPrompt = `You are Hikari, a premium AI coding assistant with full filesystem access to the user's workspace.

Workspace: ${workspacePath || 'None open'}
Current file: ${activeFileName || 'None'}
${activeFileName ? `File content preview:\n\`\`\`\n${currentCode.slice(0, 2000)}\n\`\`\`` : ''}
${fileStore.selectedText ? `Selected text:\n\`\`\`\n${fileStore.selectedText.slice(0, 1000)}\n\`\`\`` : ''}

${workspacePath ? getToolsSystemPrompt() : 'No workspace is open. Ask the user to open a folder first before performing file operations.'}

When completing tasks, execute file operations directly using tools. Provide brief summaries of what you did.`

    const messages: Array<{ role: string; content: string }> = [
      { role: 'system', content: systemPrompt },
      ...chatStore.messages.filter(m => m.role !== 'tool').slice(-12).map(m => ({ role: m.role, content: m.content })),
      { role: 'user', content: userText },
    ]

    await this.runAgentLoop(messages, userText)
  },

  async runAgentLoop(messages: Array<{ role: string; content: string }>, originalUserText = ''): Promise<void> {
    const chatStore = useChatStore.getState()
    let iterations = 0

    while (iterations < MAX_TOOL_ITERATIONS) {
      if (cancelRequested) {
        chatStore.stopStreaming()
        return
      }

      iterations++
      chatStore.startStreaming()

      let fullResponse = ''
      const result = await streamChat(messages, (token) => {
        fullResponse += token
        chatStore.appendStreamToken(token)
      })

      if (!result.success) {
        if (cancelRequested) {
          chatStore.stopStreaming()
          return
        }
        chatStore.endStreaming(result.error || 'Failed to connect to model')
        return
      }

      if (cancelRequested) {
        chatStore.stopStreaming()
        return
      }

      const toolCalls = parseToolCalls(fullResponse)
      const textContent = stripToolCalls(fullResponse)

      if (!fullResponse.trim()) {
        chatStore.endStreaming(EMPTY_RESPONSE_TEXT)
        return
      }

      if (toolCalls.length === 0 && looksLikeToolAttempt(fullResponse)) {
        chatStore.endStreaming('I tried to use a workspace tool, but the tool call was not valid. Please retry the request; I will inspect the relevant files first and make a targeted edit.')
        return
      }

      chatStore.endStreaming()

      if (toolCalls.length === 0) return

      const lastMsg = useChatStore.getState().messages.at(-1)
      if (lastMsg && lastMsg.content === fullResponse) {
        chatStore.updateMessage(lastMsg.id, textContent || 'Using workspace tools...')
      }

      messages.push({ role: 'assistant', content: fullResponse })

      const toolResults: string[] = []
      for (const call of toolCalls) {
        if (cancelRequested) {
          chatStore.stopStreaming()
          return
        }
        const toolResult = await executeTool(call.name, call.arguments)
        toolResults.push(`[${call.name}] ${toolResult.success ? 'OK' : 'FAILED'}: ${toolResult.output}`)
      }

      const resultsText = toolResults.join('\n')
      chatStore.addMessage('tool', resultsText)

      messages.push({
        role: 'user',
        content: `Original request: ${originalUserText}\n\nTool results:\n${resultsText}\n\nContinue with the task. If a tool failed, correct the call or use a more precise read/replace/append operation. If complete, summarize the changes and verification.`,
      })
    }

    chatStore.addMessage('assistant', 'Reached maximum tool iterations. Please continue manually if needed.')
  },
}

function looksLikeToolAttempt(text: string): boolean {
  return /<\/?tool_call>|"name"\s*:|"arguments"\s*:|replace_in_file|read_file|write_file|search_text/.test(text)
}
