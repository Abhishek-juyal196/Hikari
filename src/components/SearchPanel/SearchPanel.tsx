import React, { useState, useEffect, useCallback } from 'react'
import { Search, File, X, Regex } from 'lucide-react'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { workspaceService } from '../../services/workspaceService'
import type { SearchResult } from '../../types'

export const SearchPanel: React.FC = () => {
  const { isSearchOpen, setSearchOpen, searchQuery, setSearchQuery, searchMode, setSearchMode, useRegex, setUseRegex } = useWorkspaceStore()
  const [results, setResults] = useState<SearchResult[]>([])
  const [isSearching, setIsSearching] = useState(false)

  const runSearch = useCallback(async () => {
    if (!searchQuery.trim()) {
      setResults([])
      return
    }
    setIsSearching(true)
    try {
      if (searchMode === 'files') {
        const res = await workspaceService.searchFiles(searchQuery)
        setResults(res.results || [])
      } else {
        const res = await workspaceService.searchText(searchQuery, useRegex)
        setResults(res.results || [])
      }
    } finally {
      setIsSearching(false)
    }
  }, [searchQuery, searchMode, useRegex])

  useEffect(() => {
    const timer = setTimeout(runSearch, 300)
    return () => clearTimeout(timer)
  }, [runSearch])

  if (!isSearchOpen) return null

  const handleResultClick = async (result: SearchResult) => {
    await workspaceService.openFileInEditor(result.path)
    setSearchOpen(false)
  }

  return (
    <div
      className="absolute top-0 left-0 right-0 z-40 animate-fadeIn"
      style={{
        background: '#FFFFFF',
        borderBottom: '1px solid #E8E8E8',
        boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
      }}
    >
      <div className="flex items-center gap-2 px-3 py-2">
        <Search size={14} className="text-[#00D8E6] shrink-0" />
        <input
          autoFocus
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder={searchMode === 'files' ? 'Search files (e.g. *.tsx, **/test/*)' : 'Search text in project…'}
          className="flex-1 text-[12px] bg-transparent border-none outline-none"
          onKeyDown={e => e.key === 'Escape' && setSearchOpen(false)}
        />
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => setSearchMode('files')}
            className="px-2 py-0.5 text-[10px] font-bold rounded"
            style={{
              background: searchMode === 'files' ? '#E0FAFF' : 'transparent',
              color: searchMode === 'files' ? '#008B99' : '#999',
              border: 'none', cursor: 'pointer',
            }}
          >
            Files
          </button>
          <button
            onClick={() => setSearchMode('text')}
            className="px-2 py-0.5 text-[10px] font-bold rounded"
            style={{
              background: searchMode === 'text' ? '#E0FAFF' : 'transparent',
              color: searchMode === 'text' ? '#008B99' : '#999',
              border: 'none', cursor: 'pointer',
            }}
          >
            Text
          </button>
          {searchMode === 'text' && (
            <button
              onClick={() => setUseRegex(!useRegex)}
              title="Regex"
              className="p-1 rounded"
              style={{
                background: useRegex ? '#E0FAFF' : 'transparent',
                color: useRegex ? '#008B99' : '#999',
                border: 'none', cursor: 'pointer',
              }}
            >
              <Regex size={12} />
            </button>
          )}
          <button
            onClick={() => setSearchOpen(false)}
            className="p-1 rounded hover:bg-[#F0F0F0]"
            style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#999' }}
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {(results.length > 0 || isSearching) && (
        <div className="max-h-[240px] overflow-y-auto border-t border-[#F0F0F0]">
          {isSearching && (
            <p className="px-3 py-2 text-[11px] text-[#999]">Searching…</p>
          )}
          {results.map((result, i) => (
            <button
              key={`${result.path}-${result.line}-${i}`}
              onClick={() => handleResultClick(result)}
              className="w-full flex items-start gap-2 px-3 py-1.5 text-left hover:bg-[#F0FEFF] transition-colors"
              style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}
            >
              <File size={12} className="text-[#00D8E6] shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-medium text-[#333] truncate">
                  {workspaceService.toRelativePath(result.path)}
                  {result.line ? `:${result.line}` : ''}
                </p>
                {result.text && (
                  <p className="text-[10px] text-[#888] truncate">{result.text}</p>
                )}
              </div>
            </button>
          ))}
          {!isSearching && results.length === 0 && searchQuery && (
            <p className="px-3 py-2 text-[11px] text-[#999]">No results found</p>
          )}
        </div>
      )}
    </div>
  )
}
