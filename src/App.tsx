import React, { useEffect, useState } from 'react'
import {
  AlertTriangle,
  ClipboardPaste,
  Copy,
  Search,
  Terminal,
  FolderPlus,
  FolderOpen,
  HelpCircle,
  LogOut,
  Minus,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Redo2,
  RefreshCw,
  Save,
  Scissors,
  Settings2,
  Square,
  Undo2,
  X
} from 'lucide-react'
import { FileExplorer } from './components/FileExplorer/FileExplorer'
import { Editor } from './components/Editor/Editor'
import { ChatPanel } from './components/ChatPanel/ChatPanel'
import { StatusBar } from './components/StatusBar/StatusBar'
import { AboutPanel } from './components/Settings/AboutPanel'
import { AddModelDialog } from './components/ModelSelector/AddModelDialog'
import { SearchPanel } from './components/SearchPanel/SearchPanel'
import { TerminalPanel } from './components/Terminal/TerminalPanel'
import { ConfirmDialog } from './components/common/ConfirmDialog'
import { useFileStore } from './store/fileStore'
import { useSettingsStore } from './store/settingsStore'
import { useModelStore } from './store/modelStore'
import { useWorkspaceStore } from './store/workspaceStore'
import { ollamaService } from './services/ollamaService'
import { workspaceService } from './services/workspaceService'
import { HIKARI_ICON } from './services/assetService'

