import React from 'react'
import { ExternalLink, Info, Server, X } from 'lucide-react'
import { useSettingsStore } from '../../store/settingsStore'
import { HIKARI_ICON } from '../../services/assetService'

export const AboutPanel: React.FC = () => {
  const {
    baseUrl,
    isOpen,
    autoApproveAiActions,
    setBaseUrl,
    setIsOpen,
    setAutoApproveAiActions,
  } = useSettingsStore()

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 flex items-center justify-center bg-black/70 p-5 select-none animate-fadeIn"
      style={{ zIndex: 2147483000 }}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-[560px] flex-col overflow-hidden rounded-lg border border-[#D8DDE3] shadow-[0_28px_80px_rgba(8,15,24,0.24)]"
        style={{ backgroundColor: '#FFFFFF', opacity: 1 }}
      >
        <div className="flex items-center justify-between border-b border-[#E5E8EC] bg-[#F8FAFC] px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={HIKARI_ICON}
              alt="Hikari logo"
              className="rounded-md border border-[#E5E8EC] bg-white object-contain"
              style={{ width: 32, height: 32, minWidth: 32, maxWidth: 32, maxHeight: 32, display: 'block' }}
            />
            <div className="min-w-0">
              <h3 className="text-sm font-bold leading-tight text-[#0A0A0A]">Settings</h3>
              <p className="text-[11px] font-medium text-[#6B7280]">Hikari preferences and local runtime details</p>
            </div>
          </div>
          <button
            onClick={() => setIsOpen(false)}
            aria-label="Close settings"
            className="rounded-md border border-transparent p-1.5 text-gray-500 transition-colors hover:border-[#E5E8EC] hover:bg-white hover:text-black"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto bg-white p-5">
          <section className="overflow-hidden rounded-lg border border-[#E5E8EC] bg-white">
            <div className="flex items-center gap-2 border-b border-[#EEF1F4] bg-[#FBFCFD] px-4 py-3">
              <Server className="h-4 w-4 text-[#00B8C7]" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#4B5563]">Ollama Configuration</h4>
            </div>

            <div className="space-y-4 p-4">
              <div>
                <label className="mb-1.5 block text-[11px] font-semibold text-gray-600">Ollama Base URL</label>
                <input
                  type="text"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="http://localhost:11434"
                  className="input-field"
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                <div>
                  <p className="text-[11px] font-semibold text-gray-700">Auto Approve AI Actions</p>
                  <p className="text-[10px] text-gray-500">Skip confirmation for delete, overwrite, rename, and terminal commands</p>
                </div>
                <button
                  onClick={() => setAutoApproveAiActions(!autoApproveAiActions)}
                  className="relative rounded-full transition-colors duration-200"
                  style={{
                    width: 40, height: 22,
                    background: autoApproveAiActions ? '#00D8E6' : '#D1D5DB',
                    border: 'none', cursor: 'pointer',
                  }}
                >
                  <span
                    className="absolute top-0.5 rounded-full bg-white shadow transition-all duration-200"
                    style={{
                      width: 18, height: 18,
                      left: autoApproveAiActions ? 20 : 2,
                    }}
                  />
                </button>
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-lg border border-[#E5E8EC] bg-white">
            <div className="flex items-center gap-2 border-b border-[#EEF1F4] bg-[#FBFCFD] px-4 py-3">
              <Info className="h-4 w-4 text-[#00B8C7]" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#4B5563]">About Hikari</h4>
            </div>

            <div className="p-4">
              <div className="flex items-start gap-4">
                <img
                  src={HIKARI_ICON}
                  alt="Hikari logo"
                  className="shrink-0 rounded-lg border border-[#E5E8EC] bg-white object-contain"
                  style={{ width: 56, height: 56, minWidth: 56, maxWidth: 56, maxHeight: 56, display: 'block' }}
                />
                <div className="min-w-0">
                  <h2 className="text-lg font-black leading-none tracking-tight text-[#0A0A0A]">Hikari</h2>
                  <p className="mt-1 text-xs font-bold text-gray-600">by RXS Studios</p>
                  <p className="mt-0.5 font-mono text-[10px] text-gray-400">Version 0.1.0 (Beta)</p>
                  <p className="mt-3 text-[11px] leading-relaxed text-gray-600">
                    A modern desktop AI coding companion for local Ollama model servers. Analysis, suggestions, and queries stay on your machine.
                  </p>
                </div>
              </div>

              <div className="mt-4 flex justify-end gap-4 text-[11px]">
                <a
                  href="https://ollama.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center font-bold text-[#008B99] hover:underline"
                >
                  <span>Ollama</span>
                  <ExternalLink className="ml-0.5 h-3 w-3" />
                </a>
              </div>
            </div>
          </section>

          <div className="flex justify-end pt-1">
            <button onClick={() => setIsOpen(false)} className="btn-accent px-4 py-2 text-xs">
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
