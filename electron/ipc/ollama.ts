import { ipcMain } from 'electron'
import * as http from 'http'
import * as https from 'https'
import { URL } from 'url'

// Default Ollama base URL
const DEFAULT_OLLAMA_URL = 'http://localhost:11434'

// Helper to make streaming HTTP/HTTPS requests
function requestStream(
  urlStr: string,
  method: 'GET' | 'POST',
  bodyObj: any,
  onChunk: (chunk: string) => void,
  onEnd: () => void,
  onError: (err: any) => void
) {
  try {
    const parsedUrl = new URL(urlStr)
    const isHttps = parsedUrl.protocol === 'https:'
    const client = isHttps ? https : http

    const options: http.RequestOptions = {
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || (isHttps ? 443 : 80),
      path: parsedUrl.pathname + parsedUrl.search,
      method: method,
      headers: {
        'Content-Type': 'application/json',
      },
    }

    const req = client.request(options, (res) => {
      if (res.statusCode && res.statusCode >= 400) {
        onError(new Error(`Ollama returned status code ${res.statusCode}`))
        return
      }

      res.setEncoding('utf-8')
      let buffer = ''

      res.on('data', (chunk) => {
        buffer += chunk
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''
        for (const line of lines) {
          if (line.trim()) {
            onChunk(line)
          }
        }
      })

      res.on('end', () => {
        if (buffer.trim()) {
          onChunk(buffer)
        }
        onEnd()
      })
    })

    req.on('error', (err) => {
      onError(err)
    })

    if (bodyObj) {
      req.write(JSON.stringify(bodyObj))
    }
    req.end()

    return {
      abort: () => req.destroy()
    }
  } catch (error: any) {
    onError(error)
    return {
      abort: () => {}
    }
  }
}

// Helper to perform simple non-streaming GET/POST requests
function requestJson(urlStr: string, method: 'GET' | 'POST', bodyObj?: any): Promise<any> {
  return new Promise((resolve, reject) => {
    try {
      const parsedUrl = new URL(urlStr)
      const isHttps = parsedUrl.protocol === 'https:'
      const client = isHttps ? https : http

      const options: http.RequestOptions = {
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || (isHttps ? 443 : 80),
        path: parsedUrl.pathname + parsedUrl.search,
        method: method,
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 3000, // 3 seconds timeout
      }

      const req = client.request(options, (res) => {
        let responseData = ''
        res.setEncoding('utf-8')
        res.on('data', (chunk) => {
          responseData += chunk
        })
        res.on('end', () => {
          if (res.statusCode && res.statusCode >= 400) {
            reject(new Error(`Ollama returned status code ${res.statusCode}: ${responseData}`))
            return
          }
          try {
            resolve(JSON.parse(responseData))
          } catch (e) {
            resolve(responseData)
          }
        })
      })

      req.on('timeout', () => {
        req.destroy()
        reject(new Error('Connection timed out'))
      })

      req.on('error', (err) => {
        reject(err)
      })

      if (bodyObj) {
        req.write(JSON.stringify(bodyObj))
      }
      req.end()
    } catch (error) {
      reject(error)
    }
  })
}

export function registerOllamaHandlers() {
  let activeChatRequest: { abort: () => void } | null = null
  let chatCancelled = false

  // 1. Check Ollama Status
  ipcMain.handle('ollama:checkStatus', async (_, baseUrl?: string) => {
    const url = `${baseUrl || DEFAULT_OLLAMA_URL}/api/tags`
    try {
      await requestJson(url, 'GET')
      return { success: true }
    } catch (error: any) {
      console.error('Ollama connection failed:', error.message)
      return { success: false, error: error.message }
    }
  })

  // 2. Fetch Installed Models
  ipcMain.handle('ollama:listModels', async (_, baseUrl?: string) => {
    const url = `${baseUrl || DEFAULT_OLLAMA_URL}/api/tags`
    try {
      const data = await requestJson(url, 'GET')
      // Ollama returns { models: [ { name: "...", ... } ] }
      return { success: true, models: data.models || [] }
    } catch (error: any) {
      return { success: false, error: error.message, models: [] }
    }
  })

  // 3. Streaming Chat
  ipcMain.handle('ollama:chat', async (event, payload: { model: string; messages: any[]; options?: any; baseUrl?: string }) => {
    if (activeChatRequest) {
      chatCancelled = true
      activeChatRequest.abort()
      activeChatRequest = null
    }
    chatCancelled = false

    const { model, messages, options, baseUrl } = payload
    const url = `${baseUrl || DEFAULT_OLLAMA_URL}/api/chat`
    
    const requestBody = {
      model,
      messages,
      stream: true,
      options: {
        num_predict: options?.num_predict ?? -1,
      }
    }

    return new Promise((resolve) => {
      const sender = event.sender

      activeChatRequest = requestStream(
        url,
        'POST',
        requestBody,
        (line) => {
          try {
            const data = JSON.parse(line)
            const text = data.message?.content || ''
            sender.send('ollama:chat-stream', { text, done: data.done === true })
          } catch (e) {
            // Ignore parse errors on incomplete chunks
          }
        },
        () => {
          sender.send('ollama:chat-stream', { done: true })
          activeChatRequest = null
          resolve({ success: true })
        },
        (error) => {
          sender.send('ollama:chat-stream', {
            done: true,
            error: chatCancelled ? undefined : error.message,
            cancelled: chatCancelled,
          })
          activeChatRequest = null
          chatCancelled = false
          resolve({ success: false, error: error.message })
        }
      )
    })
  })

  ipcMain.handle('ollama:cancelChat', async (event) => {
    if (activeChatRequest) {
      chatCancelled = true
      activeChatRequest.abort()
      activeChatRequest = null
    }
    event.sender.send('ollama:chat-stream', { done: true, cancelled: true })
    return { success: true }
  })

  // 4. Streaming Pull Model
  let activePullRequest: { abort: () => void } | null = null

  ipcMain.handle('ollama:pullModel', async (event, modelName: string, baseUrl?: string) => {
    if (activePullRequest) {
      activePullRequest.abort()
      activePullRequest = null
    }

    const url = `${baseUrl || DEFAULT_OLLAMA_URL}/api/pull`
    const requestBody = {
      name: modelName,
      stream: true
    }

    return new Promise((resolve) => {
      const sender = event.sender

      activePullRequest = requestStream(
        url,
        'POST',
        requestBody,
        (line) => {
          try {
            const data = JSON.parse(line)
            sender.send('ollama:pull-progress', {
              status: data.status || 'pulling',
              completed: data.completed,
              total: data.total,
              done: data.status === 'success'
            })
          } catch (e) {
            // Ignore parse errors
          }
        },
        () => {
          sender.send('ollama:pull-progress', { status: 'success', done: true })
          activePullRequest = null
          resolve({ success: true })
        },
        (error) => {
          sender.send('ollama:pull-progress', { status: 'error', done: true, error: error.message })
          activePullRequest = null
          resolve({ success: false, error: error.message })
        }
      )
    })
  })
}
