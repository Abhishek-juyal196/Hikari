import React, { useRef, useEffect, useState } from 'react'
import {
  Send, Trash2, FileCode, CheckCircle2, Bot, User,
  Sparkles, ClipboardPaste, Square
} from 'lucide-react'
import { ModelSelector } from '../ModelSelector/ModelSelector'
import { useChatStore } from '../../store/chatStore'
import { useFileStore } from '../../store/fileStore'
import { useModelStore } from '../../store/modelStore'
import { agentService } from '../../services/agentService'

export const ChatPanel: React.FC = () => {
  const { messages, isStreaming, streamedResponse, chatInput, addMessage, setChatInput, clearMessages } = useChatStore()
  const { activeTab, tabContents, selectedText, requestInsertText } = useFileStore()
  const { selectedModel } = useModelStore()
  const messageEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [showScrollBtn, setShowScrollBtn] = useState(false)

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, streamedResponse])

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!chatInput.trim() || isStreaming) return

    const userText = chatInput.trim()
    setChatInput('')

    addMessage('user', userText)

    try {
      await agentService.sendMessage(userText)
    } catch (err: any) {
      addMessage('assistant', `Error: ${err.message}`, true)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleStop = async () => {
    await agentService.cancel()
  }

  const handleClear = async () => {
    if (isStreaming) {
      await agentService.cancel()
    }
    clearMessages()
  }

  const renderContent = (content: string) => {
    if (!content) return null
    const parts = content.split(/(```[\s\S]*?```)/g)

    return parts.map((part, i) => {
      if (part.startsWith('```')) {
        const lines = part.replace(/^```|```$/g, '').split('\n')
        const lang = lines[0]?.trim().toLowerCase() || ''
        const code = (lang && lang.length < 15 ? lines.slice(1) : lines).join('\n').trim()
        return (
          <div key={i} className="chat-code-block">
            <div className="chat-code-header">
              <span>{lang || 'code'}</span>
              <button
                onClick={() => window.electronAPI.writeClipboardText(code)}
                style={{
                  fontSize: 9, fontWeight: 700, color: '#00D8E6',
                  background: 'transparent', border: 'none', cursor: 'pointer',
                  letterSpacing: '0.05em', textTransform: 'uppercase', fontFamily: 'Inter',
                }}
                onMouseEnter={e => (e.currentTarget as HTMLElement).style.color = '#009BB0'}
                onMouseLeave={e => (e.currentTarget as HTMLElement).style.color = '#00D8E6'}
              >
                Copy
              </button>
              <button
                onClick={() => {
                  if (!activeTab) {
                    alert('Open a file before inserting generated code.')
                    return
                  }
                  requestInsertText(code)
                }}
                title="Insert into active editor"
                style={{
                  display: 'flex', alignItems: 'center', gap: 3,
                  fontSize: 9, fontWeight: 700, color: '#008B99',
                  background: 'transparent', border: 'none', cursor: 'pointer',
                  letterSpacing: '0.05em', textTransform: 'uppercase', fontFamily: 'Inter',
                }}
                onMouseEnter={e => (e.currentTarget as HTMLElement).style.color = '#006D78'}
                onMouseLeave={e => (e.currentTarget as HTMLElement).style.color = '#008B99'}
              >
                <ClipboardPaste size={10} />
                Insert
              </button>
            </div>
            <pre className="chat-code-body">{code}</pre>
          </div>
        )
      }

      // Process inline code and text
      const inlineParts = part.split(/(`[^`]+`)/g)
      return (
        <p key={i} style={{ fontSize: 12, lineHeight: 1.65, color: '#1A1A1A', margin: '3px 0', whiteSpace: 'pre-wrap' }}>
          {inlineParts.map((sp, si) => {
            if (sp.startsWith('`') && sp.endsWith('`')) {
              return (
                <code key={si} style={{
                  fontFamily: 'Fira Code, monospace', fontSize: 11,
                  background: '#F0F8FF', border: '1px solid #E0F4FF',
                  borderRadius: 4, padding: '1px 5px', color: '#0070D8',
                }}>
                  {sp.slice(1, -1)}
                </code>
              )
            }
            return sp
          })}
        </p>
      )
    })
  }

  const activeFileName = activeTab?.replace(/\\/g, '/').split('/').pop()
  const selLines = selectedText ? selectedText.split('\n').length : 0

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#FFFFFF', overflow: 'hidden' }}>

      {/* ── Model selector header ──────────────────── */}
      <ModelSelector />

      {/* ── Messages ──────────────────────────────── */}
      <div
        style={{ flex: 1, overflowY: 'auto', padding: '12px 10px', display: 'flex', flexDirection: 'column', gap: 16 }}
        onScroll={e => setShowScrollBtn((e.target as HTMLElement).scrollTop < (e.target as HTMLElement).scrollHeight - 400)}
      >
        {messages.length === 0 && !streamedResponse ? (
          <div style={{
            flex: 1, display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            gap: 12, padding: '24px 16px', textAlign: 'center',
          }}>
            <div style={{
              width: 48, height: 48, borderRadius: 14,
              background: 'linear-gradient(135deg, #F0FEFF 0%, #E0F8FF 100%)',
              border: '1.5px solid #C8F6FF',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Sparkles size={20} style={{ color: '#00D8E6' }} />
            </div>
            <div>
              <p style={{ fontSize: 13, fontWeight: 700, color: '#0A0A0A', marginBottom: 5 }}>
                Ask Hikari anything
              </p>
              <p style={{ fontSize: 11, color: '#999', lineHeight: 1.65, maxWidth: 220 }}>
                Your AI coding assistant with full workspace access — create, edit, and search files directly.
              </p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%', maxWidth: 240, marginTop: 4 }}>
              {[
                'Create a README.md for this project',
                'Make a src/components folder',
                'Search for all TypeScript files',
              ].map(s => (
                <button
                  key={s}
                  onClick={() => setChatInput(s)}
                  style={{
                    padding: '7px 12px', background: '#FAFAFA',
                    border: '1.5px solid #EEEEEE', borderRadius: 8,
                    fontSize: 11, color: '#555', cursor: 'pointer',
                    textAlign: 'left', transition: 'all 0.12s',
                  }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = '#00F0FF'; (e.currentTarget as HTMLElement).style.background = '#F0FEFF' }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = '#EEEEEE'; (e.currentTarget as HTMLElement).style.background = '#FAFAFA' }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => {
              const isUser = msg.role === 'user'
              const isTool = msg.role === 'tool'
              return (
                <div
                  key={msg.id}
                  style={{
                    display: 'flex',
                    flexDirection: isUser ? 'row-reverse' : 'row',
                    gap: 8, alignItems: 'flex-start',
                    opacity: isTool ? 0.85 : 1,
                  }}
                >
                  {/* Avatar */}
                  <div style={{
                    width: 26, height: 26, borderRadius: 8, flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: isUser
                      ? 'linear-gradient(135deg, #0A0A0A, #2A2A2A)'
                      : isTool
                        ? '#F0F8FF'
                        : 'linear-gradient(135deg, #00F0FF20, #00D8E620)',
                    border: isUser ? 'none' : isTool ? '1px solid #C8E6FF' : '1.5px solid #C8F6FF',
                  }}>
                    {isUser
                      ? <User size={13} style={{ color: '#FFFFFF' }} />
                      : isTool
                        ? <FileCode size={13} style={{ color: '#008B99' }} />
                        : <Bot size={13} style={{ color: '#00D8E6' }} />}
                  </div>

                  {/* Bubble */}
                  <div style={{
                    maxWidth: '85%',
                    background: isUser
                      ? 'linear-gradient(135deg, #F8F8F8 0%, #F4F4F4 100%)'
                      : isTool
                        ? '#F8FCFF'
                        : msg.isError ? '#FFF5F5' : '#FFFFFF',
                    border: isUser
                      ? '1.5px solid #EEEEEE'
                      : isTool
                        ? '1px solid #C8E6FF'
                        : msg.isError ? '1.5px solid #FFCCCC' : '1.5px solid #EEEEEE',
                    borderRadius: isUser ? '12px 3px 12px 12px' : '3px 12px 12px 12px',
                    padding: '8px 11px',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                  }}>
                    {renderContent(msg.content)}
                  </div>
                </div>
              )
            })}

            {/* Streaming bubble */}
            {isStreaming && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <div style={{
                  width: 26, height: 26, borderRadius: 8, flexShrink: 0,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: 'linear-gradient(135deg, #00F0FF20, #00D8E620)',
                  border: '1.5px solid #C8F6FF',
                  animation: 'pulse-accent 2s infinite',
                }}>
                  <Bot size={13} style={{ color: '#00D8E6' }} />
                </div>
                <div style={{
                  maxWidth: '85%', background: '#FFFFFF',
                  border: '1.5px solid #C8F6FF',
                  borderRadius: '3px 12px 12px 12px',
                  padding: '8px 11px',
                  boxShadow: '0 0 0 3px rgba(0,240,255,0.08)',
                }}>
                  {streamedResponse
                    ? renderContent(streamedResponse)
                    : (
                      <div style={{ display: 'flex', gap: 4, padding: '2px 0', alignItems: 'center' }}>
                        {[0, 1, 2].map(i => (
                          <span
                            key={i}
                            style={{
                              width: 6, height: 6, borderRadius: '50%',
                              background: '#00F0FF',
                              animation: `blink 1.2s ease-in-out ${i * 0.2}s infinite`,
                            }}
                          />
                        ))}
                      </div>
                    )}
                  {streamedResponse && (
                    <span style={{
                      display: 'inline-block', width: 2, height: 14,
                      background: '#00F0FF', marginLeft: 2,
                      animation: 'blink 0.8s step-end infinite',
                      verticalAlign: 'text-bottom',
                    }} />
                  )}
                </div>
              </div>
            )}
          </>
        )}
        <div ref={messageEndRef} />
      </div>

      {/* ── Context & Input Footer ─────────────────── */}
      <div style={{ borderTop: '1px solid #EEEEEE', flexShrink: 0 }}>
        {/* Context badge */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '5px 10px',
          background: '#FAFAFA', borderBottom: '1px solid #F0F0F0',
          fontSize: 10.5, color: '#999',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <FileCode size={11} style={{ color: activeFileName ? '#00D8E6' : '#CCC', flexShrink: 0 }} />
            <span style={{ fontWeight: 500, color: activeFileName ? '#555' : '#CCC' }} title={activeTab || ''}>
              {activeFileName || 'No file context'}
            </span>
          </div>
          {selLines > 0 && (
            <span style={{
              display: 'flex', alignItems: 'center', gap: 3,
              background: '#F0FEFF', border: '1px solid #C8F6FF',
              color: '#00D8E6', borderRadius: 5,
              padding: '1px 6px', fontWeight: 700, fontSize: 10,
            }}>
              <CheckCircle2 size={9} />
              {selLines}L selected
            </span>
          )}
        </div>

        {/* Input */}
        <div style={{ padding: '8px' }}>
          <div style={{
            border: '1.5px solid #E8E8E8',
            borderRadius: 10,
            overflow: 'hidden',
            transition: 'border-color 0.15s, box-shadow 0.15s',
          }}
            onFocusCapture={e => {
              (e.currentTarget as HTMLElement).style.borderColor = '#00F0FF'
              ;(e.currentTarget as HTMLElement).style.boxShadow = '0 0 0 3px rgba(0,240,255,0.12)'
            }}
            onBlurCapture={e => {
              (e.currentTarget as HTMLElement).style.borderColor = '#E8E8E8'
              ;(e.currentTarget as HTMLElement).style.boxShadow = 'none'
            }}
          >
            <textarea
              ref={textareaRef}
              rows={2}
              placeholder={selectedModel ? `Ask Hikari… (Shift+Enter for newline)` : 'Select a model to start chatting'}
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={!selectedModel}
              style={{
                width: '100%', padding: '8px 10px',
                background: '#FFFFFF', border: 'none', outline: 'none',
                fontSize: 12, fontFamily: 'Inter, sans-serif', color: '#0A0A0A',
                resize: 'none', lineHeight: 1.55,
              }}
            />
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '4px 6px 4px 8px',
              background: '#FAFAFA', borderTop: '1px solid #F0F0F0',
            }}>
              <button
                onClick={handleClear}
                disabled={messages.length === 0 && !streamedResponse}
                title="Clear chat"
                style={{
                  display: 'flex', alignItems: 'center', gap: 4,
                  background: 'transparent', border: 'none', cursor: 'pointer',
                  color: '#CCC', fontSize: 10, fontWeight: 600, padding: '3px 6px',
                  borderRadius: 5, transition: 'all 0.1s',
                }}
                onMouseEnter={e => { if (messages.length > 0 || streamedResponse) { (e.currentTarget as HTMLElement).style.color = '#00D8E6'; (e.currentTarget as HTMLElement).style.background = '#E8FAFF' } }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = '#CCC'; (e.currentTarget as HTMLElement).style.background = 'transparent' }}
              >
                <Trash2 size={11} />
                Clear
              </button>

              <button
                onClick={() => isStreaming ? handleStop() : handleSend()}
                disabled={(!chatInput.trim() && !isStreaming) || !selectedModel}
                title={isStreaming ? 'Stop response' : 'Send message'}
                style={{
                  display: 'flex', alignItems: 'center', gap: 5,
                  padding: '5px 12px',
                  background: (chatInput.trim() || isStreaming) && selectedModel
                    ? 'linear-gradient(135deg, #00F0FF, #00D8E6)'
                    : '#F0F0F0',
                  border: 'none', borderRadius: 7,
                  color: (chatInput.trim() || isStreaming) && selectedModel ? '#000' : '#CCC',
                  fontSize: 11, fontWeight: 700, cursor: (chatInput.trim() || isStreaming) ? 'pointer' : 'not-allowed',
                  transition: 'all 0.15s',
                  boxShadow: (chatInput.trim() || isStreaming) ? '0 2px 8px rgba(0,240,255,0.3)' : 'none',
                }}
                onMouseEnter={e => {
                  if ((chatInput.trim() || isStreaming) && selectedModel) {
                    ;(e.currentTarget as HTMLElement).style.boxShadow = '0 4px 14px rgba(0,240,255,0.45)'
                    ;(e.currentTarget as HTMLElement).style.transform = 'translateY(-1px)'
                  }
                }}
                onMouseLeave={e => {
                  ;(e.currentTarget as HTMLElement).style.boxShadow = (chatInput.trim() || isStreaming) ? '0 2px 8px rgba(0,240,255,0.3)' : 'none'
                  ;(e.currentTarget as HTMLElement).style.transform = 'translateY(0)'
                }}
              >
                {isStreaming ? <Square size={11} fill="currentColor" /> : <Send size={12} />}
                {isStreaming ? 'Stop' : 'Send'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
