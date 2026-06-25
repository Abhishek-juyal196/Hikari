import React, { useEffect, useState } from 'react'
import { ChevronDown, Plus, RefreshCw, Cpu, CheckCircle2 } from 'lucide-react'
import { useModelStore } from '../../store/modelStore'
import { ollamaService } from '../../services/ollamaService'

export const ModelSelector: React.FC = () => {
  const { models, selectedModel, isLoadingModels, setModels, setSelectedModel, setIsLoadingModels, setModelsError, setAddModelDialogOpen } = useModelStore()
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)

  const fetchModels = async () => {
    setIsLoadingModels(true)
    setModelsError(null)
    try {
      const res = await ollamaService.listModels()
      if (res.success) setModels(res.models)
      else setModelsError(res.error || 'Failed to fetch models')
    } catch (err: any) {
      setModelsError(err.message)
    } finally {
      setIsLoadingModels(false)
    }
  }

  useEffect(() => { fetchModels() }, [])

  // Close dropdown on outside click
  useEffect(() => {
    const handler = () => setIsDropdownOpen(false)
    window.addEventListener('click', handler)
    return () => window.removeEventListener('click', handler)
  }, [])

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 6,
      padding: '7px 10px',
      background: '#FAFAFA', borderBottom: '1px solid #EEEEEE',
      flexShrink: 0,
      overflow: 'visible',
    }}>
      {/* Model dropdown */}
      <div style={{ flex: 1, position: 'relative' }}>
        <button
          onClick={e => { e.stopPropagation(); setIsDropdownOpen(v => !v) }}
          disabled={isLoadingModels}
          style={{
            width: '100%', display: 'flex', alignItems: 'center', gap: 6,
            padding: '6px 8px 6px 10px',
            background: '#FFFFFF', border: '1.5px solid #E8E8E8',
            borderRadius: 8, cursor: 'pointer',
            transition: 'all 0.12s',
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = '#00F0FF'; (e.currentTarget as HTMLElement).style.boxShadow = '0 0 0 2px rgba(0,240,255,0.12)' }}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = '#E8E8E8'; (e.currentTarget as HTMLElement).style.boxShadow = 'none' }}
        >
          <Cpu size={12} style={{ color: selectedModel ? '#00D8E6' : '#CCC', flexShrink: 0 }} />
          <span style={{ flex: 1, fontSize: 11.5, fontWeight: 600, color: '#0A0A0A', textAlign: 'left', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {isLoadingModels ? 'Loading models…' : selectedModel || (models.length === 0 ? 'No models found' : 'Select model')}
          </span>
          {isLoadingModels
            ? <RefreshCw size={11} className="animate-spin" style={{ color: '#CCC', flexShrink: 0 }} />
            : <ChevronDown size={11} style={{ color: '#AAA', flexShrink: 0, transform: isDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />}
        </button>

        {/* Dropdown list */}
        {isDropdownOpen && models.length > 0 && (
          <div
            style={{
              position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0,
              background: '#FFFFFF', border: '1px solid #E8E8E8',
              borderRadius: 8, boxShadow: '0 8px 24px rgba(0,0,0,0.10)',
              maxHeight: 200, overflowY: 'auto', zIndex: 200,
              padding: 4,
            }}
            onClick={e => e.stopPropagation()}
          >
            {models.map(m => (
              <button
                key={m.name}
                onClick={() => { setSelectedModel(m.name); setIsDropdownOpen(false) }}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', gap: 7,
                  padding: '7px 10px', background: 'transparent',
                  border: 'none', borderRadius: 6, cursor: 'pointer',
                  fontSize: 11.5, color: '#0A0A0A', textAlign: 'left',
                  transition: 'background 0.1s',
                }}
                onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = '#F0FEFF'}
                onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = 'transparent'}
              >
                {m.name === selectedModel
                  ? <CheckCircle2 size={12} style={{ color: '#00D8E6', flexShrink: 0 }} />
                  : <span style={{ width: 12, flexShrink: 0 }} />}
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: m.name === selectedModel ? 600 : 400 }}>
                  {m.name}
                </span>
                {m.size && (
                  <span style={{ fontSize: 9.5, color: '#AAA', flexShrink: 0, fontFamily: 'Fira Code, monospace' }}>
                    {(m.size / 1e9).toFixed(1)}GB
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Refresh */}
      <button
        onClick={fetchModels}
        disabled={isLoadingModels}
        title="Refresh models"
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          width: 30, height: 30, borderRadius: 7,
          background: '#FFFFFF', border: '1.5px solid #E8E8E8',
          cursor: 'pointer', color: '#AAA', flexShrink: 0,
          transition: 'all 0.12s',
        }}
        onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = '#00F0FF'; (e.currentTarget as HTMLElement).style.color = '#00D8E6' }}
        onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = '#E8E8E8'; (e.currentTarget as HTMLElement).style.color = '#AAA' }}
      >
        <RefreshCw size={12} className={isLoadingModels ? 'animate-spin' : ''} />
      </button>

      {/* Add Model */}
      <button
        onClick={() => setAddModelDialogOpen(true)}
        title="Download a new model"
        className="hikari-cyan-button"
        style={{
          display: 'flex', alignItems: 'center', gap: 4,
          padding: '0 10px', height: 30,
          fontSize: 11,
          flexShrink: 0,
        }}
      >
        <Plus size={12} strokeWidth={2.5} />
        Add
      </button>
    </div>
  )
}
