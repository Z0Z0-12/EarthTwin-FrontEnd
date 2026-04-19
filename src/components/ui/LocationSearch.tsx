import { useState, useRef, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'

export interface LocationResult {
  label:     string
  latitude:  number
  longitude: number
  type:      string
  cls:       string
}

interface Props {
  onSelect: (result: LocationResult) => void
  inputWidth?: number | string
}

interface NominatimHit {
  display_name: string
  lat:          string
  lon:          string
  type:         string
  class:        string
}

function shortenLabel(displayName: string): string {
  const parts = displayName.split(',').map(s => s.trim())
  return parts.slice(0, 2).join(', ')
}

function placeIcon(type: string, cls: string): string {
  if (cls === 'boundary' || type === 'administrative') return '🌐'
  if (type === 'city' || type === 'town' || type === 'village') return '🏙'
  if (cls === 'natural') return '🏔'
  if (cls === 'water' || type === 'river' || type === 'bay') return '💧'
  if (type === 'park' || cls === 'leisure') return '🌿'
  return '📍'
}

export default function LocationSearch({ onSelect, inputWidth = 210 }: Props) {
  const [query,   setQuery]   = useState('')
  const [results, setResults] = useState<(LocationResult & { cls: string })[]>([])
  const [loading, setLoading] = useState(false)
  const [focused, setFocused] = useState(false)
  const [dropPos, setDropPos] = useState<{ top: number; left: number; width: number } | null>(null)

  const inputRef    = useRef<HTMLInputElement>(null)
  const wrapperRef  = useRef<HTMLDivElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const abortRef    = useRef<AbortController | null>(null)

  // Recompute dropdown anchor whenever focus/results change
  useEffect(() => {
    if (!focused || results.length === 0) { setDropPos(null); return }
    if (!wrapperRef.current) return
    const r = wrapperRef.current.getBoundingClientRect()
    setDropPos({ top: r.bottom + 6, left: r.left, width: r.width })
  }, [focused, results])

  // Click-outside closes dropdown
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setFocused(false)
        setResults([])
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const search = useCallback(async (q: string) => {
    if (q.trim().length < 2) { setResults([]); return }
    abortRef.current?.abort()
    abortRef.current = new AbortController()
    setLoading(true)
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=6`,
        { signal: abortRef.current.signal, headers: { 'Accept-Language': 'en' } }
      )
      const hits: NominatimHit[] = await res.json()
      setResults(hits.map(h => ({
        label:     shortenLabel(h.display_name),
        latitude:  parseFloat(h.lat),
        longitude: parseFloat(h.lon),
        type:      h.type,
        cls:       h.class,
      })))
    } catch { /* aborted or network error */ }
    finally { setLoading(false) }
  }, [])

  const handleChange = (val: string) => {
    setQuery(val)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => search(val), 320)
  }

  const handleSelect = (r: LocationResult) => {
    onSelect(r)
    setQuery('')
    setResults([])
    setFocused(false)
    inputRef.current?.blur()
  }

  const showDrop = focused && (results.length > 0 || (loading && query.length >= 2) || (!loading && query.trim().length >= 2 && results.length === 0))

  return (
    <>
      {/* ── Search bar ─────────────────────────────────────────────────────── */}
      <div
        ref={wrapperRef}
        style={{ position: 'relative', pointerEvents: 'auto' }}
      >
        <div style={{
          display:      'flex',
          alignItems:   'center',
          gap:          '7px',
          background:   focused ? 'rgba(4,16,28,0.95)' : 'rgba(4,16,28,0.75)',
          border:       `1px solid ${focused ? 'rgba(144,224,239,0.45)' : 'rgba(144,224,239,0.22)'}`,
          borderRadius: '8px',
          padding:      '6px 11px',
          width:        typeof inputWidth === 'number' ? `${inputWidth}px` : inputWidth,
          transition:   'border-color 0.18s, background 0.18s, box-shadow 0.18s',
          boxShadow:    focused ? '0 0 0 3px rgba(144,224,239,0.08)' : 'none',
          cursor:       'text',
        }}
          onClick={() => inputRef.current?.focus()}
        >
          {/* Search icon */}
          <svg width="13" height="13" viewBox="0 0 13 13" fill="none"
            style={{ color: focused ? 'rgba(144,224,239,0.80)' : 'rgba(144,224,239,0.45)', flexShrink: 0, transition: 'color 0.18s' }}>
            <circle cx="5.5" cy="5.5" r="4" stroke="currentColor" strokeWidth="1.4" />
            <path d="M8.5 8.5L11.5 11.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>

          <input
            ref={inputRef}
            value={query}
            onChange={e => handleChange(e.target.value)}
            onFocus={() => setFocused(true)}
            onKeyDown={e => { if (e.key === 'Escape') { setFocused(false); setResults([]); setQuery('') } }}
            placeholder="Search city or country…"
            style={{
              flex: 1, background: 'transparent', border: 'none', outline: 'none',
              color: 'rgba(255,255,255,0.90)', fontSize: '0.64rem',
              fontFamily: 'inherit', letterSpacing: '0.02em', minWidth: 0,
            }}
          />

          {/* Spinner */}
          {loading && (
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none"
              style={{ animation: 'ls-spin 0.75s linear infinite', flexShrink: 0 }}>
              <circle cx="6" cy="6" r="4.5" stroke="rgba(144,224,239,0.20)" strokeWidth="1.4" />
              <path d="M6 1.5 A4.5 4.5 0 0 1 10.5 6" stroke="rgba(144,224,239,0.75)" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
          )}

          {/* Clear button */}
          {!loading && query.length > 0 && (
            <button
              onMouseDown={e => { e.preventDefault(); setQuery(''); setResults([]) }}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: 'rgba(255,255,255,0.35)', padding: '0', lineHeight: 1,
                fontSize: '0.70rem', flexShrink: 0,
              }}
            >✕</button>
          )}
        </div>
      </div>

      {/* Spinner keyframes */}
      <style>{`@keyframes ls-spin { to { transform: rotate(360deg); } }`}</style>

      {/* ── Dropdown via portal (avoids any parent overflow/z-index clipping) ── */}
      {showDrop && dropPos && createPortal(
        <div
          style={{
            // Keep dropdown on-screen on narrow viewports.
            // Width still tracks the input while respecting a minimum for readability.
            // Left position is clamped to avoid right overflow.
            width:      Math.min(window.innerWidth - 12, Math.max(dropPos.width, 280)),
            position:   'fixed',
            top:        dropPos.top,
            left:       Math.max(6, Math.min(dropPos.left, window.innerWidth - Math.min(window.innerWidth - 12, Math.max(dropPos.width, 280)) - 6)),
            background: 'rgba(4,14,26,0.97)',
            backdropFilter: 'blur(28px)',
            WebkitBackdropFilter: 'blur(28px)',
            border:     '1px solid rgba(144,224,239,0.18)',
            borderRadius:'10px',
            overflow:   'hidden',
            boxShadow:  '0 16px 48px rgba(0,0,0,0.80), 0 0 0 1px rgba(144,224,239,0.06)',
            zIndex:     99999,
            pointerEvents: 'auto',
          }}
        >
          {results.length > 0 && results.map((r, i) => (
            <DropRow
              key={i}
              result={r}
              isLast={i === results.length - 1}
              onSelect={handleSelect}
            />
          ))}
          {!loading && query.trim().length >= 2 && results.length === 0 && (
            <div style={{
              padding: '14px 16px', textAlign: 'center',
              color: 'rgba(255,255,255,0.35)', fontSize: '0.62rem',
            }}>
              No results for "{query}"
            </div>
          )}
          {loading && (
            <div style={{
              padding: '14px 16px', textAlign: 'center',
              color: 'rgba(144,224,239,0.45)', fontSize: '0.62rem',
            }}>
              Searching…
            </div>
          )}
        </div>,
        document.body
      )}
    </>
  )
}

function DropRow({ result, isLast, onSelect }: {
  result:   LocationResult & { cls: string }
  isLast:   boolean
  onSelect: (r: LocationResult) => void
}) {
  const [hovered, setHovered] = useState(false)
  const icon = placeIcon(result.type, result.cls)

  return (
    <button
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onMouseDown={e => { e.preventDefault(); onSelect(result) }}
      style={{
        display:    'flex', alignItems: 'center', gap: '10px',
        width:      '100%', textAlign: 'left',
        padding:    '10px 14px',
        background: hovered ? 'rgba(144,224,239,0.08)' : 'transparent',
        border:     'none',
        borderBottom: isLast ? 'none' : '1px solid rgba(144,224,239,0.07)',
        cursor: 'pointer', transition: 'background 0.12s',
        pointerEvents: 'auto',
      }}
    >
      <span style={{ fontSize: '0.85rem', flexShrink: 0 }}>{icon}</span>
      <span style={{
        flex:      1, color: hovered ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.78)',
        fontSize:  '0.65rem', lineHeight: 1.4, transition: 'color 0.12s',
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
      }}>
        {result.label}
      </span>
      {hovered && (
        <span style={{ color: 'rgba(144,224,239,0.60)', fontSize: '0.58rem', flexShrink: 0 }}>
          fly →
        </span>
      )}
    </button>
  )
}
