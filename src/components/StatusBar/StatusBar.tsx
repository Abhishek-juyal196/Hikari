import React from 'react'
import { FileText, Cpu, Circle } from 'lucide-react'
import { useFileStore } from '../../store/fileStore'
import { useModelStore } from '../../store/modelStore'

export const StatusBar: React.FC = () => {
  const { activeTab, cursorPosition } = useFileStore()
  const { selectedModel } = useModelStore()

  const fileName = activeTab?.replace(/\\/g, '/').split('/').pop()
  const ext = fileName?.split('.').pop()?.toLowerCase()

  // Language label
  const langMap: Record<string, string> = {
    ts: 'TypeScript', tsx: 'TypeScript React', js: 'JavaScript', jsx: 'JavaScript React',
    py: 'Python', rs: 'Rust', go: 'Go', html: 'HTML', css: 'CSS',
    json: 'JSON', md: 'Markdown', cpp: 'C++', c: 'C',
  }
  const language = ext ? (langMap[ext] || ext.toUpperCase()) : null

  return (
    <div style={{
      height: 24,
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '0 12px',
      background: '#FAFAFA',
      borderTop: '1px solid #EEEEEE',
      flexShrink: 0,
      fontSize: 10.5,
      userSelect: 'none',
      gap: 16,
    }}>
      {/* Left: File path */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, overflow: 'hidden', flex: 1 }}>
        <FileText size={11} style={{ color: activeTab ? '#00D8E6' : '#CCCCCC', flexShrink: 0 }} />
        <span style={{ color: '#888', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={activeTab || ''}>
          {activeTab || 'No file open'}
        </span>
      </div>

      {/* Right: Stats */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0 }}>
        {activeTab && (
          <>
            {language && (
              <span style={{ color: '#999', fontWeight: 500 }}>
                {language}
              </span>
            )}
            <span style={{ color: '#999', fontFamily: 'Fira Code, monospace' }}>
              Ln {cursorPosition.line}, Col {cursorPosition.col}
            </span>
          </>
        )}

        {/* Model pill */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 4,
          padding: '2px 7px', borderRadius: 100,
          background: selectedModel ? '#F0FEFF' : '#F5F5F5',
          border: selectedModel ? '1px solid #C8F6FF' : '1px solid #EEEEEE',
        }}>
          <Circle
            size={5}
            style={{
              fill: selectedModel ? '#00F0FF' : '#CCC',
              color: selectedModel ? '#00F0FF' : '#CCC',
            }}
          />
          <Cpu size={10} style={{ color: selectedModel ? '#00D8E6' : '#CCC' }} />
          <span style={{ fontWeight: 600, color: selectedModel ? '#0A0A0A' : '#BBB', maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {selectedModel || 'No model'}
          </span>
        </div>
      </div>
    </div>
  )
}
