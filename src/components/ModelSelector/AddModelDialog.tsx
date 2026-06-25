import React, { useState } from 'react'
import { X, Download, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { useModelStore } from '../../store/modelStore'
import { ollamaService } from '../../services/ollamaService'

interface AddModelDialogProps {
  isOpen: boolean
  onClose: () => void
}

export const AddModelDialog: React.FC<AddModelDialogProps> = ({ isOpen, onClose }) => {
  const [modelNameInput, setModelNameInput] = useState('')
  const {
    isPulling,
    pullingModelName,
    pullStatus,
    pullProgress,
    pullError,
    resetPullState
  } = useModelStore()

  if (!isOpen) return null

  const handleDownload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!modelNameInput.trim()) return

    const name = modelNameInput.trim()
    try {
      await ollamaService.pullModel(name)
    } catch (err) {
      console.error('Download initiation failed:', err)
    }
  }

  const handleClose = () => {
    if (isPulling) {
      if (!confirm('A model download is in progress. Closing this dialog will not cancel the download backend process. Close anyway?')) {
        return
      }
    }
    resetPullState()
    setModelNameInput('')
    onClose()
  }

  return (
    <div
      className="fixed inset-0 flex items-center justify-center bg-black/70 p-6 select-none animate-fadeIn"
      style={{ zIndex: 2147483000 }}
    >
      <div
        className="flex max-h-[calc(100vh-48px)] w-full max-w-[520px] flex-col overflow-hidden rounded-lg border border-[#D8DDE3] shadow-[0_28px_80px_rgba(8,15,24,0.28)]"
        style={{ backgroundColor: '#FFFFFF', opacity: 1 }}
      >
        <div className="flex items-center justify-between border-b border-[#E5E8EC] bg-[#F8FAFC] px-5 py-4">
          <h3 className="flex items-center text-sm font-bold text-black">
            <Download className="mr-2 h-4 w-4 shrink-0 text-[#00B8C7]" />
            <span>Add Ollama Model</span>
          </h3>
          <button
            onClick={handleClose}
            aria-label="Close add model dialog"
            className="rounded-md border border-transparent p-1.5 text-gray-500 transition-colors hover:border-[#E5E8EC] hover:bg-white hover:text-black"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-white p-5">
          {!isPulling && !pullStatus ? (
            <form onSubmit={handleDownload} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                  Ollama Model Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. llama3:8b, codellama, deepseek-coder:6.7b"
                  value={modelNameInput}
                  onChange={(e) => setModelNameInput(e.target.value)}
                  className="input-field px-3 py-2 text-sm"
                  autoFocus
                />
              </div>

              <p className="text-[11px] text-gray-500 leading-relaxed">
                Make sure you type the exact tag from the official{' '}
                <a
                  href="https://ollama.com/library"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#008B99] hover:underline"
                >
                  Ollama Library
                </a>
                . Downloading will stream files directly via Ollama client backend.
              </p>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="hikari-cyan-button px-4 py-2 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!modelNameInput.trim()}
                  className="hikari-cyan-button px-4 py-2 text-xs disabled:opacity-50"
                >
                  Download Model
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4 py-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-gray-700 truncate max-w-[280px]">
                  Downloading <span className="text-black font-bold">{pullingModelName}</span>
                </span>
                <span className="shrink-0 font-bold text-[#008B99]">{pullProgress}%</span>
              </div>

              <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                <div
                  className="h-2.5 rounded-full bg-[#00D8E6] transition-all duration-300"
                  style={{ width: `${pullProgress}%` }}
                />
              </div>

              <div className="bg-gray-50 border border-borderGray p-3 rounded text-[11px] text-gray-600 font-mono h-24 overflow-y-auto leading-normal">
                <div className="flex items-center text-gray-800 font-medium mb-1">
                  <span className="animate-pulse w-1.5 h-1.5 bg-[#00D8E6] rounded-full mr-1.5 shrink-0" />
                  <span>{pullStatus}</span>
                </div>
                {pullProgress > 0 && pullProgress < 100 && (
                  <p className="text-gray-400 mt-1">Please keep this window open while downloading...</p>
                )}
                {pullProgress === 100 && (
                  <div className="flex items-center text-green-600 font-semibold space-x-1 mt-2">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Download finished successfully!</span>
                  </div>
                )}
                {pullError && (
                  <div className="flex items-start text-red-600 font-semibold space-x-1 mt-2">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{pullError}</span>
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isPulling}
                  className="hikari-cyan-button px-4 py-2 text-xs disabled:opacity-50"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
