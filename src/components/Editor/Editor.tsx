import React, { useEffect, useRef } from 'react'
import MonacoEditor from '@monaco-editor/react'
import type { Monaco } from '@monaco-editor/react'
import { X, Save } from 'lucide-react'
import { useFileStore } from '../../store/fileStore'
import { useChatStore } from '../../store/chatStore'
import { workspaceService } from '../../services/workspaceService'
import { ollamaService } from '../../services/ollamaService'

export const Editor: React.FC = () => {
  const {
    openTabs, activeTab, tabContents, savedContents, pendingOpenFile,
    closeFile, updateFileContent, saveFile, setActiveTab, setCursorPosition, pendingInsert, clearPendingOpenFile
  } = useFileStore()

  const { addMessage } = useChatStore()
  const editorRef = useRef<any>(null)
  const lastInsertIdRef = useRef<number | null>(null)

  const getLanguage = (filePath: string) => {
    const ext = filePath.split('.').pop()?.toLowerCase()
    const map: Record<string, string> = {
      js: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript',
      html: 'html', css: 'css', scss: 'css', json: 'json', md: 'markdown',
      py: 'python', rs: 'rust', go: 'go', cpp: 'cpp', cc: 'cpp', c: 'c',
      h: 'cpp', hpp: 'cpp', sh: 'shell', yaml: 'yaml', yml: 'yaml',
      toml: 'toml', xml: 'xml', sql: 'sql', rb: 'ruby', php: 'php',
    }
    return map[ext || ''] || 'plaintext'
  }

  const handleSave = async (filePath: string) => {
    const content = tabContents[filePath] || ''
    const res = await workspaceService.writeFile(filePath, content)
    if (res.success) saveFile(filePath)
    else alert(`Failed to save: ${res.error}`)
  }

  useEffect(() => {
    if (pendingOpenFile) {
      workspaceService.openFileInEditor(pendingOpenFile)
      clearPendingOpenFile()
    }
  }, [pendingOpenFile, clearPendingOpenFile])

  useEffect(() => {
    if (!pendingInsert || !activeTab || !editorRef.current) return
    if (lastInsertIdRef.current === pendingInsert.id) return

    lastInsertIdRef.current = pendingInsert.id
    const editor = editorRef.current
    const selection = editor.getSelection()
    const range = selection || editor.getModel().getFullModelRange()

    editor.executeEdits('hikari-insert', [{ range, text: pendingInsert.text, forceMoveMarkers: true }])
    editor.focus()
    updateFileContent(activeTab, editor.getValue())
  }, [pendingInsert, activeTab, updateFileContent])

  const handleEditorDidMount = (editor: any, monaco: Monaco) => {
    editorRef.current = editor

    monaco.editor.defineTheme('hikari-light', {
      base: 'vs',
      inherit: true,
      rules: [
        { token: 'comment', foreground: 'AAAAAA', fontStyle: 'italic' },
        { token: 'keyword', foreground: '0070D8', fontStyle: 'bold' },
        { token: 'string', foreground: '007744' },
        { token: 'number', foreground: 'C040A0' },
        { token: 'type', foreground: '0090CC' },
      ],
      colors: {
        'editor.foreground': '#0A0A0A',
        'editor.background': '#FFFFFF',
        'editorCursor.foreground': '#00F0FF',
        'editorCursor.background': '#FFFFFF',
        'editor.selectionBackground': '#C8F6FF',
        'editor.inactiveSelectionBackground': '#E8F8FF',
        'editor.lineHighlightBackground': '#F8FEFF',
        'editor.lineHighlightBorder': '#F0FEFF',
        'editorLineNumber.foreground': '#CCCCCC',
        'editorLineNumber.activeForeground': '#00D8E6',
        'editorWidget.background': '#FFFFFF',
        'editorWidget.border': '#E8E8E8',
        'editorSuggestWidget.background': '#FFFFFF',
        'editorSuggestWidget.border': '#E8E8E8',
        'editorSuggestWidget.selectedBackground': '#F0FEFF',
        'editorSuggestWidget.highlightForeground': '#00D8E6',
        'editor.findMatchBackground': '#B4EFFF',
        'editor.findMatchHighlightBackground': '#DFFBFF',
        'editorBracketMatch.background': '#C8F6FF',
        'editorBracketMatch.border': '#00D8E6',
        'minimap.background': '#FAFAFA',
        'scrollbar.shadow': '#00000010',
        'scrollbarSlider.background': '#D8D8D840',
        'scrollbarSlider.hoverBackground': '#00F0FF40',
        'scrollbarSlider.activeBackground': '#00F0FF80',
      }
    })
    monaco.editor.setTheme('hikari-light')

    editor.onDidChangeCursorPosition((e: any) => {
      setCursorPosition(e.position.lineNumber, e.position.column)
    })
    editor.onDidChangeCursorSelection(() => {
      const sel = editor.getSelection()
      if (sel) useFileStore.getState().setSelectedText(editor.getModel().getValueInRange(sel))
    })

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      if (activeTab) handleSave(activeTab)
    })

    const actions = [
      { id: 'hikari-explain', label: '⚡ Explain Code  (Hikari)', order: 1.5, type: 'Explain' },
      { id: 'hikari-refactor', label: '🔧 Refactor Code  (Hikari)', order: 2.0, type: 'Refactor' },
      { id: 'hikari-fix', label: '🐛 Fix Bugs  (Hikari)', order: 2.5, type: 'Fix' },
      { id: 'hikari-tests', label: '🧪 Generate Tests  (Hikari)', order: 3.0, type: 'Generate Tests' },
    ]
    actions.forEach(({ id, label, order, type }) => {
      editor.addAction({
        id, label,
        contextMenuGroupId: 'navigation',
        contextMenuGroupOrder: order,
        run: (ed: any) => triggerInlineAction(ed, type)
      })
    })
  }

  const triggerInlineAction = async (editor: any, actionType: string) => {
    const sel = editor.getSelection()
    const selected = editor.getModel().getValueInRange(sel).trim()
    const code = selected || editor.getValue()
    const filePath = activeTab || 'file'
    const prompts: Record<string, string> = {
      Explain: `Explain this code clearly:\n\`\`\`\n${code}\n\`\`\``,
      Refactor: `Refactor this code for better readability and performance:\n\`\`\`\n${code}\n\`\`\``,
      Fix: `Fix any bugs or issues in this code:\n\`\`\`\n${code}\n\`\`\``,
      'Generate Tests': `Generate comprehensive unit tests for this code:\n\`\`\`\n${code}\n\`\`\``,
    }
    const prompt = prompts[actionType] || ''
    addMessage('user', `[${actionType} — ${filePath.replace(/\\/g, '/').split('/').pop()}]\n\n${prompt}`)
    await ollamaService.sendChatMessage([
      { role: 'system', content: 'You are Hikari, a premium AI coding assistant. Give clear, accurate, and concise responses.' },
      { role: 'user', content: prompt },
    ])
  }

  const handleTabClose = (e: React.MouseEvent, tab: string) => {
    e.stopPropagation()
    if (tabContents[tab] !== savedContents[tab]) {
      if (!confirm('Unsaved changes will be lost. Close anyway?')) return
    }
    closeFile(tab)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#FFFFFF', overflow: 'hidden' }}>

      {/* ── Tabs Bar ─────────────────────────────── */}
      {openTabs.length > 0 && (
        <div style={{
          display: 'flex', alignItems: 'stretch',
          background: '#FAFAFA', borderBottom: '1px solid #E8E8E8',
          overflowX: 'auto', overflowY: 'hidden',
          flexShrink: 0, height: 36, userSelect: 'none',
        }}>
          {openTabs.map((tab) => {
            const isActive = activeTab === tab
            const fileName = tab.replace(/\\/g, '/').split('/').pop() || ''
            const isUnsaved = tabContents[tab] !== savedContents[tab]
            const ext = (fileName.split('.').pop() || '').toUpperCase().slice(0, 4)

            return (
              <div
                key={tab}
                onClick={() => setActiveTab(tab)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 5,
                  padding: '0 8px 0 10px',
                  minWidth: 110, maxWidth: 160,
                  cursor: 'pointer', position: 'relative', flexShrink: 0,
                  borderRight: '1px solid #EEEEEE',
                  background: isActive ? '#FFFFFF' : 'transparent',
                  transition: 'background 0.1s',
                }}
                onMouseEnter={e => { if (!isActive) (e.currentTarget as HTMLElement).style.background = '#F5FEFF' }}
                onMouseLeave={e => { if (!isActive) (e.currentTarget as HTMLElement).style.background = 'transparent' }}
              >
                {isActive && (
                  <div style={{
                    position: 'absolute', bottom: 0, left: 0, right: 0, height: 2,
                    background: 'linear-gradient(90deg, #00F0FF, #00D8E6)',
                  }} />
                )}
                <span style={{
                  fontSize: 9, fontWeight: 700, fontFamily: 'Fira Code, monospace',
                  color: isActive ? '#00D8E6' : '#CCC',
                  letterSpacing: '0.01em', flexShrink: 0, minWidth: 24,
                }}>
                  {ext || 'TXT'}
                </span>
                <span style={{
                  fontSize: 11.5, fontWeight: isActive ? 600 : 400,
                  color: isActive ? '#0A0A0A' : '#777',
                  whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1,
                }}>
                  {fileName}
                </span>
                {isUnsaved && (
                  <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#00F0FF', flexShrink: 0 }} title="Unsaved" />
                )}
                <button
                  onClick={e => handleTabClose(e, tab)}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    width: 16, height: 16, borderRadius: 3,
                    border: 'none', background: 'transparent', cursor: 'pointer',
                    color: '#C0C0C0', flexShrink: 0,
                    opacity: isActive ? 1 : 0, transition: 'all 0.12s',
                    padding: 0,
                  }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = '#F0F0F0'; (e.currentTarget as HTMLElement).style.color = '#444' }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = '#C0C0C0' }}
                >
                  <X size={10} strokeWidth={2.5} />
                </button>
              </div>
            )
          })}

          {activeTab && tabContents[activeTab] !== savedContents[activeTab] && (
            <button
              onClick={() => handleSave(activeTab)}
              style={{
                display: 'flex', alignItems: 'center', gap: 4,
                marginLeft: 'auto', marginRight: 8,
                padding: '0 8px', background: 'transparent', border: 'none',
                color: '#00D8E6', fontSize: 11, fontWeight: 600,
                cursor: 'pointer', flexShrink: 0, whiteSpace: 'nowrap',
              }}
              onMouseEnter={e => (e.currentTarget as HTMLElement).style.color = '#009BB0'}
              onMouseLeave={e => (e.currentTarget as HTMLElement).style.color = '#00D8E6'}
            >
              <Save size={11} />
              Save
            </button>
          )}
        </div>
      )}

      {/* ── Editor / Empty State ─────────────────── */}
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        {activeTab ? (
          <MonacoEditor
            height="100%"
            language={getLanguage(activeTab)}
            value={tabContents[activeTab]}
            onChange={(val) => updateFileContent(activeTab, val || '')}
            onMount={handleEditorDidMount}
            options={{
              fontSize: 13, fontFamily: "'Fira Code', Consolas, monospace",
              fontLigatures: true, lineHeight: 22, letterSpacing: 0.2,
              minimap: { enabled: true, scale: 1 },
              scrollbar: { vertical: 'visible', horizontal: 'visible', verticalScrollbarSize: 5, horizontalScrollbarSize: 5, arrowSize: 0 },
              automaticLayout: true, cursorBlinking: 'smooth', cursorSmoothCaretAnimation: 'on',
              padding: { top: 14, bottom: 14 }, renderLineHighlight: 'line',
              smoothScrolling: true, scrollBeyondLastLine: false,
              overviewRulerBorder: false, hideCursorInOverviewRuler: true,
              glyphMargin: false, lineDecorationsWidth: 6, folding: true,
              renderWhitespace: 'selection', bracketPairColorization: { enabled: true },
            }}
          />
        ) : (
          <div style={{
            height: '100%', display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            background: '#FFFFFF', gap: 16,
          }}>
            <div style={{
              width: 64, height: 64,
              background: 'linear-gradient(145deg, #F8F8F8, #F0FEFF)',
              border: '1.5px solid #EEEEEE', borderRadius: 18,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 28, fontWeight: 900, color: '#E0E0E0', letterSpacing: '-1px',
            }}>H</div>
            <div style={{ textAlign: 'center' }}>
              <p style={{ fontSize: 13, fontWeight: 700, color: '#D0D0D0', marginBottom: 5 }}>
                No file open
              </p>
              <p style={{ fontSize: 11.5, color: '#D8D8D8', lineHeight: 1.7, maxWidth: 280 }}>
                Open a file from the explorer or use the menu to begin coding.
              </p>
            </div>
            <div style={{
              display: 'flex', gap: 20, marginTop: 8,
              fontSize: 10.5, color: '#DEDEDE', fontFamily: 'Fira Code, monospace',
            }}>
              <span>Ctrl+S  save</span>
              <span>Ctrl+B  explorer</span>
              <span>Ctrl+J  chat</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
