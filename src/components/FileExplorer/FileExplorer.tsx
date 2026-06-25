import React, { useState, useEffect } from 'react'
import {
  ChevronRight, ChevronDown, Plus, FolderPlus, Edit3, Trash2, FolderOpen,
  File, Folder, FileCode, FileJson, FileText, Coffee, Braces, Hash, RefreshCw, Clock, X
} from 'lucide-react'
import { useFileStore } from '../../store/fileStore'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { useSettingsStore } from '../../store/settingsStore'
import { workspaceService } from '../../services/workspaceService'
import { fileService } from '../../services/fileService'
import { ContextMenu } from './ContextMenu'
import type { FileItem } from '../../types'

const getFileIcon = (name: string) => {
  const ext = name.split('.').pop()?.toLowerCase()
  const cls = "w-3.5 h-3.5 shrink-0"
  switch (ext) {
    case 'ts': case 'tsx': return <FileCode className={cls} style={{ color: '#3178C6' }} />
    case 'js': case 'jsx': return <FileCode className={cls} style={{ color: '#F0DB4F' }} />
    case 'json': return <FileJson className={cls} style={{ color: '#00F0FF' }} />
    case 'md': return <FileText className={cls} style={{ color: '#888' }} />
    case 'py': return <Coffee className={cls} style={{ color: '#3572A5' }} />
    case 'css': case 'scss': return <Hash className={cls} style={{ color: '#563D7C' }} />
    case 'html': return <Braces className={cls} style={{ color: '#E34C26' }} />
    default: return <File className={cls} style={{ color: '#999' }} />
  }
}