export const App: React.FC = () => {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [isChatCollapsed, setIsChatCollapsed] = useState(false)
  const [isOllamaLoading, setIsOllamaLoading] = useState(true)
  const [isOllamaMissing, setIsOllamaMissing] = useState(false)
  const [activeMenu, setActiveMenu] = useState<string | null>(null)

  const { activeTab, tabContents, saveFile, requestInsertText } = useFileStore()
  const { setIsOpen: setSettingsOpen } = useSettingsStore()
  const { isAddModelDialogOpen, setAddModelDialogOpen, setModels } = useModelStore()
  const { setSearchOpen, setTerminalOpen, isTerminalOpen } = useWorkspaceStore()

  const checkOllamaConnection = async () => {
    setIsOllamaLoading(true)
    setIsOllamaMissing(false)
    try {
      const res = await ollamaService.checkOllamaStatus()
      if (res.success) {
        setIsOllamaMissing(false)
        const modelsRes = await ollamaService.listModels()
        if (modelsRes.success) setModels(modelsRes.models)
      } else {
        setIsOllamaMissing(true)
      }
    } catch {
      setIsOllamaMissing(true)
    } finally {
      setIsOllamaLoading(false)
    }
  }

  useEffect(() => { checkOllamaConnection() }, [])

  useEffect(() => {
    workspaceService.restoreLastWorkspace()
  }, [])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 'b') {
        e.preventDefault()
        setIsSidebarCollapsed(v => !v)
      }
      if (e.ctrlKey && e.key === 'j') {
        e.preventDefault()
        setIsChatCollapsed(v => !v)
      }
      if (e.ctrlKey && e.key === 'p') {
        e.preventDefault()
        setSearchOpen(true)
      }
      if (e.ctrlKey && e.key === '`') {
        e.preventDefault()
        setTerminalOpen(!isTerminalOpen)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isTerminalOpen, setSearchOpen, setTerminalOpen])

  useEffect(() => {
    const handleClick = () => setActiveMenu(null)
    window.addEventListener('click', handleClick)
    return () => window.removeEventListener('click', handleClick)
  }, [])

  const handleMenuClick = (e: React.MouseEvent, menu: string) => {
    e.stopPropagation()
    setActiveMenu(activeMenu === menu ? null : menu)
  }

  const handleOpenFolder = async () => {
    await workspaceService.openFolderDialog()
    setActiveMenu(null)
  }

  const handleCreateProject = async () => {
    const name = prompt('Project name:')
    if (name?.trim()) await workspaceService.createProject(name.trim())
    setActiveMenu(null)
  }

  const handleSaveCurrent = async () => {
    if (!activeTab) return
    const content = tabContents[activeTab] || ''
    const res = await workspaceService.writeFile(activeTab, content)
    if (res.success) saveFile(activeTab)
    setActiveMenu(null)
  }

  const menuItems: Array<{ id: string; label: string }> = [
    { id: 'file', label: 'File' },
    { id: 'edit', label: 'Edit' },
    { id: 'view', label: 'View' },
    { id: 'help', label: 'Help' },
  ]

  return (
    <div className="h-screen w-screen flex flex-col bg-white text-[#0A0A0A] overflow-hidden" style={{ fontFamily: 'Inter, system-ui, sans-serif' }}>
      <div
        className="relative flex items-center shrink-0 select-none"
        style={{
          height: '40px',
          background: '#FFFFFF',
          borderBottom: '1px solid #DDE3EA',
          padding: '0 12px',
          WebkitAppRegion: 'drag',
          zIndex: 50,
        } as any}
      >
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#9AA3AF]"
          style={{ WebkitAppRegion: 'drag' } as any}
        >
          Hikari
        </div>

        <div className="flex items-center gap-2 min-w-0 flex-1" style={{ WebkitAppRegion: 'no-drag' } as any}>
          <div className="flex items-center gap-2 pr-2">
            <img
              src={HIKARI_ICON}
              alt="Hikari logo"
              className="rounded-md border border-[#DDE3EA] bg-white object-contain shadow-sm"
              style={{ width: 24, height: 24, minWidth: 24, maxWidth: 24, maxHeight: 24, display: 'block' }}
            />
          </div>

          <nav className="flex items-center gap-0.5">
            {menuItems.map(menu => (
              <div key={menu.id} className="relative">
                <button
                  onClick={e => handleMenuClick(e, menu.id)}
                  className="px-2.5 py-1 text-[11px] font-semibold transition-all duration-100 rounded-md"
                  style={{
                    color: activeMenu === menu.id ? '#008B99' : '#4B5563',
                    background: activeMenu === menu.id ? '#EAFBFD' : 'transparent',
                    border: 'none',
                    boxShadow: activeMenu === menu.id ? '0 0 0 1px rgba(0,240,255,0.24)' : 'none',
                  }}
                  onMouseEnter={e => {
                    if (activeMenu) setActiveMenu(menu.id)
                    const el = e.currentTarget as HTMLElement
                    el.style.background = '#EAFBFD'
                    el.style.color = '#008B99'
                    el.style.boxShadow = '0 0 0 1px rgba(0,240,255,0.24), 0 3px 10px rgba(0,240,255,0.16)'
                    e.stopPropagation()
                  }}
                  onMouseLeave={e => {
                    const el = e.currentTarget as HTMLElement
                    el.style.background = activeMenu === menu.id ? '#EAFBFD' : 'transparent'
                    el.style.color = activeMenu === menu.id ? '#008B99' : '#4B5563'
                    el.style.boxShadow = activeMenu === menu.id ? '0 0 0 1px rgba(0,240,255,0.24)' : 'none'
                  }}
                >
                  {menu.label}
                </button>

                {activeMenu === menu.id && (
                  <div
                    className="absolute left-0 mt-1 animate-fadeIn"
                    style={{
                      background: '#fff',
                      border: '1px solid #DDE3EA',
                      borderRadius: 8,
                      boxShadow: '0 18px 46px rgba(15,23,42,0.16), 0 2px 8px rgba(15,23,42,0.08)',
                      padding: '6px',
                      minWidth: 202,
                      zIndex: 1000,
                    }}
                  >
                    {menu.id === 'file' && (
                      <>
                        <MenuDropdownItem icon={<FolderOpen size={13} />} label="Open Folder..." shortcut="Ctrl+K" onClick={handleOpenFolder} />
                        <MenuDropdownItem icon={<FolderPlus size={13} />} label="New Project..." onClick={handleCreateProject} />
                        <MenuDropdownItem icon={<Save size={13} />} label="Save File" shortcut="Ctrl+S" onClick={handleSaveCurrent} disabled={!activeTab} />
                        <div className="my-1" style={{ borderTop: '1px solid #EEF1F4' }} />
                        <MenuDropdownItem icon={<LogOut size={13} />} label="Exit" onClick={() => window.electronAPI.closeWindow()} danger />
                      </>
                    )}
                    {menu.id === 'edit' && (
                      <>
                        <MenuDropdownItem icon={<Undo2 size={13} />} label="Undo" shortcut="Ctrl+Z" onClick={() => document.execCommand('undo')} />
                        <MenuDropdownItem icon={<Redo2 size={13} />} label="Redo" shortcut="Ctrl+Y" onClick={() => document.execCommand('redo')} />
                        <div className="my-1" style={{ borderTop: '1px solid #EEF1F4' }} />
                        <MenuDropdownItem icon={<Scissors size={13} />} label="Cut" shortcut="Ctrl+X" onClick={() => document.execCommand('cut')} />
                        <MenuDropdownItem icon={<Copy size={13} />} label="Copy" shortcut="Ctrl+C" onClick={() => document.execCommand('copy')} />
                        <MenuDropdownItem
                          icon={<ClipboardPaste size={13} />}
                          label="Paste"
                          shortcut="Ctrl+V"
                          onClick={() => {
                            const text = window.electronAPI.readClipboardText()
                            if (text) requestInsertText(text)
                            setActiveMenu(null)
                          }}
                        />
                      </>
                    )}
                    {menu.id === 'view' && (
                      <>
                        <MenuDropdownItem
                          icon={isSidebarCollapsed ? <PanelLeftOpen size={13} /> : <PanelLeftClose size={13} />}
                          label={isSidebarCollapsed ? 'Show Explorer' : 'Hide Explorer'}
                          shortcut="Ctrl+B"
                          onClick={() => { setIsSidebarCollapsed(v => !v); setActiveMenu(null) }}
                        />
                        <MenuDropdownItem
                          icon={isChatCollapsed ? <PanelRightOpen size={13} /> : <PanelRightClose size={13} />}
                          label={isChatCollapsed ? 'Show Chat' : 'Hide Chat'}
                          shortcut="Ctrl+J"
                          onClick={() => { setIsChatCollapsed(v => !v); setActiveMenu(null) }}
                        />
                        <MenuDropdownItem
                          icon={<Search size={13} />}
                          label="Search"
                          shortcut="Ctrl+P"
                          onClick={() => { setSearchOpen(true); setActiveMenu(null) }}
                        />
                        <MenuDropdownItem
                          icon={<Terminal size={13} />}
                          label="Toggle Terminal"
                          shortcut="Ctrl+`"
                          onClick={() => { setTerminalOpen(!isTerminalOpen); setActiveMenu(null) }}
                        />
                      </>
                    )}
                    {menu.id === 'help' && (
                      <>
                        <MenuDropdownItem
                          icon={<Settings2 size={13} />}
                          label="Settings & About"
                          onClick={() => { setSettingsOpen(true); setActiveMenu(null) }}
                        />
                        <MenuDropdownItem
                          icon={<HelpCircle size={13} />}
                          label="Ollama Website"
                          onClick={() => { window.open('https://ollama.com', '_blank'); setActiveMenu(null) }}
                        />
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
          </nav>

          <div className="ml-3 min-w-0 flex-1" />
        </div>

        <div className="flex items-center gap-1" style={{ WebkitAppRegion: 'no-drag' } as any}>
          <ToolbarButton
            icon={isSidebarCollapsed ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
            tooltip={isSidebarCollapsed ? 'Show Explorer' : 'Hide Explorer'}
            onClick={() => setIsSidebarCollapsed(v => !v)}
            active={!isSidebarCollapsed}
          />
          <ToolbarButton
            icon={isChatCollapsed ? <PanelRightOpen size={14} /> : <PanelRightClose size={14} />}
            tooltip={isChatCollapsed ? 'Show Chat' : 'Hide Chat'}
            onClick={() => setIsChatCollapsed(v => !v)}
            active={!isChatCollapsed}
          />
          <div style={{ width: 1, height: 18, background: '#DDE3EA', margin: '0 4px' }} />
          <ToolbarButton
            icon={<Settings2 size={14} />}
            tooltip="Settings"
            onClick={() => setSettingsOpen(true)}
          />
          <div style={{ width: 1, height: 18, background: '#DDE3EA', margin: '0 4px' }} />
          <WindowButton
            icon={<Minus size={14} />}
            tooltip="Minimize"
            onClick={() => window.electronAPI.minimizeWindow()}
          />
          <WindowButton
            icon={<Square size={12} />}
            tooltip="Maximize"
            onClick={() => window.electronAPI.toggleMaximizeWindow()}
          />
          <WindowButton
            icon={<X size={14} />}
            tooltip="Close"
            onClick={() => window.electronAPI.closeWindow()}
            danger
          />
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {!isSidebarCollapsed && (
          <div
            className="shrink-0 flex flex-col overflow-hidden"
            style={{
              width: 240,
              borderRight: '1px solid #E8E8E8',
              background: '#FAFAFA',
            }}
          >
            <FileExplorer />
          </div>
        )}

        {!isSidebarCollapsed && (
          <div
            className="shrink-0 cursor-col-resize hover:bg-[#00F0FF] transition-colors duration-200"
            style={{ width: 1, background: '#E8E8E8' }}
          />
        )}

        <div className="flex-1 flex flex-col overflow-hidden min-w-0 relative">
          <SearchPanel />
          <Editor />
          <TerminalPanel />
        </div>

        {!isChatCollapsed && (
          <div
            className="shrink-0 cursor-col-resize hover:bg-[#00F0FF] transition-colors duration-200"
            style={{ width: 1, background: '#E8E8E8' }}
          />
        )}

        {!isChatCollapsed && (
          <div
            className="shrink-0 flex flex-col overflow-hidden"
            style={{
              width: 320,
              borderLeft: '1px solid #E8E8E8',
              background: '#FFFFFF',
            }}
          >
            <ChatPanel />
          </div>
        )}
      </div>

      <StatusBar />
      <AboutPanel />
      <ConfirmDialog />
      <AddModelDialog isOpen={isAddModelDialogOpen} onClose={() => setAddModelDialogOpen(false)} />

      {isOllamaMissing && (
        <div
          className="fixed inset-0 flex items-center justify-center z-50 animate-fadeIn"
          style={{ background: 'rgba(0,0,0,0.55)' }}
        >
          <div
            className="animate-fadeIn"
            style={{
              background: '#fff',
              border: '1px solid #DDE3EA',
              borderRadius: 10,
              boxShadow: '0 28px 80px rgba(8,15,24,0.24)',
              width: 420,
              overflow: 'hidden',
            }}
          >
            <div
              className="flex items-center gap-2.5 px-5 py-3.5"
              style={{ background: 'linear-gradient(90deg, #D92D20 0%, #F04438 100%)' }}
            >
              <AlertTriangle size={16} className="text-white shrink-0" />
              <span className="text-sm font-bold text-white">Ollama Not Detected</span>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-[12px] text-[#5A5A5A] leading-relaxed">
                Hikari requires Ollama to be running locally. No connection could be established to the Ollama API server.
              </p>

              <div
                className="rounded-lg p-4 space-y-2"
                style={{ background: '#FAFAFA', border: '1px solid #F0F0F0' }}
              >
                <p className="text-[11px] font-bold text-[#0A0A0A] uppercase tracking-wide">Resolution Steps</p>
                <ol className="space-y-1.5">
                  {[
                    'Install Ollama from ollama.com',
                    'Start the Ollama background process',
                    'Verify localhost:11434 is reachable',
                    'Pull at least one model (e.g. llama3:8b)',
                  ].map((step, i) => (
                    <li key={i} className="flex items-start gap-2 text-[11px] text-[#5A5A5A]">
                      <span
                        className="shrink-0 font-bold text-[10px] flex items-center justify-center rounded-full text-white mt-0.5"
                        style={{ width: 14, height: 14, background: '#00D8E6', color: '#000' }}
                      >
                        {i + 1}
                      </span>
                      {step}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="flex items-center justify-between pt-1">
                <a
                  href="https://ollama.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-semibold text-[#008B99] hover:underline"
                >
                  Download Ollama
                </a>
                <div className="flex gap-2">
                  <button
                    onClick={() => { setSettingsOpen(true) }}
                    className="btn-ghost px-3 py-1.5 text-[11px] font-semibold"
                  >
                    Configure URL
                  </button>
                  <button
                    onClick={checkOllamaConnection}
                    disabled={isOllamaLoading}
                    className="btn-accent px-3 py-1.5 text-[11px]"
                  >
                    {isOllamaLoading ? (
                      <RefreshCw size={12} className="animate-spin" />
                    ) : 'Retry Connection'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const ToolbarButton: React.FC<{
  icon: React.ReactNode
  tooltip: string
  onClick: () => void
  active?: boolean
}> = ({ icon, tooltip, onClick, active }) => (
  <button
    onClick={onClick}
    data-tooltip={tooltip}
    className="flex items-center justify-center rounded transition-all duration-150"
    style={{
      width: 28,
      height: 28,
      color: active ? '#00AFC0' : '#667085',
      background: 'transparent',
      border: 'none',
      cursor: 'pointer',
    }}
    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = '#EAFBFD'; (e.currentTarget as HTMLElement).style.color = '#0A0A0A' }}
    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = active ? '#00AFC0' : '#667085' }}
  >
    {icon}
  </button>
)

const WindowButton: React.FC<{
  icon: React.ReactNode
  tooltip: string
  onClick: () => void
  danger?: boolean
}> = ({ icon, tooltip, onClick, danger }) => (
  <button
    onClick={onClick}
    data-tooltip={tooltip}
    className="flex items-center justify-center rounded transition-colors duration-150"
    style={{
      width: 32,
      height: 28,
      color: danger ? '#D92D20' : '#667085',
      background: 'transparent',
      border: 'none',
      cursor: 'pointer',
    }}
    onMouseEnter={e => {
      ;(e.currentTarget as HTMLElement).style.background = danger ? '#FFF1F0' : '#EAFBFD'
      ;(e.currentTarget as HTMLElement).style.color = danger ? '#B42318' : '#0A0A0A'
    }}
    onMouseLeave={e => {
      ;(e.currentTarget as HTMLElement).style.background = 'transparent'
      ;(e.currentTarget as HTMLElement).style.color = danger ? '#D92D20' : '#667085'
    }}
  >
    {icon}
  </button>
)

const MenuDropdownItem: React.FC<{
  label: string
  icon?: React.ReactNode
  shortcut?: string
  onClick: () => void
  disabled?: boolean
  danger?: boolean
}> = ({ label, icon, shortcut, onClick, disabled, danger }) => (
  <button
    onClick={disabled ? undefined : onClick}
    disabled={disabled}
    className="w-full flex items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-[11px] font-medium transition-colors duration-100"
    style={{
      color: danger ? '#D92D20' : disabled ? '#B8C0CC' : '#111827',
      cursor: disabled ? 'not-allowed' : 'pointer',
      background: 'transparent',
      border: 'none',
      textAlign: 'left',
    }}
    onMouseEnter={e => { if (!disabled) (e.currentTarget as HTMLElement).style.background = danger ? '#FFF1F0' : '#F7F9FB' }}
    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent' }}
  >
    <span className="flex items-center gap-2">
      {icon && <span className="flex h-4 w-4 items-center justify-center" style={{ color: danger ? '#D92D20' : '#667085' }}>{icon}</span>}
      {label}
    </span>
    {shortcut && <span className="text-[10px] text-[#98A2B3] font-normal">{shortcut}</span>}
  </button>
)

export default App
