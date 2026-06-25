import React, { useEffect, useRef } from 'react'
import {
  Plus, FolderPlus, Edit3, Trash2, Copy, ClipboardPaste, Files,
  FolderOpen, RefreshCw, ExternalLink
} from 'lucide-react'
import type { FileItem } from '../../types'

interface ContextMenuProps {
  x: number
  y: number
  item: FileItem | null
  workspacePath: string | null
  onClose: () => void
  onNewFile: (parentPath: string) => void
  onNewFolder: (parentPath: string) => void
  onRename: (item: FileItem) => void
  onDelete: (item: FileItem) => void
  onCopy: (item: FileItem) => void
  onPaste: (parentPath: string) => void
  onDuplicate: (item: FileItem) => void
  onReveal: (item: FileItem) => void
  onRefresh: () => void
  hasClipboard: boolean
}

export const ContextMenu: React.FC<ContextMenuProps> = ({
  x, y, item, workspacePath, onClose,
  onNewFile, onNewFolder, onRename, onDelete, onCopy, onPaste,
  onDuplicate, onReveal, onRefresh, hasClipboard
}) => {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleKey)
    }
  }, [onClose])

  const parentPath = item
    ? (item.isDirectory ? item.path : item.path.replace(/[\\/][^\\/]+$/, ''))
    : workspacePath

  const menuStyle: React.CSSProperties = {
    position: 'fixed',
    left: x,
    top: y,
    zIndex: 10000,
    background: '#FFFFFF',
    border: '1px solid #DDE3EA',
    borderRadius: 8,
    boxShadow: '0 8px 30px rgba(0,0,0,0.12)',
    padding: '4px',
    minWidth: 180,
  }

  const Item: React.FC<{ icon: React.ReactNode; label: string; onClick: () => void; danger?: boolean; disabled?: boolean }> =
    ({ icon, label, onClick, danger, disabled }) => (
      <button
        onClick={() => { if (!disabled) { onClick(); onClose() } }}
        disabled={disabled}
        className="w-full flex items-center gap-2 px-2.5 py-1.5 text-[11px] font-medium rounded-md transition-colors"
        style={{
          color: danger ? '#D92D20' : disabled ? '#CCC' : '#333',
          background: 'transparent',
          border: 'none',
          cursor: disabled ? 'not-allowed' : 'pointer',
          textAlign: 'left',
        }}
        onMouseEnter={e => { if (!disabled) (e.currentTarget as HTMLElement).style.background = danger ? '#FFF1F0' : '#F0FEFF' }}
        onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent' }}
      >
        <span style={{ color: danger ? '#D92D20' : '#888' }}>{icon}</span>
        {label}
      </button>
    )

  return (
    <div ref={ref} style={menuStyle}>
      {parentPath && (
        <>
          <Item icon={<Plus size={12} />} label="New File" onClick={() => onNewFile(parentPath)} />
          <Item icon={<FolderPlus size={12} />} label="New Folder" onClick={() => onNewFolder(parentPath)} />
          <div style={{ borderTop: '1px solid #F0F0F0', margin: '4px 0' }} />
        </>
      )}
      {item && (
        <>
          <Item icon={<Edit3 size={12} />} label="Rename" onClick={() => onRename(item)} />
          <Item icon={<Copy size={12} />} label="Copy" onClick={() => onCopy(item)} />
          <Item icon={<Files size={12} />} label="Duplicate" onClick={() => onDuplicate(item)} />
          <Item icon={<Trash2 size={12} />} label="Delete" onClick={() => onDelete(item)} danger />
          <div style={{ borderTop: '1px solid #F0F0F0', margin: '4px 0' }} />
        </>
      )}
      {parentPath && (
        <Item icon={<ClipboardPaste size={12} />} label="Paste" onClick={() => onPaste(parentPath)} disabled={!hasClipboard} />
      )}
      {item && (
        <Item icon={<ExternalLink size={12} />} label="Reveal in Explorer" onClick={() => onReveal(item)} />
      )}
      <Item icon={<RefreshCw size={12} />} label="Refresh" onClick={onRefresh} />
    </div>
  )
}