export const FileExplorer: React.FC = () => {
  const { workspacePath, workspaceName, fileItems, activeTab } = useFileStore()
  const {
    expandedPaths, loadedChildren, clipboard,
    toggleExpanded, setLoadedChildren, setClipboard,
    requestConfirmation
  } = useWorkspaceStore()
  const { recentWorkspaces } = useSettingsStore()

  const [editingPath, setEditingPath] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const [editingType, setEditingType] = useState<'createFile' | 'createFolder' | 'rename' | null>(null)
  const [editingParentPath, setEditingParentPath] = useState<string | null>(null)
  const [hoveredPath, setHoveredPath] = useState<string | null>(null)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; item: FileItem | null } | null>(null)
  const [showRecent, setShowRecent] = useState(false)
  const [isProjectInputOpen, setIsProjectInputOpen] = useState(false)
  const [newProjectName, setNewProjectName] = useState('')

  const handleOpenFolder = async () => {
    await workspaceService.openFolderDialog()
  }

  const handleCreateProject = async (e?: React.FormEvent) => {
    e?.preventDefault()
    const name = newProjectName.trim()
    if (!name) {
      setIsProjectInputOpen(true)
      return
    }

    const ok = await workspaceService.createProject(name)
    if (ok) {
      setNewProjectName('')
      setIsProjectInputOpen(false)
    }
  }

  const handleCloseWorkspace = async () => {
    await workspaceService.closeWorkspace()
  }

  const toggleFolder = async (path: string) => {
    if (expandedPaths.has(path)) {
      toggleExpanded(path)
    } else {
      toggleExpanded(path)
      const items = await workspaceService.listDirectory(path)
      setLoadedChildren(path, items)
    }
  }

  const handleFileClick = async (filePath: string) => {
    await workspaceService.openFileInEditor(filePath)
  }

  const refreshDir = async (dirPath: string) => {
    await workspaceService.refreshDirectory(dirPath)
  }

  const startCreate = (parentPath: string, type: 'createFile' | 'createFolder') => {
    setEditingParentPath(parentPath)
    setEditingType(type)
    setEditingPath(parentPath + '/__new__')
    setEditingName('')
    useWorkspaceStore.getState().setExpanded(parentPath, true)
  }

  const startRename = (item: FileItem) => {
    setEditingParentPath(null)
    setEditingType('rename')
    setEditingPath(item.path)
    setEditingName(item.name)
  }

  const handleDelete = async (item: FileItem) => {
    const parent = item.path.replace(/[\\/][^\\/]+$/, '')
    await requestConfirmation(
      'Delete',
      `Delete "${item.name}"? This cannot be undone.`,
      async () => {
        await workspaceService.deletePath(item.path)
        await refreshDir(parent || workspacePath || '')
      }
    )
  }

  const handleCopy = (item: FileItem) => {
    setClipboard({ path: item.path, operation: 'copy' })
  }

  const handlePaste = async (parentPath: string) => {
    if (!clipboard) return
    const baseName = clipboard.path.replace(/\\/g, '/').split('/').pop() || ''
    let destPath = `${parentPath}/${baseName}`

    const existsRes = await fileService.exists(destPath)
    if (existsRes.exists) {
      const ext = baseName.includes('.') ? baseName.slice(baseName.lastIndexOf('.')) : ''
      const nameWithoutExt = ext ? baseName.slice(0, -ext.length) : baseName
      destPath = `${parentPath}/${nameWithoutExt} copy${ext}`
    }

    if (clipboard.operation === 'copy') {
      await workspaceService.copy(clipboard.path, destPath)
    } else {
      await workspaceService.move(clipboard.path, destPath)
      setClipboard(null)
    }
    await refreshDir(parentPath)
  }

  const handleDuplicate = async (item: FileItem) => {
    await workspaceService.duplicatePath(item.path)
    const parent = item.path.replace(/[\\/][^\\/]+$/, '')
    await refreshDir(parent || workspacePath || '')
  }

  const handleReveal = async (item: FileItem) => {
    await workspaceService.revealInExplorer(item.path)
  }

  const handleContextMenu = (e: React.MouseEvent, item: FileItem | null) => {
    e.preventDefault()
    e.stopPropagation()
    setContextMenu({ x: e.clientX, y: e.clientY, item })
  }

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingName.trim()) { cancelEdit(); return }

    if (editingType === 'createFile' && editingParentPath) {
      const fp = `${editingParentPath}/${editingName}`
      const res = await workspaceService.createFile(fp)
      if (!res.success) {
        alert(`Failed to create file: ${res.error}`)
        return
      }
      await refreshDir(editingParentPath)
      await handleFileClick(fp)
    } else if (editingType === 'createFolder' && editingParentPath) {
      const res = await workspaceService.createFolder(`${editingParentPath}/${editingName}`)
      if (!res.success) {
        alert(`Failed to create folder: ${res.error}`)
        return
      }
      await refreshDir(editingParentPath)
    } else if (editingType === 'rename' && editingPath) {
      const res = await workspaceService.rename(editingPath, editingName)
      if (!res.success) {
        alert(`Failed to rename: ${res.error}`)
        return
      }
      const parent = editingPath.replace(/\\/g, '/').replace(/\/[^/]+$/, '')
      await refreshDir(parent || workspacePath || '')
    }
    cancelEdit()
  }

  const cancelEdit = () => {
    setEditingPath(null)
    setEditingName('')
    setEditingType(null)
    setEditingParentPath(null)
  }

  const renderItem = (item: FileItem, depth: number): React.ReactNode => {
    const isExpanded = expandedPaths.has(item.path)
    const children = loadedChildren[item.path] || item.children || []
    const isActive = activeTab === item.path
    const isHovered = hoveredPath === item.path
    const isRenaming = editingPath === item.path && editingType === 'rename'
    const showNewInput = editingPath && editingParentPath === item.path &&
      (editingType === 'createFile' || editingType === 'createFolder')

    return (
      <div key={item.path}>
        {isRenaming ? (
          <form onSubmit={handleEditSubmit} style={{ paddingLeft: depth * 12 + 8 }} className="flex items-center gap-1.5 py-1 px-2">
            {item.isDirectory
              ? <Folder className="w-3.5 h-3.5 shrink-0 text-[#F0C040]" />
              : getFileIcon(item.name)}
            <input
              autoFocus
              value={editingName}
              onChange={e => setEditingName(e.target.value)}
              onBlur={cancelEdit}
              onKeyDown={e => e.key === 'Escape' && cancelEdit()}
              className="flex-1 text-[11px] bg-white border border-[#00F0FF] rounded px-1.5 py-0.5 outline-none"
            />
          </form>
        ) : (
          <div
            onClick={() => item.isDirectory ? toggleFolder(item.path) : handleFileClick(item.path)}
            onContextMenu={e => handleContextMenu(e, item)}
            onMouseEnter={() => setHoveredPath(item.path)}
            onMouseLeave={() => setHoveredPath(null)}
            className="flex items-center justify-between cursor-pointer transition-all duration-100 group"
            style={{
              paddingLeft: depth * 12 + 8,
              paddingRight: 6,
              paddingTop: 3,
              paddingBottom: 3,
              background: isActive
                ? 'linear-gradient(90deg, rgba(0,240,255,0.12) 0%, rgba(0,240,255,0.04) 100%)'
                : isHovered ? '#F5FEFF' : 'transparent',
              borderRight: isActive ? '2px solid #00F0FF' : '2px solid transparent',
            }}
          >
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <span className="shrink-0 w-3.5 flex items-center justify-center">
                {item.isDirectory
                  ? isExpanded
                    ? <ChevronDown size={11} className="text-[#888]" />
                    : <ChevronRight size={11} className="text-[#888]" />
                  : null}
              </span>
              {item.isDirectory
                ? <Folder className="w-3.5 h-3.5 shrink-0" style={{ color: isExpanded ? '#F0C040' : '#D4A820' }} />
                : getFileIcon(item.name)}
              <span className="text-[11.5px] truncate" style={{ color: isActive ? '#0A0A0A' : '#3A3A3A', fontWeight: isActive ? 600 : 400 }}>
                {item.name}
              </span>
            </div>

            <div className="flex items-center gap-0.5 shrink-0 transition-opacity duration-100" style={{ opacity: isHovered ? 1 : 0 }}>
              {item.isDirectory && (
                <>
                  <IconButton icon={<Plus size={10} />} title="New File" onClick={e => { e.stopPropagation(); startCreate(item.path, 'createFile') }} />
                  <IconButton icon={<FolderPlus size={10} />} title="New Folder" onClick={e => { e.stopPropagation(); startCreate(item.path, 'createFolder') }} />
                </>
              )}
              <IconButton icon={<Edit3 size={10} />} title="Rename" onClick={e => { e.stopPropagation(); startRename(item) }} />
              <IconButton icon={<Trash2 size={10} />} title="Delete" onClick={e => { e.stopPropagation(); handleDelete(item) }} danger />
            </div>
          </div>
        )}

        {showNewInput && renderCreateInput(depth + 1)}

        {item.isDirectory && isExpanded && children.map(child => renderItem(child, depth + 1))}
      </div>
    )
  }

  const renderCreateInput = (depth: number) => (
    <form
      onSubmit={handleEditSubmit}
      style={{ paddingLeft: depth * 12 + 8 }}
      className="flex items-center gap-1.5 py-1 px-2 bg-[#F0FEFF]"
    >
      {editingType === 'createFolder'
        ? <Folder className="w-3.5 h-3.5 shrink-0 text-[#F0C040]" />
        : <File className="w-3.5 h-3.5 shrink-0 text-[#999]" />}
      <input
        autoFocus
        placeholder={editingType === 'createFolder' ? 'folder name...' : 'file name...'}
        value={editingName}
        onChange={e => setEditingName(e.target.value)}
        onBlur={cancelEdit}
        onKeyDown={e => e.key === 'Escape' && cancelEdit()}
        className="flex-1 text-[11px] bg-white border border-[#00F0FF] rounded px-1.5 py-0.5 outline-none"
      />
    </form>
  )

  return (
    <div className="flex flex-col h-full overflow-hidden" style={{ background: '#FAFAFA' }}>
      <div className="flex items-center justify-between shrink-0 select-none" style={{ padding: '8px 12px 7px', borderBottom: '1px solid #EEEEEE' }}>
        <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: '#999' }}>Explorer</span>
        {workspacePath && (
          <div className="flex items-center gap-0.5">
            <IconButton icon={<RefreshCw size={11} />} title="Refresh" onClick={() => workspaceService.refreshWorkspace()} />
            <IconButton icon={<Plus size={11} />} title="New File" onClick={() => startCreate(workspacePath, 'createFile')} />
            <IconButton icon={<FolderPlus size={11} />} title="New Folder" onClick={() => startCreate(workspacePath, 'createFolder')} />
            <IconButton icon={<X size={11} />} title="Close Workspace" onClick={handleCloseWorkspace} danger />
          </div>
        )}
      </div>

      {!workspacePath && (
        <div className="shrink-0" style={{ padding: '10px 12px', borderBottom: '1px solid #EEEEEE', background: '#FFFFFF' }}>
          <div className="flex flex-col gap-2">
            <button onClick={handleOpenFolder} className="btn-accent px-4 py-2 text-[11px] w-full justify-center">
              <FolderOpen size={12} />
              Open Folder
            </button>
            <button
              onClick={() => setIsProjectInputOpen(true)}
              className="btn-ghost px-4 py-2 text-[11px] font-semibold w-full justify-center"
            >
              <FolderPlus size={12} />
              Create New Project
            </button>
          </div>

          {isProjectInputOpen && (
            <form onSubmit={handleCreateProject} className="mt-2 flex flex-col gap-2">
              <input
                autoFocus
                value={newProjectName}
                onChange={e => setNewProjectName(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Escape') {
                    setIsProjectInputOpen(false)
                    setNewProjectName('')
                  }
                }}
                placeholder="Project name"
                className="input-field text-[11px]"
              />
              <div className="flex gap-2">
                <button type="submit" className="btn-accent px-3 py-1.5 text-[10px] flex-1 justify-center">
                  Create
                </button>
                <button
                  type="button"
                  className="btn-ghost px-3 py-1.5 text-[10px] flex-1 justify-center"
                  onClick={() => {
                    setIsProjectInputOpen(false)
                    setNewProjectName('')
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      <div
        className="flex-1 overflow-y-auto py-1"
        onContextMenu={e => workspacePath && handleContextMenu(e, null)}
      >
        {workspacePath ? (
          <>
            <div
              className="flex items-center gap-1.5 px-3 py-1.5 select-none"
              style={{ color: '#888', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}
            >
              <FolderOpen size={11} className="shrink-0" style={{ color: '#00D8E6' }} />
              <span className="truncate">{workspaceName}</span>
            </div>
            {editingParentPath === workspacePath &&
              (editingType === 'createFile' || editingType === 'createFolder') &&
              renderCreateInput(1)}
            {fileItems.map(item => renderItem(item, 0))}
          </>
        ) : (
          <div className="flex flex-col items-center justify-center min-h-full p-6 text-center" style={{ gap: 12 }}>
            <div className="flex items-center justify-center rounded-2xl" style={{ width: 52, height: 52, background: 'linear-gradient(135deg, #F0FEFF 0%, #E0FAFF 100%)', border: '1.5px solid #C8F6FF' }}>
              <FolderOpen size={24} style={{ color: '#00D8E6' }} />
            </div>
            <div>
              <p className="text-[12px] font-semibold text-[#0A0A0A] mb-1">No folder open</p>
              <p className="text-[11px] text-[#999] leading-relaxed">Open a project folder to start exploring your files.</p>
            </div>
            <div className="flex flex-col gap-2 w-full">
              {recentWorkspaces.length > 0 && (
                <div className="mt-2">
                  <button
                    onClick={() => setShowRecent(!showRecent)}
                    className="flex items-center gap-1 text-[10px] text-[#888] mx-auto"
                    style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}
                  >
                    <Clock size={10} />
                    Recent workspaces
                  </button>
                  {showRecent && recentWorkspaces.map(path => (
                    <button
                      key={path}
                      onClick={() => workspaceService.openWorkspace(path)}
                      className="block w-full text-left px-2 py-1 text-[10px] text-[#666] hover:bg-[#F0FEFF] truncate rounded"
                      style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}
                      title={path}
                    >
                      {path.replace(/\\/g, '/').split('/').pop()}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          item={contextMenu.item}
          workspacePath={workspacePath}
          onClose={() => setContextMenu(null)}
          onNewFile={startCreate}
          onNewFolder={startCreate}
          onRename={startRename}
          onDelete={handleDelete}
          onCopy={handleCopy}
          onPaste={handlePaste}
          onDuplicate={handleDuplicate}
          onReveal={handleReveal}
          onRefresh={() => workspaceService.refreshWorkspace()}
          hasClipboard={!!clipboard}
        />
      )}
    </div>
  )
}

const IconButton: React.FC<{
  icon: React.ReactNode
  title: string
  onClick: (e: React.MouseEvent) => void
  danger?: boolean
}> = ({ icon, title, onClick, danger }) => (
  <button
    onClick={onClick}
    title={title}
    className="flex items-center justify-center rounded transition-all duration-100"
    style={{ width: 20, height: 20, color: '#AAA', background: 'transparent', border: 'none', cursor: 'pointer' }}
    onMouseEnter={e => {
      const el = e.currentTarget as HTMLElement
      el.style.background = danger ? '#FFF0F0' : '#E8FAFF'
      el.style.color = danger ? '#FF3B30' : '#00D8E6'
    }}
    onMouseLeave={e => {
      const el = e.currentTarget as HTMLElement
      el.style.background = 'transparent'
      el.style.color = '#AAA'
    }}
  >
    {icon}
  </button>
)
