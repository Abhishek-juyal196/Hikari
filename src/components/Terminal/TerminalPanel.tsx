import React, { useState, useRef, useEffect } from 'react'
import { Terminal, X, Play, Trash2 } from 'lucide-react'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { useFileStore } from '../../store/fileStore'
import { useSettingsStore } from '../../store/settingsStore'

interface TerminalLine {
  type: 'input' | 'stdout' | 'stderr' | 'exit' | 'system'
  text: string
}

export const TerminalPanel: React.FC = () => {
  const { isTerminalOpen, setTerminalOpen } = useWorkspaceStore()
  const workspacePath = useFileStore(s => s.workspacePath)
  const autoApprove = useSettingsStore(s => s.autoApproveAiActions)
  const [command, setCommand] = useState('')
  const [lines, setLines] = useState<TerminalLine[]>([])
  const [isRunning, setIsRunning] = useState(false)
  const outputRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    outputRef.current?.scrollTo(0, outputRef.current.scrollHeight)
  }, [lines])

  if (!isTerminalOpen) return null

  const runCommand = async (cmd: string) => {
    if (!cmd.trim() || !workspacePath) return

    if (!autoApprove) {
      const approved = window.confirm(`Run command: ${cmd}`)
      if (!approved) return
    }

    setIsRunning(true)
    setLines(prev => [...prev, { type: 'input', text: `$ ${cmd}` }])

    const cleanup = window.electronAPI.onTerminalOutput((_, data) => {
      if (data.type === 'stdout' && data.text) {
        setLines(prev => [...prev, { type: 'stdout', text: data.text! }])
      } else if (data.type === 'stderr' && data.text) {
        setLines(prev => [...prev, { type: 'stderr', text: data.text! }])
      } else if (data.type === 'exit') {
        setLines(prev => [...prev, { type: 'exit', text: `Exit code: ${data.code}` }])
        setIsRunning(false)
        cleanup()
      }
    })

    await window.electronAPI.terminalExecute({ command: cmd, cwd: workspacePath })
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const cmd = command
    setCommand('')
    runCommand(cmd)
  }

  return (
    <div
      className="flex flex-col shrink-0"
      style={{
        height: 200,
        background: '#1E1E1E',
        borderTop: '1px solid #333',
      }}
    >
      <div
        className="flex items-center justify-between px-3 py-1.5 shrink-0"
        style={{ background: '#252526', borderBottom: '1px solid #333' }}
      >
        <div className="flex items-center gap-2">
          <Terminal size={12} style={{ color: '#00D8E6' }} />
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#888]">Terminal</span>
          {workspacePath && (
            <span className="text-[10px] text-[#666] truncate max-w-[200px]">
              {workspacePath.replace(/\\/g, '/').split('/').pop()}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setLines([])}
            title="Clear"
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#666', padding: 4 }}
          >
            <Trash2 size={11} />
          </button>
          <button
            onClick={() => setTerminalOpen(false)}
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#666', padding: 4 }}
          >
            <X size={12} />
          </button>
        </div>
      </div>

      <div ref={outputRef} className="flex-1 overflow-y-auto px-3 py-2 font-mono text-[11px] leading-relaxed">
        {lines.length === 0 && (
          <p style={{ color: '#555' }}>Type a command and press Enter…</p>
        )}
        {lines.map((line, i) => (
          <div
            key={i}
            style={{
              color: line.type === 'input' ? '#00F0FF'
                : line.type === 'stderr' ? '#FF6B6B'
                : line.type === 'exit' ? '#888'
                : '#D4D4D4',
              whiteSpace: 'pre-wrap',
            }}
          >
            {line.text}
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2 px-3 py-1.5 shrink-0" style={{ borderTop: '1px solid #333' }}>
        <span style={{ color: '#00D8E6', fontSize: 11, fontFamily: 'monospace' }}>$</span>
        <input
          value={command}
          onChange={e => setCommand(e.target.value)}
          disabled={isRunning || !workspacePath}
          placeholder={workspacePath ? 'Enter command…' : 'Open a workspace first'}
          className="flex-1 bg-transparent border-none outline-none font-mono text-[11px]"
          style={{ color: '#D4D4D4' }}
        />
        <button
          type="submit"
          disabled={isRunning || !command.trim() || !workspacePath}
          style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#00D8E6', padding: 4 }}
        >
          <Play size={12} />
        </button>
      </form>
    </div>
  )
}
