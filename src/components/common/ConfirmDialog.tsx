import React from 'react'
import { AlertTriangle } from 'lucide-react'
import { useWorkspaceStore } from '../../store/workspaceStore'

export const ConfirmDialog: React.FC = () => {
  const { pendingConfirmation, resolveConfirmation } = useWorkspaceStore()

  if (!pendingConfirmation) return null

  return (
    <div
      className="fixed inset-0 flex items-center justify-center z-[9999] animate-fadeIn"
      style={{ background: 'rgba(0,0,0,0.5)' }}
    >
      <div
        className="animate-fadeIn"
        style={{
          background: '#fff',
          border: '1px solid #DDE3EA',
          borderRadius: 10,
          boxShadow: '0 28px 80px rgba(8,15,24,0.24)',
          width: 400,
          overflow: 'hidden',
        }}
      >
        <div
          className="flex items-center gap-2.5 px-5 py-3.5"
          style={{ background: 'linear-gradient(90deg, #F59E0B 0%, #FBBF24 100%)' }}
        >
          <AlertTriangle size={16} className="text-white shrink-0" />
          <span className="text-sm font-bold text-white">{pendingConfirmation.title}</span>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-[12px] text-[#5A5A5A] leading-relaxed">{pendingConfirmation.message}</p>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => resolveConfirmation(false)}
              className="btn-ghost px-4 py-2 text-[11px] font-semibold"
            >
              Cancel
            </button>
            <button
              onClick={() => resolveConfirmation(true)}
              className="btn-accent px-4 py-2 text-[11px]"
            >
              Confirm
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
