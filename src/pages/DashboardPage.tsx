import { useEffect, useRef, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import * as Cesium from 'cesium'
import 'cesium/Build/Cesium/Widgets/widgets.css'
import {
  getWorld, getZone, applyAction,
  explainZone, suggestImprovements, generateSimulationReport,
  getAuthMe,
  textPlanDraft, textPlanRun,
  type WorldState, type ZoneDetailResponse,
  type ApplyActionResponse, type RiskLevel,
  type GeometryPoint, type GeometryResolveResponse,
  type AIExplainResponse, type SuggestImprovementsResponse,
  type SimulationReportResponse, type AuthUser,
  type TextDraftResponse, type TextRunResponse, type MitigationCommitment, type InfrastructureType,
} from '@/api/earthTwin'
import { useAuth } from '@/auth/AuthProvider'
import { isSupabaseConfigured } from '@/lib/supabase'
import LocationSearch, { type LocationResult } from '@/components/ui/LocationSearch'
import { generateReportPDF, type ReportData } from '@/lib/generateReport'
import { useViewport } from '@/hooks/useViewport'

// ── Config ───────────────────────────────────────────────────────────────────

const CESIUM_ION_TOKEN = import.meta.env.VITE_CESIUM_ION_TOKEN as string | undefined

const HIDE_CHROME = `
  .cesium-widget-credits,
  .cesium-viewer-toolbar,
  .cesium-viewer-bottom { display: none !important; }
  .et-scroll::-webkit-scrollbar { width: 3px; }
  .et-scroll::-webkit-scrollbar-track { background: transparent; }
  .et-scroll::-webkit-scrollbar-thumb { background: rgba(144,224,239,0.22); border-radius: 2px; }
  .et-scroll::-webkit-scrollbar-thumb:hover { background: rgba(144,224,239,0.44); }
`

// Geographic centroids (lon, lat) — backend zone IDs first, then conceptual fallbacks
const ZONE_GEO: Record<string, [number, number]> = {
  // Illinois Calumet Corridor (real backend zones)
  zone_calumet_industrial_strip:    [-87.541,  41.656],
  zone_arterial_infill_corridor:    [-87.629,  41.697],
  zone_river_buffer_redevelopment:  [-87.583,  41.680],
  zone_calumet_habitat_reserve:     [-87.535,  41.643],
  // Planning area IDs (same locations)
  calumet_industrial_strip:         [-87.541,  41.656],
  arterial_infill_corridor:         [-87.629,  41.697],
  river_buffer_redevelopment:       [-87.583,  41.680],
  calumet_habitat_reserve:          [-87.535,  41.643],
  // Conceptual world zones
  amazon_basin:        [-62.0,  -3.5],
  sahara_north_africa: [ 17.0,  23.0],
  arctic_circle:       [  0.0,  82.0],
  great_barrier_reef:  [146.5, -17.0],
  siberian_tundra:     [ 98.0,  65.0],
  central_europe:      [ 15.0,  50.0],
  south_asia_plains:   [ 80.0,  25.0],
  pacific_ocean_zone:  [-150.0,  0.0],
  // 7-continent global baseline (new backend — prefix: continent_)
  continent_africa:        [ 20.0,   0.0],
  continent_antarctica:    [  0.0, -80.0],
  continent_asia:          [100.0,  45.0],
  continent_europe:        [ 15.0,  52.0],
  continent_north_america: [-100.0, 48.0],
  continent_oceania:       [140.0, -25.0],
  continent_south_america: [-60.0, -15.0],
}

const ZONE_DISPLAY_NAME: Record<string, string> = {
  continent_oceania: 'Australia',
}

// Illinois Calumet site centre — where the camera starts for planning view
const ILLINOIS_CENTER: [number, number] = [-87.57, 41.67]

const RISK_COLOR: Record<RiskLevel, Cesium.Color> = {
  low:      Cesium.Color.fromCssColorString('#34d399'),
  medium:   Cesium.Color.fromCssColorString('#fbbf24'),
  high:     Cesium.Color.fromCssColorString('#f87171'),
  critical: Cesium.Color.fromCssColorString('#e879f9'),
}

const RISK_LABEL: Record<RiskLevel, string> = {
  low: 'Low', medium: 'Moderate', high: 'High', critical: 'Critical',
}



// ── Draw phase ────────────────────────────────────────────────────────────────
type DrawPhase = 'idle' | 'placing'

// ── Construction types ────────────────────────────────────────────────────────
interface BuildParam {
  key: string; label: string; unit: string
  min: number; max: number; step: number; defaultVal: number
}
interface ConstructionType {
  id: string; name: string; symbol: string
  map_tool: 'line' | 'polygon'
  params: BuildParam[]
}
interface BuildResult {
  construction_type: string; params: Record<string, number>
  delta_temperature: number; delta_co2: number; delta_biodiversity: number
  delta_sustainability: number; new_risk_level: RiskLevel
  land_cleared_sqkm: number; narrative: string
}

const CONSTRUCTION_TYPES: ConstructionType[] = [
  { id: 'road',       name: 'Road',       symbol: '—', map_tool: 'line',
    params: [
      { key: 'length_km', label: 'Length', unit: 'km', min: 1,   max: 500,   step: 5,   defaultVal: 50 },
      { key: 'lanes',     label: 'Lanes',  unit: '',   min: 2,   max: 8,     step: 2,   defaultVal: 2  },
    ] },
  { id: 'highway',    name: 'Highway',    symbol: '═', map_tool: 'line',
    params: [
      { key: 'length_km', label: 'Length', unit: 'km', min: 10,  max: 2000,  step: 10,  defaultVal: 200 },
      { key: 'lanes',     label: 'Lanes',  unit: '',   min: 4,   max: 12,    step: 2,   defaultVal: 6   },
    ] },
  { id: 'bridge',     name: 'Bridge',     symbol: '⌒', map_tool: 'line',
    params: [
      { key: 'length_m',  label: 'Length', unit: 'm',  min: 50,  max: 10000, step: 50,  defaultVal: 500 },
      { key: 'height_m',  label: 'Height', unit: 'm',  min: 10,  max: 300,   step: 5,   defaultVal: 50  },
    ] },
  { id: 'building',   name: 'Building',   symbol: '▪', map_tool: 'polygon',
    params: [
      { key: 'floors',   label: 'Floors',     unit: '',    min: 1,   max: 200,   step: 1,   defaultVal: 20   },
      { key: 'area_sqm', label: 'Floor Area', unit: 'sqm', min: 100, max: 50000, step: 100, defaultVal: 2000 },
    ] },
  { id: 'dam',        name: 'Dam',        symbol: '▬', map_tool: 'polygon',
    params: [
      { key: 'height_m',  label: 'Height', unit: 'm',  min: 10,  max: 300,   step: 5,   defaultVal: 80  },
      { key: 'length_m',  label: 'Width',  unit: 'm',  min: 50,  max: 10000, step: 50,  defaultVal: 500 },
    ] },
  { id: 'airport',    name: 'Airport',    symbol: '+', map_tool: 'polygon',
    params: [
      { key: 'area_sqkm', label: 'Area',    unit: 'sqkm', min: 1, max: 50, step: 1, defaultVal: 8 },
      { key: 'runways',   label: 'Runways', unit: '',     min: 1, max: 6,  step: 1, defaultVal: 2 },
    ] },
  { id: 'solar_farm', name: 'Solar Farm', symbol: '◇', map_tool: 'polygon',
    params: [
      { key: 'area_sqkm',   label: 'Area',     unit: 'sqkm', min: 1,  max: 100,  step: 1,  defaultVal: 10  },
      { key: 'capacity_mw', label: 'Capacity', unit: 'MW',   min: 10, max: 2000, step: 10, defaultVal: 200 },
    ] },
  { id: 'industrial', name: 'Industrial', symbol: '▲', map_tool: 'polygon',
    params: [
      { key: 'area_sqkm', label: 'Area',      unit: 'sqkm', min: 0.5, max: 50, step: 0.5, defaultVal: 5  },
      { key: 'factories', label: 'Factories', unit: '',     min: 1,   max: 100, step: 1,   defaultVal: 10 },
    ] },
]

const CONSTRUCTION_ICONS: Record<string, React.ReactNode> = {
  road: (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
      <path d="M5 3 L5 19M17 3 L17 19" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
      <path d="M11 4 L11 7M11 10 L11 12M11 15 L11 18" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.6"/>
    </svg>
  ),
  highway: (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
      <path d="M3 3 L3 19M19 3 L19 19" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
      <path d="M8 3 L8 19M14 3 L14 19" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" opacity="0.5"/>
      <path d="M11 4 L11 6.5M11 9.5 L11 12M11 15 L11 17.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.45"/>
    </svg>
  ),
  bridge: (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
      <path d="M2 15 Q11 5 20 15" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round"/>
      <path d="M2 18 L20 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
      <path d="M2 15 L2 18M20 15 L20 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
      <path d="M7.5 11 L7.5 18M11 8 L11 18M14.5 11 L14.5 18" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.55"/>
    </svg>
  ),
  building: (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
      <rect x="6" y="2" width="10" height="18" rx="0.5" stroke="currentColor" strokeWidth="1.7"/>
      <rect x="8" y="4.5" width="2" height="2" rx="0.3" fill="currentColor" opacity="0.65"/>
      <rect x="12" y="4.5" width="2" height="2" rx="0.3" fill="currentColor" opacity="0.65"/>
      <rect x="8" y="8.5" width="2" height="2" rx="0.3" fill="currentColor" opacity="0.65"/>
      <rect x="12" y="8.5" width="2" height="2" rx="0.3" fill="currentColor" opacity="0.65"/>
      <rect x="8" y="12.5" width="2" height="2" rx="0.3" fill="currentColor" opacity="0.65"/>
      <rect x="12" y="12.5" width="2" height="2" rx="0.3" fill="currentColor" opacity="0.65"/>
      <rect x="9.5" y="17" width="3" height="3" rx="0.3" stroke="currentColor" strokeWidth="1.2" fill="none"/>
    </svg>
  ),
  dam: (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
      <path d="M3 4 L3 19 L8.5 17 L8.5 4 Z" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinejoin="round"/>
      <path d="M8.5 8  Q13 7  17 8  Q19 8.5 21 8"  stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" opacity="0.75"/>
      <path d="M8.5 12 Q13 11 17 12 Q19 12.5 21 12" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" opacity="0.75"/>
      <path d="M8.5 16 Q13 15 17 16 Q19 16.5 21 16" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" opacity="0.75"/>
    </svg>
  ),
  airport: (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
      <path d="M11 2 C12.2 2 13 2.8 13 4 L13 9 L20 13 L20 15 L13 13 L13 17 L15 18 L15 20 L11 19 L7 20 L7 18 L9 17 L9 13 L2 15 L2 13 L9 9 L9 4 C9 2.8 9.8 2 11 2 Z" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinejoin="round"/>
    </svg>
  ),
  solar_farm: (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
      <rect x="2"  y="9" width="8" height="5" rx="0.5" stroke="currentColor" strokeWidth="1.5"/>
      <path d="M6 9 L6 14M2 11.5 L10 11.5" stroke="currentColor" strokeWidth="0.9" opacity="0.55"/>
      <rect x="12" y="9" width="8" height="5" rx="0.5" stroke="currentColor" strokeWidth="1.5"/>
      <path d="M16 9 L16 14M12 11.5 L20 11.5" stroke="currentColor" strokeWidth="0.9" opacity="0.55"/>
      <path d="M5.5 7 L4.5 5M11 6 L11 4M16.5 7 L17.5 5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" opacity="0.65"/>
    </svg>
  ),
  industrial: (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
      <path d="M2 20 L2 13 L8 16 L8 13 L14 16 L14 13 L20 16 L20 20 Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" fill="none"/>
      <rect x="7.5" y="5" width="3" height="8" rx="0.4" stroke="currentColor" strokeWidth="1.4"/>
      <rect x="13"  y="7" width="3" height="6" rx="0.4" stroke="currentColor" strokeWidth="1.4"/>
      <path d="M9 5 L9 3.5M14.5 7 L14.5 5.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeDasharray="1.5 1.5" opacity="0.65"/>
    </svg>
  ),
}

function computeMockBuildResult(typeId: string, params: Record<string, number>, duration: number): BuildResult {
  const df = Math.log10(duration + 1) / Math.log10(51)
  const impacts: Record<string, { dTemp: number; dCo2: number; dBio: number; dSus: number; land: number }> = {
    road:       { dTemp: 0.15, dCo2:  8,  dBio: -6,  dSus: -5,  land: (params.length_km ?? 50)  * 0.012 },
    highway:    { dTemp: 0.30, dCo2: 22,  dBio: -14, dSus: -12, land: (params.length_km ?? 200) * 0.055 },
    bridge:     { dTemp: 0.05, dCo2:  3,  dBio: -3,  dSus: -2,  land: 0.2 },
    building:   { dTemp: 0.10, dCo2: 12,  dBio: -4,  dSus: -4,  land: (params.area_sqm ?? 2000) / 1_000_000 },
    dam:        { dTemp: 0.20, dCo2: -5,  dBio: -22, dSus: -18, land: (params.height_m ?? 80) * (params.length_m ?? 500) / 10000 },
    airport:    { dTemp: 0.40, dCo2: 35,  dBio: -18, dSus: -16, land: params.area_sqkm ?? 8 },
    solar_farm: { dTemp: -0.05, dCo2: -28, dBio: -2, dSus: 14,  land: params.area_sqkm ?? 10 },
    industrial: { dTemp: 0.55, dCo2: 48,  dBio: -24, dSus: -22, land: params.area_sqkm ?? 5 },
  }
  const narratives: Record<string, string> = {
    road:       `The ${(params.length_km ?? 50).toFixed(0)} km road fragments habitat corridors and increases edge-effect vulnerability.`,
    highway:    `This ${(params.length_km ?? 200).toFixed(0)} km highway introduces sustained CO₂ emissions across a major corridor.`,
    bridge:     `The ${(params.length_m ?? 500).toFixed(0)} m bridge alters aquatic flow patterns downstream.`,
    building:   `A ${params.floors ?? 20}-floor structure raises the urban heat island index for the zone.`,
    dam:        `The ${params.height_m ?? 80} m dam floods upstream ecosystems causing irreversible biodiversity loss.`,
    airport:    `The ${params.area_sqkm ?? 8} sqkm facility clears primary land cover and introduces sustained chemical pollution.`,
    solar_farm: `A ${params.area_sqkm ?? 10} sqkm solar installation generating ${params.capacity_mw ?? 200} MW offsets significant carbon output.`,
    industrial: `${params.factories ?? 10} industrial facilities introduce compounding pollution loads over ${duration} years.`,
  }
  const imp = impacts[typeId] ?? impacts.road
  const sus = parseFloat((imp.dSus * (1 + df * 0.5)).toFixed(1))
  return {
    construction_type: typeId, params,
    delta_temperature:    parseFloat((imp.dTemp * (1 + df)).toFixed(2)),
    delta_co2:            parseFloat((imp.dCo2  * (1 + df)).toFixed(1)),
    delta_biodiversity:   parseFloat((imp.dBio  * (1 + df)).toFixed(1)),
    delta_sustainability: sus,
    new_risk_level: sus < -15 ? 'critical' : sus < -8 ? 'high' : sus < -3 ? 'medium' : 'low',
    land_cleared_sqkm: parseFloat(imp.land.toFixed(2)),
    narrative: narratives[typeId] ?? 'Infrastructure impact assessed.',
  }
}

function normalizeInfrastructureType(type: InfrastructureType): InfrastructureType {
  if (type === 'buildings') return 'building'
  if (type === 'solar_panel') return 'solar_farm'
  return type
}

function readNumeric(details: Record<string, number | string | boolean>, keys: string[]): number | null {
  for (const key of keys) {
    const raw = details[key]
    if (typeof raw === 'number' && Number.isFinite(raw)) return raw
    if (typeof raw === 'string') {
      const parsed = Number(raw)
      if (Number.isFinite(parsed)) return parsed
    }
  }
  return null
}

function sanitizeRunDetails(details: Record<string, number | string | boolean>): Record<string, number | string> {
  const out: Record<string, number | string> = {}

  for (const [key, raw] of Object.entries(details)) {
    if (typeof raw === 'number') {
      if (Number.isFinite(raw)) out[key] = raw
      continue
    }

    if (typeof raw === 'boolean') {
      out[key] = raw ? 1 : 0
      continue
    }

    const trimmed = raw.trim()
    if (!trimmed) continue

    const compact = trimmed.replace(/,/g, '')
    const numericLike = /^-?\d+(\.\d+)?$/.test(compact)
    if (numericLike) {
      const parsed = Number(compact)
      if (Number.isFinite(parsed)) {
        out[key] = parsed
        continue
      }
    }

    // Keep only simple scalar strings to avoid backend parser issues from
    // injected punctuation-heavy fragments.
    if (trimmed.length <= 120 && /^[a-zA-Z0-9 _./%()-]+$/.test(trimmed)) {
      out[key] = trimmed
    }
  }

  return out
}

function isLikelyJsonParseBackendError(message: string): boolean {
  const m = message.toLowerCase()
  return (
    m.includes("expecting ',' delimiter") ||
    m.includes('json decode') ||
    m.includes('json parse') ||
    (m.includes('expecting') && m.includes('char'))
  )
}

function emailHandle(email?: string | null): string {
  if (!email) return ''
  const [handle] = email.split('@')
  return handle || email
}

type LocalInfraType = 'road' | 'highway' | 'bridge' | 'building' | 'airport' | 'solar_farm' | 'dam' | 'industrial'

function toLocalInfraType(type: InfrastructureType): LocalInfraType {
  const normalized = normalizeInfrastructureType(type)
  switch (normalized) {
    case 'road':
    case 'highway':
    case 'bridge':
    case 'building':
    case 'airport':
    case 'solar_farm':
    case 'dam':
    case 'industrial':
      return normalized
    default:
      return 'road'
  }
}

function inferInfrastructureTypeFromPrompt(prompt: string): LocalInfraType {
  const p = prompt.toLowerCase()
  if (/\b(airport|runway|terminal|apron)\b/.test(p)) return 'airport'
  if (/\b(bridge|overpass|viaduct)\b/.test(p)) return 'bridge'
  if (/\b(highway|expressway|motorway|freeway)\b/.test(p)) return 'highway'
  if (/\b(solar|photovoltaic|pv|panel)\b/.test(p)) return 'solar_farm'
  if (/\b(dam|reservoir|hydro)\b/.test(p)) return 'dam'
  if (/\b(factory|industrial|manufacturing|plant)\b/.test(p)) return 'industrial'
  if (/\b(building|tower|housing|complex|office)\b/.test(p)) return 'building'
  return 'road'
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, value))
}

function riskFromSustainabilityScore(score: number): RiskLevel {
  if (score >= 75) return 'low'
  if (score >= 55) return 'medium'
  if (score >= 35) return 'high'
  return 'critical'
}

function verdictFromScore(score: number): 'recommended' | 'conditional' | 'not_recommended' {
  if (score >= 70) return 'recommended'
  if (score >= 50) return 'conditional'
  return 'not_recommended'
}

function defaultDetailsForInfra(infra: LocalInfraType): Record<string, number> {
  const ct = CONSTRUCTION_TYPES.find(c => c.id === infra) ?? CONSTRUCTION_TYPES[0]
  return Object.fromEntries(ct.params.map(param => [param.key, param.defaultVal]))
}

function detailsToNumericParams(
  infra: LocalInfraType,
  details: Record<string, number | string | boolean>,
): Record<string, number> {
  const ct = CONSTRUCTION_TYPES.find(c => c.id === infra) ?? CONSTRUCTION_TYPES[0]
  const params: Record<string, number> = {}
  ct.params.forEach(param => {
    const raw = details[param.key]
    let parsed: number | null = null
    if (typeof raw === 'number') parsed = raw
    else if (typeof raw === 'boolean') parsed = raw ? 1 : 0
    else if (typeof raw === 'string') {
      const compact = raw.replace(/,/g, '')
      const n = Number(compact)
      if (Number.isFinite(n)) parsed = n
    }
    const fallback = param.defaultVal
    params[param.key] = Number.isFinite(parsed ?? NaN) ? Math.max(param.min, Math.min(param.max, parsed as number)) : fallback
  })
  return params
}

function buildLocalAiExplanation(zoneName: string, question: string): AIExplainResponse {
  const q = question.trim() || 'What are the main risks in this zone?'
  return {
    answer: `Analysis for ${zoneName}: the strongest gains usually come from lowering pollution, increasing tree cover, and phasing infrastructure with mitigation from day one.`,
    bullets: [
      'Start with low-disruption actions in year 1-2, then scale major works in phases.',
      'Pair any transport expansion with pollution controls and habitat buffers.',
      'Track sustainability, biodiversity, and temperature monthly to catch regressions early.',
    ],
    recommended_actions: [
      `Prioritize mitigation-first rollout for: ${q.slice(0, 72)}`,
      'Add green buffers and stormwater controls around new infrastructure.',
      'Set explicit emissions and biodiversity thresholds before project expansion.',
    ],
    tone: 'practical',
    audience: 'planner',
    mode: 'planning',
  }
}

function buildLocalSuggestionsAnalysis(
  zoneName: string,
  goal: string,
  initialMetrics: Record<string, number>,
  finalMetrics: Record<string, number>,
): SuggestImprovementsResponse {
  const toDelta = (key: string) => (finalMetrics[key] ?? 0) - (initialMetrics[key] ?? 0)
  const ds = toDelta('sustainability_score')
  const db = toDelta('biodiversity_score')
  const dp = -toDelta('pollution_level')
  const dt = -toDelta('temperature')

  return {
    analysis: [
      `Recommendations for ${zoneName}`,
      '',
      `Goal: ${goal}`,
      '',
      `Projected deltas: Sustainability ${ds >= 0 ? '+' : ''}${ds.toFixed(1)}, Biodiversity ${db >= 0 ? '+' : ''}${db.toFixed(1)}, Pollution reduction ${dp >= 0 ? '+' : ''}${dp.toFixed(1)}, Cooling ${dt >= 0 ? '+' : ''}${dt.toFixed(2)}°C.`,
      '',
      'Recommended sequence:',
      '1) Prioritize controls on pollution hotspots first.',
      '2) Allocate budget to habitat restoration near highest-traffic corridors.',
      '3) Gate expansion phases on sustainability checkpoints every quarter.',
    ].join('\n'),
  }
}

function buildLocalSimulationReport(
  zoneName: string,
  goal: string,
  initialMetrics: Record<string, number>,
  finalMetrics: Record<string, number>,
): SimulationReportResponse {
  const metricLine = (label: string, key: string, unit = '') => {
    const start = initialMetrics[key] ?? 0
    const end = finalMetrics[key] ?? 0
    const delta = end - start
    const sign = delta >= 0 ? '+' : ''
    return `${label}: ${start.toFixed(1)} → ${end.toFixed(1)} (${sign}${delta.toFixed(1)}${unit})`
  }

  return {
    report_text: [
      `Environmental report for ${zoneName}.`,
      `Goal evaluated: ${goal}.`,
      'This simulation summary is generated from current zone metrics and conservative adjustment rules.',
      metricLine('Sustainability', 'sustainability_score'),
      metricLine('Biodiversity', 'biodiversity_score'),
      metricLine('Pollution', 'pollution_level'),
      metricLine('Temperature', 'temperature', '°C'),
    ].join(' '),
    key_findings: [
      'The model projects outcome direction reliably for planning decisions.',
      'Mitigation-first sequencing improves projected sustainability stability.',
      'Monitoring pollution and biodiversity together reduces surprise regressions.',
    ],
    recommendations: [
      'Use phased implementation with stop/go checkpoints every quarter.',
      'Protect biodiversity buffers before scaling heavy infrastructure.',
      'Re-run analysis as project conditions change.',
    ],
  }
}

function assistantBaselineMetrics(world: WorldState | null): Record<string, number> {
  if (world?.zones?.length) {
    const avg = (pick: (z: WorldState['zones'][number]) => number) =>
      world.zones.reduce((sum, z) => sum + pick(z), 0) / world.zones.length

    return {
      tree_cover: avg(z => z.tree_cover),
      biodiversity_score: avg(z => z.biodiversity_score),
      pollution_level: avg(z => z.pollution_level),
      temperature: avg(z => z.temperature),
      ecosystem_health: avg(z => z.ecosystem_health),
      sustainability_score: avg(z => z.sustainability_score),
    }
  }

  return {
    tree_cover: 46,
    biodiversity_score: 52,
    pollution_level: 51,
    temperature: 19,
    ecosystem_health: 50,
    sustainability_score: 53,
  }
}

// Auto-fill build params from drawn geometry
function autoFillForBuild(params: BuildParam[], resolve: GeometryResolveResponse): Record<string, number> {
  const out: Record<string, number> = {}
  for (const p of params) {
    let val: number | null = null
    if (p.key === 'length_km'  && resolve.derived_length_m   != null) val = resolve.derived_length_m / 1000
    if (p.key === 'length_m'   && resolve.derived_length_m   != null) val = resolve.derived_length_m
    if (p.key === 'area_sqkm'  && resolve.derived_area_sq_m  != null) val = resolve.derived_area_sq_m / 1_000_000
    if (p.key === 'area_sqm'   && resolve.derived_area_sq_m  != null) val = resolve.derived_area_sq_m
    if (val != null) {
      val = parseFloat(val.toFixed(2))
      if (val >= p.min && val <= p.max) out[p.key] = val
    }
  }
  return out
}

// ── Cesium-based geometry helpers (pure frontend, no backend call) ─────────────

function computeLineLengthM(points: GeometryPoint[]): number {
  if (points.length < 2) return 0
  let total = 0
  for (let i = 0; i < points.length - 1; i++) {
    const a = Cesium.Cartographic.fromDegrees(points[i].longitude, points[i].latitude)
    const b = Cesium.Cartographic.fromDegrees(points[i + 1].longitude, points[i + 1].latitude)
    total += new Cesium.EllipsoidGeodesic(a, b).surfaceDistance
  }
  return total
}

function computePolygonAreaSqM(points: GeometryPoint[]): number {
  if (points.length < 3) return 0
  // Spherical excess formula (accurate for any polygon on WGS-84)
  const R = 6_371_000
  let area = 0
  const n = points.length
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const lat1 = Cesium.Math.toRadians(points[i].latitude)
    const lat2 = Cesium.Math.toRadians(points[j].latitude)
    const dLon = Cesium.Math.toRadians(points[j].longitude - points[i].longitude)
    area += dLon * (2 + Math.sin(lat1) + Math.sin(lat2))
  }
  return Math.abs(area * R * R / 2)
}

function computeLocalGeometry(points: GeometryPoint[], tool: 'line' | 'polygon'): GeometryResolveResponse | null {
  if (tool === 'line' && points.length >= 2) {
    const m = computeLineLengthM(points)
    return {
      derived_length_m: parseFloat(m.toFixed(1)),
      summary: `${(m / 1000).toFixed(2)} km route · ${points.length} waypoints`,
    }
  }
  if (tool === 'polygon' && points.length >= 3) {
    const sqM   = computePolygonAreaSqM(points)
    const acres = sqM / 4_046.86
    return {
      derived_area_sq_m:       parseFloat(sqM.toFixed(1)),
      derived_footprint_acres: parseFloat(acres.toFixed(2)),
      summary: `${acres.toFixed(1)} acres · ${points.length} vertices`,
    }
  }
  return null
}


// Auto-generate synthetic globe points from slider params + zone centre
function autoGeneratePoints(
  params: Record<string, number>,
  center: [number, number],
  tool: 'line' | 'polygon',
): GeometryPoint[] {
  const [lon, lat] = center
  const latDegPerM = 1 / 111_320
  const lonDegPerM = 1 / (111_320 * Math.cos((lat * Math.PI) / 180))

  if (tool === 'line') {
    const lengthM = params.length_km != null ? params.length_km * 1_000
                  : params.length_m  != null ? params.length_m
                  : 50_000
    const half = (lengthM / 2) * lonDegPerM
    return [
      { longitude: lon - half, latitude: lat },
      { longitude: lon + half, latitude: lat },
    ]
  }

  const areaSqM = params.area_sqkm != null ? params.area_sqkm * 1_000_000
                : params.area_sqm  != null ? params.area_sqm
                : 1_000_000
  const side    = Math.sqrt(areaSqM)
  const hLat    = (side / 2) * latDegPerM
  const hLon    = (side / 2) * lonDegPerM
  return [
    { longitude: lon - hLon, latitude: lat - hLat },
    { longitude: lon + hLon, latitude: lat - hLat },
    { longitude: lon + hLon, latitude: lat + hLat },
    { longitude: lon - hLon, latitude: lat + hLat },
  ]
}

// ── Zone overlay helpers ──────────────────────────────────────────────────────

function overlayColorFromDeltas(deltaSus: number, deltaBio: number, deltaTemp: number): { color: Cesium.Color; alpha: number } {
  if (deltaSus >= 6)  return { color: Cesium.Color.fromCssColorString('#22c55e'), alpha: 0.32 }
  if (deltaSus > 0)   return { color: Cesium.Color.fromCssColorString('#86efac'), alpha: 0.22 }
  if (deltaTemp > 0.8) return { color: Cesium.Color.fromCssColorString('#f97316'), alpha: 0.30 }
  if (deltaBio < -4)  return { color: Cesium.Color.fromCssColorString('#92400e'), alpha: 0.28 }
  return { color: Cesium.Color.fromCssColorString('#ef4444'), alpha: 0.24 }
}

// ── Reusable sub-components ───────────────────────────────────────────────────

function StatBar({ label, value, max = 100, color = '#38c8e0', invert = false }: {
  label: string; value: number; max?: number; color?: string; invert?: boolean
}) {
  const pct = Math.round((invert ? (max - value) : value) / max * 100)
  return (
    <div style={{ marginBottom: '10px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
        <span style={{ fontSize: '0.65rem', color: 'rgba(144,224,239,0.65)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>{label}</span>
        <span style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.75)', fontWeight: 600 }}>{value.toFixed(1)}</span>
      </div>
      <div style={{ height: '3px', borderRadius: '2px', background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
        <motion.div
          initial={{ width: 0 }} animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: [0.25, 0.46, 0.45, 0.94] }}
          style={{ height: '100%', borderRadius: '2px', background: color }}
        />
      </div>
    </div>
  )
}

function GlassPanel({ style, className, children }: { style?: React.CSSProperties; className?: string; children: React.ReactNode }) {
  return (
    <div className={className} style={{
      background: 'rgba(4, 28, 45, 0.72)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
      border: '1px solid rgba(144,224,239,0.12)', borderRadius: '14px', ...style,
    }}>{children}</div>
  )
}

function RiskBadge({ level }: { level: string }) {
  const rl = level as RiskLevel
  const colors: Record<string, string> = { low: 'rgba(52,211,153,0.18)', medium: 'rgba(251,191,36,0.18)', high: 'rgba(248,113,113,0.18)', critical: 'rgba(232,121,249,0.18)' }
  const text:   Record<string, string> = { low: '#34d399', medium: '#fbbf24', high: '#f87171', critical: '#e879f9' }
  return (
    <span style={{
      display: 'inline-block', padding: '2px 10px', borderRadius: '999px',
      background: colors[rl] ?? colors.medium, color: text[rl] ?? text.medium,
      fontSize: '0.60rem', fontWeight: 700, letterSpacing: '0.10em', textTransform: 'uppercase',
    }}>
      {RISK_LABEL[rl] ?? level}
    </span>
  )
}


// ── Find the world zone whose centroid is closest to a lat/lon ───────────────
function findNearestZoneId(lat: number, lon: number, zoneIds: string[]): string | null {
  let bestId:   string | null = null
  let bestDist  = Infinity
  for (const id of zoneIds) {
    const geo = ZONE_GEO[id]
    if (!geo) continue
    const dLat = lat - geo[1]
    const dLon = lon - geo[0]
    const dist = dLat * dLat + dLon * dLon
    if (dist < bestDist) { bestDist = dist; bestId = id }
  }
  return bestId
}

// ── Search altitude: zoom distance keyed on Nominatim type/class ─────────────
function resolveSearchAltitude(type: string, cls: string): number {
  // Tiny landmarks — statues, museums, parks, cafes, etc.
  if (cls === 'tourism' || cls === 'historic')         return 1_500
  if (cls === 'amenity')                               return 1_200
  if (cls === 'leisure' || type === 'park')            return 3_500

  // Neighbourhoods & suburbs
  if (type === 'suburb' || type === 'neighbourhood' || type === 'quarter') return 15_000

  // Towns & villages
  if (type === 'village' || type === 'hamlet')         return 25_000
  if (type === 'town')                                 return 55_000

  // Cities
  if (type === 'city')                                 return 120_000

  // States, provinces, regions
  if (type === 'state' || type === 'region' || type === 'county') return 800_000

  // Countries
  if (type === 'country')                              return 4_000_000
  if (cls === 'boundary' && type === 'administrative') return 2_500_000

  // Large natural features
  if (type === 'sea' || type === 'ocean' || type === 'bay') return 2_000_000
  if (type === 'river' || cls === 'waterway')          return 400_000
  if (type === 'peak' || type === 'volcano')           return 30_000
  if (cls === 'natural')                               return 250_000

  // Default — continent-scale
  return 1_200_000
}

// ── Main component ────────────────────────────────────────────────────────────

export default function DashboardPage({ onBack }: { onBack: () => void }) {
  const { accessToken: authToken, isAuthReady, signInWithPassword, signOut, signUpWithPassword, user: sessionUser } = useAuth()
  const { isMobile } = useViewport()
  const containerRef = useRef<HTMLDivElement>(null)
  const viewerRef    = useRef<Cesium.Viewer | null>(null)
  const entityMapRef = useRef<Record<string, Cesium.Entity>>({})
  const overlayRef   = useRef<Cesium.Entity[]>([])
  const infraRef     = useRef<Cesium.Entity[]>([])

  // ── Searched location (from top-bar LocationSearch) ──────────────────────
  const [searchedLocation, setSearchedLocation] = useState<{ label: string; lat: number; lon: number } | null>(null)
  const searchedLocationRef = useRef<{ lat: number; lon: number } | null>(null)

  // ── Draw-on-map refs (stable across renders, no stale closure in Cesium callbacks) ──
  const drawModeRef       = useRef(false)
  const drawPointsRef     = useRef<GeometryPoint[]>([])
  const drawEntitiesRef   = useRef<Cesium.Entity[]>([])
  const drawLineRef       = useRef<Cesium.Entity | null>(null)
  const drawPolygonRef    = useRef<Cesium.Entity | null>(null)
  const drawToolRef       = useRef<'line' | 'polygon'>('line')

  // ── Core state ─────────────────────────────────────────────────────────────
  const [world,        setWorld]        = useState<WorldState | null>(null)
  const [selectedZone, setSelectedZone] = useState<ZoneDetailResponse | null>(null)
  const [applyResult,  setApplyResult]  = useState<ApplyActionResponse | null>(null)
  const [loading,      setLoading]      = useState(true)
  const [error,        setError]        = useState<string | null>(null)
  const [activeTab,    setActiveTab]    = useState<'metrics' | 'build' | 'result' | 'ai'>('metrics')

  // ── Auth state ────────────────────────────────────────────────────────────
  const [authUser,       setAuthUser]       = useState<AuthUser | null>(null)
  const [showSignIn,     setShowSignIn]     = useState(false)
  const [authMode,       setAuthMode]       = useState<'sign_in' | 'sign_up'>('sign_in')
  const [authEmail,      setAuthEmail]      = useState('')
  const [authPassword,   setAuthPassword]   = useState('')
  const [authLoading,    setAuthLoading]    = useState(false)
  const [authError,      setAuthError]      = useState<string | null>(null)
  const [authNotice,     setAuthNotice]     = useState<string | null>(null)

  // ── AI state ──────────────────────────────────────────────────────────────
  const [aiQuestion,     setAiQuestion]     = useState('')
  const [aiExplanation,  setAiExplanation]  = useState<AIExplainResponse | null>(null)
  const [aiSuggestions,  setAiSuggestions]  = useState<SuggestImprovementsResponse | null>(null)
  const [aiReport,       setAiReport]       = useState<SimulationReportResponse | null>(null)
  const [aiLoading,      setAiLoading]      = useState(false)
  const [aiError,        setAiError]        = useState<string | null>(null)
  const [aiAssistantOpen,setAiAssistantOpen] = useState(false)
  const [mobileWorldPanelOpen, setMobileWorldPanelOpen] = useState(false)
  const [mobileZonePanelOpen, setMobileZonePanelOpen] = useState(false)

  // ── AI Plan Builder state (Flow 1 — RAG + Gemini) ─────────────────────────
  const [planPrompt,       setPlanPrompt]       = useState('')
  const [planDraft,        setPlanDraft]        = useState<TextDraftResponse | null>(null)
  const [planMissingValues,setPlanMissingValues] = useState<Record<string, string>>({})
  const [planMitigation,   setPlanMitigation]   = useState<MitigationCommitment>('medium')
  const [planResult,       setPlanResult]       = useState<TextRunResponse | null>(null)
  const [planLoading,      setPlanLoading]      = useState(false)
  const [planError,        setPlanError]        = useState<string | null>(null)
  const aiSuggestPinsRef = useRef<string[]>([])

  // ── Build / infrastructure state ──────────────────────────────────────────
  const [activeBuildType, setActiveBuildType] = useState(CONSTRUCTION_TYPES[0].id)
  const [buildParams,     setBuildParams]     = useState<Record<string, number>>(
    () => Object.fromEntries(CONSTRUCTION_TYPES[0].params.map(p => [p.key, p.defaultVal]))
  )
  const [buildDuration,   setBuildDuration]   = useState(10)
  const [isBuilding,      setIsBuilding]      = useState(false)
  const [buildResult,     setBuildResult]     = useState<BuildResult | null>(null)

  // ── Draw-on-map state ──────────────────────────────────────────────────────
  const [drawPhase,     setDrawPhase]     = useState<DrawPhase>('idle')
  const [drawPoints,    setDrawPoints]    = useState<GeometryPoint[]>([])
  const [drawTool,      setDrawTool]      = useState<'line' | 'polygon'>('line')
  const [resolveResult, setResolveResult] = useState<GeometryResolveResponse | null>(null)
  // derived — used by cursor style + HUD visibility
  const drawMode = drawPhase === 'placing'

  useEffect(() => {
    if (activeTab === 'ai') setActiveTab('metrics')
  }, [activeTab])

  useEffect(() => {
    if (!isMobile) {
      setMobileWorldPanelOpen(false)
      setMobileZonePanelOpen(false)
    }
  }, [isMobile])

  useEffect(() => {
    if (isMobile && selectedZone) setMobileZonePanelOpen(true)
  }, [isMobile, selectedZone])

  // ── Validate stored auth token on mount ───────────────────────────────────
  useEffect(() => {
    if (!authToken) {
      setAuthUser(null)
      return
    }

    getAuthMe(authToken)
      .then(u => setAuthUser(u))
      .catch(() => setAuthUser(null))
  }, [authToken])

  // ── Load world ─────────────────────────────────────────────────────────────
  const loadWorld = useCallback(async () => {
    try {
      setLoading(true); setError(null)
      const w = await getWorld()
      setWorld(w)
    } catch {
      setError('Could not reach Earth Twin API.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadWorld() }, [loadWorld])




  // ── Cesium setup ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!containerRef.current || viewerRef.current) return
    if (CESIUM_ION_TOKEN) Cesium.Ion.defaultAccessToken = CESIUM_ION_TOKEN

    const viewer = new Cesium.Viewer(containerRef.current, {
      baseLayer: false, baseLayerPicker: false, geocoder: false, homeButton: false,
      sceneModePicker: false, navigationHelpButton: false, animation: false,
      timeline: false, fullscreenButton: false, infoBox: false, selectionIndicator: false,
      creditContainer: Object.assign(document.createElement('div'), {}),
    })

    if (CESIUM_ION_TOKEN) {
      viewer.imageryLayers.add(Cesium.ImageryLayer.fromProviderAsync(Cesium.IonImageryProvider.fromAssetId(2), {}))
      Cesium.createWorldTerrainAsync({ requestWaterMask: true, requestVertexNormals: true })
        .then(t => { if (!viewer.isDestroyed()) viewer.terrainProvider = t })
      Cesium.Cesium3DTileset.fromIonAssetId(96188).then(b => {
        if (viewer.isDestroyed()) return
        b.style = new Cesium.Cesium3DTileStyle({ color: "color('#a8d8f0', 0.72)" })
        viewer.scene.primitives.add(b)
      })
    } else {
      viewer.imageryLayers.add(Cesium.ImageryLayer.fromProviderAsync(
        Cesium.ArcGisMapServerImageryProvider.fromUrl('https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer'), {}
      ))
    }

    const { scene, camera } = viewer
    scene.globe.enableLighting = true
    scene.globe.showGroundAtmosphere = true
    scene.globe.depthTestAgainstTerrain = false
    scene.globe.baseColor = Cesium.Color.fromCssColorString('#0d1f2d')
    scene.backgroundColor = Cesium.Color.BLACK
    if (scene.skyAtmosphere) scene.skyAtmosphere.show = true
    if (scene.sun) scene.sun.show = true

    camera.setView({
      destination: Cesium.Cartesian3.fromDegrees(20.0, 15.0, 19_000_000),
      orientation: { heading: 0, pitch: Cesium.Math.toRadians(-90), roll: 0 },
    })

    viewerRef.current = viewer
    return () => { if (viewerRef.current && !viewerRef.current.isDestroyed()) { viewerRef.current.destroy(); viewerRef.current = null } }
  }, [])

  // ── Draw zone markers ──────────────────────────────────────────────────────
  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer || !world) return
    Object.values(entityMapRef.current).forEach(e => viewer.entities.remove(e))
    entityMapRef.current = {}

    world.zones.forEach(zone => {
      const geo = ZONE_GEO[zone.zone_id]
      if (!geo) return
      const [lon, lat] = geo
      const color = RISK_COLOR[zone.risk_level] ?? RISK_COLOR.medium

      entityMapRef.current[zone.zone_id] = viewer.entities.add({
        position: Cesium.Cartesian3.fromDegrees(lon, lat, 50_000),
        label: {
          text: zone.name, font: '11px Inter, sans-serif',
          fillColor: Cesium.Color.WHITE.withAlpha(0.85),
          outlineColor: Cesium.Color.BLACK.withAlpha(0.5), outlineWidth: 2,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          pixelOffset: new Cesium.Cartesian2(0, -22),
          translucencyByDistance: new Cesium.NearFarScalar(500_000, 1, 8_000_000, 0),
        },
        point: {
          pixelSize: 14, color: color.withAlpha(0.90),
          outlineColor: Cesium.Color.WHITE.withAlpha(0.25), outlineWidth: 2,
          scaleByDistance: new Cesium.NearFarScalar(500_000, 1.4, 10_000_000, 0.7),
        },
        ellipse: {
          semiMajorAxis: 120_000, semiMinorAxis: 120_000,
          material: color.withAlpha(0.12),
          outline: true, outlineColor: color.withAlpha(0.40), outlineWidth: 1.5,
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        },
      })
    })

    const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)
    handler.setInputAction((click: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {

      // ── Draw mode: capture globe lat/lon ────────────────────────────────
      if (drawModeRef.current) {
        const ray = viewer.camera.getPickRay(click.position)
        if (!ray) return
        const cartesian = viewer.scene.globe.pick(ray, viewer.scene)
        if (!cartesian) return
        const carto = Cesium.Ellipsoid.WGS84.cartesianToCartographic(cartesian)
        const lat = Cesium.Math.toDegrees(carto.latitude)
        const lon = Cesium.Math.toDegrees(carto.longitude)

        // Point entity
        const ptNum = drawPointsRef.current.length + 1
        const dot = viewer.entities.add({
          position: Cesium.Cartesian3.fromDegrees(lon, lat, 0),
          point: {
            pixelSize: 14,
            color: Cesium.Color.fromCssColorString('#fbbf24').withAlpha(0.96),
            outlineColor: Cesium.Color.WHITE.withAlpha(0.75), outlineWidth: 2,
            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
          },
          label: {
            text: String(ptNum), font: 'bold 11px Inter, sans-serif',
            fillColor: Cesium.Color.WHITE,
            outlineColor: Cesium.Color.BLACK.withAlpha(0.55), outlineWidth: 2,
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            pixelOffset: new Cesium.Cartesian2(16, 0),
            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
          },
        })
        drawEntitiesRef.current.push(dot)
        drawPointsRef.current = [...drawPointsRef.current, { latitude: lat, longitude: lon }]

        // Remove old line / polygon preview
        if (drawLineRef.current)    { viewer.entities.remove(drawLineRef.current);    drawLineRef.current    = null }
        if (drawPolygonRef.current) { viewer.entities.remove(drawPolygonRef.current); drawPolygonRef.current = null }

        const pts = drawPointsRef.current
        const pos = pts.map(p => Cesium.Cartesian3.fromDegrees(p.longitude, p.latitude))
        const amber = Cesium.Color.fromCssColorString('#fbbf24')

        if (pts.length >= 2) {
          if (drawToolRef.current === 'line') {
            drawLineRef.current = viewer.entities.add({ polyline: {
              positions: pos, width: 3, clampToGround: true,
              material: new Cesium.PolylineDashMaterialProperty({ color: amber.withAlpha(0.88), dashLength: 22 }),
            }})
          } else if (pts.length >= 3) {
            drawPolygonRef.current = viewer.entities.add({ polygon: {
              hierarchy: new Cesium.PolygonHierarchy(pos),
              material: amber.withAlpha(0.16), outline: true,
              outlineColor: amber.withAlpha(0.88), height: 0,
            }})
          } else {
            drawLineRef.current = viewer.entities.add({ polyline: {
              positions: pos, width: 2, clampToGround: true,
              material: new Cesium.PolylineDashMaterialProperty({ color: amber.withAlpha(0.55), dashLength: 16 }),
            }})
          }
        }

        setDrawPoints([...drawPointsRef.current])
        const geo = computeLocalGeometry(drawPointsRef.current, drawToolRef.current)
        if (geo) setResolveResult(geo)
        return
      }

      // ── Normal: zone entity click ────────────────────────────────────────
      const picked = viewer.scene.pick(click.position)
      if (!Cesium.defined(picked) || !picked.id) return
      const entity = picked.id as Cesium.Entity
      const zoneId = Object.entries(entityMapRef.current).find(([, e]) => e === entity)?.[0]
      if (zoneId) {
        // Manual globe click — clear searched location so builds use zone centroid
        setSearchedLocation(null)
        searchedLocationRef.current = null
        handleZoneSelect(zoneId)
      }
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK)

    return () => handler.destroy()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world])

  // ── Overlay helpers ────────────────────────────────────────────────────────
  const clearOverlay = useCallback(() => {
    const viewer = viewerRef.current; if (!viewer) return
    overlayRef.current.forEach(e => viewer.entities.remove(e)); overlayRef.current = []
  }, [])

  const addZoneOverlay = useCallback((zoneId: string, deltaSus: number, deltaBio: number, deltaTemp: number) => {
    const viewer = viewerRef.current; const geo = ZONE_GEO[zoneId]
    if (!viewer || !geo) return
    clearOverlay()
    const [lon, lat] = geo
    const size = 1_800_000
    const { color, alpha } = overlayColorFromDeltas(deltaSus, deltaBio, deltaTemp)
    const t0 = Date.now()
    const dur = 1800

    overlayRef.current = [
      viewer.entities.add({ position: Cesium.Cartesian3.fromDegrees(lon, lat), ellipse: { semiMajorAxis: size, semiMinorAxis: size * 0.80,
        material: new Cesium.ColorMaterialProperty(new Cesium.CallbackProperty(() => { const t = Math.min(1,(Date.now()-t0)/dur); const e=t<.5?2*t*t:-1+(4-2*t)*t; return color.withAlpha(e*alpha) }, false)),
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND, zIndex: 1 } }),
      viewer.entities.add({ position: Cesium.Cartesian3.fromDegrees(lon, lat), ellipse: { semiMajorAxis: size*1.45, semiMinorAxis: size*1.20,
        material: new Cesium.ColorMaterialProperty(new Cesium.CallbackProperty(() => { const t = Math.min(1,(Date.now()-t0)/dur); const e=t<.5?2*t*t:-1+(4-2*t)*t; return color.withAlpha(e*alpha*0.30) }, false)),
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND, zIndex: 0 } }),
    ]
  }, [clearOverlay])

  const clearInfrastructure = useCallback(() => {
    const viewer = viewerRef.current; if (!viewer) return
    infraRef.current.forEach(e => viewer.entities.remove(e)); infraRef.current = []
  }, [])

  // ── Draw-on-map helpers ────────────────────────────────────────────────────

  // Clear all drawn entities from the globe (shared by cancel / redraw)
  const clearDrawEntities = useCallback(() => {
    const viewer = viewerRef.current
    if (viewer) {
      drawEntitiesRef.current.forEach(e => viewer.entities.remove(e))
      if (drawLineRef.current)    { viewer.entities.remove(drawLineRef.current);    drawLineRef.current    = null }
      if (drawPolygonRef.current) { viewer.entities.remove(drawPolygonRef.current); drawPolygonRef.current = null }
    }
    drawEntitiesRef.current = []; drawPointsRef.current = []; setDrawPoints([])
  }, [])

  // Cancel entirely — wipe geometry, return to idle
  const cancelDraw = useCallback(() => {
    clearDrawEntities()
    drawModeRef.current = false; setDrawPhase('idle'); setResolveResult(null)
  }, [clearDrawEntities])

  // Lock geometry, auto-fill sliders from drawn shape, return to idle
  const finishDraw = useCallback(() => {
    drawModeRef.current = false
    setDrawPhase('idle')
    if (resolveResult) {
      const ct = CONSTRUCTION_TYPES.find(c => c.id === activeBuildType)
      if (ct) {
        const updates = autoFillForBuild(ct.params, resolveResult)
        if (Object.keys(updates).length > 0)
          setBuildParams(prev => ({ ...prev, ...updates }))
      }
    }
  }, [resolveResult, activeBuildType])

  const undoLastPoint = useCallback(() => {
    const viewer = viewerRef.current
    if (!viewer || drawEntitiesRef.current.length === 0) return
    const last = drawEntitiesRef.current.pop(); if (last) viewer.entities.remove(last)
    if (drawLineRef.current)    { viewer.entities.remove(drawLineRef.current);    drawLineRef.current    = null }
    if (drawPolygonRef.current) { viewer.entities.remove(drawPolygonRef.current); drawPolygonRef.current = null }
    drawPointsRef.current = drawPointsRef.current.slice(0, -1)
    const pts = drawPointsRef.current
    const pos = pts.map(p => Cesium.Cartesian3.fromDegrees(p.longitude, p.latitude))
    if (pts.length >= 2) {
      if (drawToolRef.current === 'line') {
        drawLineRef.current = viewer.entities.add({ polyline: { positions: pos, width: 3, clampToGround: true,
          material: new Cesium.PolylineDashMaterialProperty({ color: Cesium.Color.fromCssColorString('#fbbf24').withAlpha(0.85), dashLength: 20 }) } })
      } else if (pts.length >= 3) {
        drawPolygonRef.current = viewer.entities.add({ polygon: { hierarchy: new Cesium.PolygonHierarchy(pos),
          material: Cesium.Color.fromCssColorString('#fbbf24').withAlpha(0.15), outline: true,
          outlineColor: Cesium.Color.fromCssColorString('#fbbf24').withAlpha(0.85), height: 0 } })
      }
    }
    setDrawPoints([...drawPointsRef.current])
    setResolveResult(computeLocalGeometry(drawPointsRef.current, drawToolRef.current))
  }, [])

  const startDraw = useCallback(() => {
    const ct = CONSTRUCTION_TYPES.find(c => c.id === activeBuildType)
    const tool: 'line' | 'polygon' = ct?.map_tool === 'polygon' ? 'polygon' : 'line'
    drawToolRef.current = tool; setDrawTool(tool)
    drawModeRef.current = true; setDrawPhase('placing'); setResolveResult(null)
    const viewer = viewerRef.current
    if (viewer) {
      const sl = searchedLocationRef.current
      const geo: [number, number] = sl
        ? [sl.lon, sl.lat]
        : selectedZone ? (ZONE_GEO[selectedZone.zone.zone_id] ?? ILLINOIS_CENTER) : ILLINOIS_CENTER
      // City-level altitude when at a searched location; continent altitude otherwise
      const alt = sl ? 50_000 : 400_000
      viewer.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(geo[0], geo[1], alt),
        orientation: { heading: 0, pitch: Cesium.Math.toRadians(-90), roll: 0 }, duration: 2.0,
      })
    }
  }, [activeBuildType, selectedZone])

  // ── Build simulation (always works — uses local mock, no backend required) ──
  const handleBuild = useCallback(async () => {
    setIsBuilding(true); setBuildResult(null)

    // Capture drawn geometry BEFORE cancelDraw wipes preview entities
    const drawnPts = [...drawPointsRef.current]

    await new Promise(r => setTimeout(r, 700))
    const br = computeMockBuildResult(activeBuildType, buildParams, buildDuration)
    setBuildResult(br)
    cancelDraw()

    const viewer   = viewerRef.current
    const ct       = CONSTRUCTION_TYPES.find(c => c.id === activeBuildType)
    const inferredTool: 'line' | 'polygon' = ct?.map_tool === 'polygon' ? 'polygon' : 'line'
    const minPts   = inferredTool === 'line' ? 2 : 3

    // Use drawn points if available; otherwise auto-generate from slider values
    const sl = searchedLocationRef.current
    const zoneCenter: [number, number] = sl
      ? [sl.lon, sl.lat]
      : selectedZone ? (ZONE_GEO[selectedZone.zone.zone_id] ?? ILLINOIS_CENTER) : ILLINOIS_CENTER
    const pts = drawnPts.length >= minPts
      ? drawnPts
      : autoGeneratePoints(buildParams, zoneCenter, inferredTool)

    const hasDrawnGeometry = pts.length >= minPts

    // Render permanent infrastructure on the globe
    if (viewer && hasDrawnGeometry) {
      clearInfrastructure()
      const positions = pts.map(p => Cesium.Cartesian3.fromDegrees(p.longitude, p.latitude))

      if (inferredTool === 'line' && activeBuildType === 'bridge') {
        // ── Bridge: deck + parallel rails + tower markers ──────────────────
        const p0 = pts[0], p1 = pts[pts.length - 1]
        const dx = p1.longitude - p0.longitude
        const dy = p1.latitude  - p0.latitude
        const mag = Math.sqrt(dx * dx + dy * dy) || 1
        // Perpendicular offset (~180 m in degrees at equator)
        const ox = (-dy / mag) * 0.0016
        const oy = ( dx / mag) * 0.0016
        const mid = { longitude: (p0.longitude + p1.longitude) / 2, latitude: (p0.latitude + p1.latitude) / 2 }

        // Main deck — wide white span
        infraRef.current.push(viewer.entities.add({
          polyline: { positions, width: 9, clampToGround: true, material: Cesium.Color.fromCssColorString('#e2e8f0').withAlpha(0.96) },
        }))
        // Left rail
        infraRef.current.push(viewer.entities.add({
          polyline: { positions: pts.map(p => Cesium.Cartesian3.fromDegrees(p.longitude + ox, p.latitude + oy)),
            width: 2.5, clampToGround: true, material: Cesium.Color.fromCssColorString('#a78bfa').withAlpha(0.85) },
        }))
        // Right rail
        infraRef.current.push(viewer.entities.add({
          polyline: { positions: pts.map(p => Cesium.Cartesian3.fromDegrees(p.longitude - ox, p.latitude - oy)),
            width: 2.5, clampToGround: true, material: Cesium.Color.fromCssColorString('#a78bfa').withAlpha(0.85) },
        }))
        // Tower markers — start, mid, end
        for (const tp of [p0, mid, p1]) {
          infraRef.current.push(viewer.entities.add({
            position: Cesium.Cartesian3.fromDegrees(tp.longitude, tp.latitude),
            point: {
              pixelSize: 14, color: Cesium.Color.fromCssColorString('#a78bfa').withAlpha(0.95),
              outlineColor: Cesium.Color.WHITE.withAlpha(0.80), outlineWidth: 2,
              heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
              disableDepthTestDistance: Number.POSITIVE_INFINITY,
            },
          }))
        }
        // Suspension cables — from each tower to deck endpoints
        for (const tower of [p0, mid, p1]) {
          for (const end of [p0, p1]) {
            if (tower === end) continue
            infraRef.current.push(viewer.entities.add({
              polyline: {
                positions: [
                  Cesium.Cartesian3.fromDegrees(tower.longitude, tower.latitude),
                  Cesium.Cartesian3.fromDegrees(end.longitude,   end.latitude),
                ],
                width: 1.2, clampToGround: true,
                material: Cesium.Color.fromCssColorString('#a78bfa').withAlpha(0.35),
              },
            }))
          }
        }
      } else if (activeBuildType === 'road') {
        // ── Road: asphalt fill + white edge lines + yellow center dashes ───
        const p0 = pts[0], p1 = pts[pts.length - 1]
        const dx = p1.longitude - p0.longitude, dy = p1.latitude - p0.latitude
        const mag = Math.sqrt(dx * dx + dy * dy) || 1
        const ox = (-dy / mag) * 0.0007, oy = (dx / mag) * 0.0007
        infraRef.current.push(viewer.entities.add({ polyline: { positions, width: 7, clampToGround: true, material: Cesium.Color.fromCssColorString('#475569').withAlpha(0.92) } }))
        for (const s of [1, -1]) {
          infraRef.current.push(viewer.entities.add({ polyline: { positions: pts.map(p => Cesium.Cartesian3.fromDegrees(p.longitude + ox * s, p.latitude + oy * s)), width: 1.8, clampToGround: true, material: Cesium.Color.WHITE.withAlpha(0.75) } }))
        }
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1]
          for (let d = 0; d < 8; d++) {
            const t0 = d / 8, t1 = (d + 0.45) / 8
            infraRef.current.push(viewer.entities.add({ polyline: { positions: [
              Cesium.Cartesian3.fromDegrees(a.longitude + (b.longitude - a.longitude) * t0, a.latitude + (b.latitude - a.latitude) * t0),
              Cesium.Cartesian3.fromDegrees(a.longitude + (b.longitude - a.longitude) * t1, a.latitude + (b.latitude - a.latitude) * t1),
            ], width: 1.5, clampToGround: true, material: Cesium.Color.fromCssColorString('#fbbf24').withAlpha(0.80) } }))
          }
        }

      } else if (activeBuildType === 'highway') {
        // ── Highway: wide dark fill + orange edges + white lane dividers ───
        const p0 = pts[0], p1 = pts[pts.length - 1]
        const dx = p1.longitude - p0.longitude, dy = p1.latitude - p0.latitude
        const mag = Math.sqrt(dx * dx + dy * dy) || 1
        const ox = (-dy / mag), oy = (dx / mag)
        infraRef.current.push(viewer.entities.add({ polyline: { positions, width: 16, clampToGround: true, material: Cesium.Color.fromCssColorString('#292524').withAlpha(0.90) } }))
        for (const s of [1, -1]) {
          infraRef.current.push(viewer.entities.add({ polyline: { positions: pts.map(p => Cesium.Cartesian3.fromDegrees(p.longitude + ox * 0.0022 * s, p.latitude + oy * 0.0022 * s)), width: 2.5, clampToGround: true, material: Cesium.Color.fromCssColorString('#f97316').withAlpha(0.92) } }))
          infraRef.current.push(viewer.entities.add({ polyline: { positions: pts.map(p => Cesium.Cartesian3.fromDegrees(p.longitude + ox * 0.0008 * s, p.latitude + oy * 0.0008 * s)), width: 1.2, clampToGround: true, material: new Cesium.PolylineDashMaterialProperty({ color: Cesium.Color.WHITE.withAlpha(0.55), dashLength: 24 }) } }))
        }
        infraRef.current.push(viewer.entities.add({ polyline: { positions, width: 2, clampToGround: true, material: Cesium.Color.fromCssColorString('#fbbf24').withAlpha(0.85) } }))

      } else if (activeBuildType === 'building') {
        // ── Building: blue filled polygon + window grid ─────────────────────
        const lons = pts.map(p => p.longitude), lats = pts.map(p => p.latitude)
        const [minLon, maxLon] = [Math.min(...lons), Math.max(...lons)]
        const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)]
        const [spanLon, spanLat] = [maxLon - minLon, maxLat - minLat]
        infraRef.current.push(viewer.entities.add({ polygon: { hierarchy: new Cesium.PolygonHierarchy(positions), material: Cesium.Color.fromCssColorString('#1e3a5f').withAlpha(0.80), outline: true, outlineColor: Cesium.Color.fromCssColorString('#60a5fa').withAlpha(0.95), outlineWidth: 2.5, height: 0 } }))
        for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
          infraRef.current.push(viewer.entities.add({ position: Cesium.Cartesian3.fromDegrees(minLon + spanLon / 5 * (c + 1), minLat + spanLat / 5 * (r + 1)), point: { pixelSize: 4, color: Cesium.Color.fromCssColorString('#93c5fd').withAlpha(0.85), heightReference: Cesium.HeightReference.CLAMP_TO_GROUND, disableDepthTestDistance: Number.POSITIVE_INFINITY } }))
        }

      } else if (activeBuildType === 'dam') {
        // ── Dam: blue reservoir + thick concrete wall + ripple lines ────────
        const lons = pts.map(p => p.longitude), lats = pts.map(p => p.latitude)
        const [minLon, maxLon] = [Math.min(...lons), Math.max(...lons)]
        const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)]
        const [spanLon, spanLat] = [maxLon - minLon, maxLat - minLat]
        infraRef.current.push(viewer.entities.add({ polygon: { hierarchy: new Cesium.PolygonHierarchy(positions), material: Cesium.Color.fromCssColorString('#0c4a6e').withAlpha(0.55), outline: true, outlineColor: Cesium.Color.fromCssColorString('#7dd3fc').withAlpha(0.60), outlineWidth: 1.5, height: 0 } }))
        infraRef.current.push(viewer.entities.add({ polyline: { positions: [Cesium.Cartesian3.fromDegrees(minLon, maxLat), Cesium.Cartesian3.fromDegrees(maxLon, maxLat)], width: 11, clampToGround: true, material: Cesium.Color.fromCssColorString('#94a3b8').withAlpha(0.96) } }))
        infraRef.current.push(viewer.entities.add({ polyline: { positions: [Cesium.Cartesian3.fromDegrees(minLon, maxLat), Cesium.Cartesian3.fromDegrees(maxLon, maxLat)], width: 5, clampToGround: true, material: Cesium.Color.fromCssColorString('#e2e8f0').withAlpha(0.88) } }))
        for (let i = 1; i <= 3; i++) {
          const lat = maxLat - spanLat * i / 4
          infraRef.current.push(viewer.entities.add({ polyline: { positions: [Cesium.Cartesian3.fromDegrees(minLon + spanLon * 0.08, lat), Cesium.Cartesian3.fromDegrees(maxLon - spanLon * 0.08, lat)], width: 1.5, clampToGround: true, material: Cesium.Color.fromCssColorString('#38bdf8').withAlpha(0.45) } }))
        }

      } else if (activeBuildType === 'airport') {
        // ── Airport: dark tarmac + two runways + threshold markings ─────────
        const lons = pts.map(p => p.longitude), lats = pts.map(p => p.latitude)
        const [minLon, maxLon] = [Math.min(...lons), Math.max(...lons)]
        const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)]
        const [spanLon, spanLat] = [maxLon - minLon, maxLat - minLat]
        const cLon = (minLon + maxLon) / 2, cLat = (minLat + maxLat) / 2
        infraRef.current.push(viewer.entities.add({ polygon: { hierarchy: new Cesium.PolygonHierarchy(positions), material: Cesium.Color.fromCssColorString('#1e293b').withAlpha(0.82), outline: true, outlineColor: Cesium.Color.fromCssColorString('#cbd5e1').withAlpha(0.65), outlineWidth: 2, height: 0 } }))
        // Main runway (horizontal)
        infraRef.current.push(viewer.entities.add({ polyline: { positions: [Cesium.Cartesian3.fromDegrees(minLon + spanLon * 0.06, cLat), Cesium.Cartesian3.fromDegrees(maxLon - spanLon * 0.06, cLat)], width: 9, clampToGround: true, material: Cesium.Color.fromCssColorString('#334155').withAlpha(0.95) } }))
        infraRef.current.push(viewer.entities.add({ polyline: { positions: [Cesium.Cartesian3.fromDegrees(minLon + spanLon * 0.06, cLat), Cesium.Cartesian3.fromDegrees(maxLon - spanLon * 0.06, cLat)], width: 2, clampToGround: true, material: new Cesium.PolylineDashMaterialProperty({ color: Cesium.Color.WHITE.withAlpha(0.70), dashLength: 20 }) } }))
        // Cross runway (vertical)
        infraRef.current.push(viewer.entities.add({ polyline: { positions: [Cesium.Cartesian3.fromDegrees(cLon + spanLon * 0.12, minLat + spanLat * 0.08), Cesium.Cartesian3.fromDegrees(cLon + spanLon * 0.12, maxLat - spanLat * 0.08)], width: 7, clampToGround: true, material: Cesium.Color.fromCssColorString('#334155').withAlpha(0.90) } }))
        infraRef.current.push(viewer.entities.add({ polyline: { positions: [Cesium.Cartesian3.fromDegrees(cLon + spanLon * 0.12, minLat + spanLat * 0.08), Cesium.Cartesian3.fromDegrees(cLon + spanLon * 0.12, maxLat - spanLat * 0.08)], width: 1.5, clampToGround: true, material: new Cesium.PolylineDashMaterialProperty({ color: Cesium.Color.WHITE.withAlpha(0.65), dashLength: 18 }) } }))
        for (let d = 1; d <= 4; d++) {
          const lon = minLon + spanLon * (d / 5)
          infraRef.current.push(viewer.entities.add({ polyline: { positions: [Cesium.Cartesian3.fromDegrees(lon, cLat - spanLat * 0.04), Cesium.Cartesian3.fromDegrees(lon, cLat + spanLat * 0.04)], width: 2.5, clampToGround: true, material: Cesium.Color.WHITE.withAlpha(0.65) } }))
        }

      } else if (activeBuildType === 'solar_farm') {
        // ── Solar Farm: dark ground + yellow panel rows + column dividers ───
        const lons = pts.map(p => p.longitude), lats = pts.map(p => p.latitude)
        const [minLon, maxLon] = [Math.min(...lons), Math.max(...lons)]
        const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)]
        const [spanLon, spanLat] = [maxLon - minLon, maxLat - minLat]
        infraRef.current.push(viewer.entities.add({ polygon: { hierarchy: new Cesium.PolygonHierarchy(positions), material: Cesium.Color.fromCssColorString('#1c1917').withAlpha(0.78), outline: true, outlineColor: Cesium.Color.fromCssColorString('#fbbf24').withAlpha(0.80), outlineWidth: 2, height: 0 } }))
        for (let r = 0; r < 7; r++) {
          const lat = minLat + (spanLat / 8) * (r + 1)
          infraRef.current.push(viewer.entities.add({ polyline: { positions: [Cesium.Cartesian3.fromDegrees(minLon + spanLon * 0.04, lat), Cesium.Cartesian3.fromDegrees(maxLon - spanLon * 0.04, lat)], width: 3, clampToGround: true, material: Cesium.Color.fromCssColorString('#fbbf24').withAlpha(0.65) } }))
        }
        for (let c = 1; c <= 3; c++) {
          const lon = minLon + (spanLon / 4) * c
          infraRef.current.push(viewer.entities.add({ polyline: { positions: [Cesium.Cartesian3.fromDegrees(lon, minLat + spanLat * 0.06), Cesium.Cartesian3.fromDegrees(lon, maxLat - spanLat * 0.06)], width: 1, clampToGround: true, material: Cesium.Color.fromCssColorString('#fbbf24').withAlpha(0.28) } }))
        }

      } else {
        // ── Industrial: compound outline + inner factory blocks + chimneys ──
        const lons = pts.map(p => p.longitude), lats = pts.map(p => p.latitude)
        const [minLon, maxLon] = [Math.min(...lons), Math.max(...lons)]
        const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)]
        const [spanLon, spanLat] = [maxLon - minLon, maxLat - minLat]
        infraRef.current.push(viewer.entities.add({ polygon: { hierarchy: new Cesium.PolygonHierarchy(positions), material: Cesium.Color.fromCssColorString('#3b0000').withAlpha(0.72), outline: true, outlineColor: Cesium.Color.fromCssColorString('#f87171').withAlpha(0.90), outlineWidth: 2.5, height: 0 } }))
        for (const [cr, cc] of [[0, 0], [0, 1], [1, 0], [1, 1]] as [number, number][]) {
          const bLon = minLon + spanLon * (0.10 + cc * 0.46)
          const bLat = minLat + spanLat * (0.12 + cr * 0.46)
          infraRef.current.push(viewer.entities.add({ polygon: { hierarchy: new Cesium.PolygonHierarchy([
            Cesium.Cartesian3.fromDegrees(bLon,                       bLat),
            Cesium.Cartesian3.fromDegrees(bLon + spanLon * 0.36,      bLat),
            Cesium.Cartesian3.fromDegrees(bLon + spanLon * 0.36,      bLat + spanLat * 0.32),
            Cesium.Cartesian3.fromDegrees(bLon,                       bLat + spanLat * 0.32),
          ]), material: Cesium.Color.fromCssColorString('#7f1d1d').withAlpha(0.85), outline: true, outlineColor: Cesium.Color.fromCssColorString('#f87171').withAlpha(0.70), outlineWidth: 1.5, height: 0 } }))
        }
        for (const [ox, oy] of [[0.22, 0.78], [0.72, 0.78], [0.22, 0.22], [0.72, 0.22]] as [number, number][]) {
          infraRef.current.push(viewer.entities.add({ position: Cesium.Cartesian3.fromDegrees(minLon + spanLon * ox, minLat + spanLat * oy), point: { pixelSize: 9, color: Cesium.Color.fromCssColorString('#f87171').withAlpha(0.92), outlineColor: Cesium.Color.fromCssColorString('#fca5a5').withAlpha(0.55), outlineWidth: 3, heightReference: Cesium.HeightReference.CLAMP_TO_GROUND, disableDepthTestDistance: Number.POSITIVE_INFINITY } }))
        }
      }

      // Fly camera DOWN to the built infrastructure — close enough to see it clearly
      const avgLon = pts.reduce((s, p) => s + p.longitude, 0) / pts.length
      const avgLat = pts.reduce((s, p) => s + p.latitude,  0) / pts.length
      // Keep altitude low: entire shape fills the viewport without being too close
      const spanM = inferredTool === 'line' ? computeLineLengthM(pts) : Math.sqrt(computePolygonAreaSqM(pts))
      const altitude = Math.max(5_000, Math.min(80_000, spanM * 0.6))
      viewer.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(avgLon, avgLat, altitude),
        orientation: { heading: 0, pitch: Cesium.Math.toRadians(-90), roll: 0 },
        duration: 2.5,
      })
    }

    // Globe overlay on selected zone (if any)
    const zoneId = selectedZone?.zone.zone_id
    if (zoneId && ZONE_GEO[zoneId]) {
      addZoneOverlay(zoneId, br.delta_sustainability, br.delta_biodiversity, br.delta_temperature)
    }
    setIsBuilding(false)
    setActiveTab('result')
  }, [activeBuildType, buildParams, buildDuration, selectedZone, cancelDraw, clearInfrastructure, addZoneOverlay])

  // ── Zone selection ─────────────────────────────────────────────────────────
  const handleZoneSelect = useCallback(async (zoneId: string, opts?: { noFly?: boolean }) => {
    setSelectedZone(null); setApplyResult(null); setActiveTab('metrics')
    clearOverlay(); clearInfrastructure(); setBuildResult(null)
    setAiExplanation(null); setAiSuggestions(null); setAiReport(null); setAiQuestion('')
    if (isMobile) setMobileZonePanelOpen(true)

    if (!opts?.noFly) {
      const CONTINENT_IDS = new Set(['continent_africa','continent_antarctica','continent_asia','continent_europe','continent_north_america','continent_oceania','continent_south_america'])
      const geo = ZONE_GEO[zoneId]
      if (geo && viewerRef.current) {
        const altitude = CONTINENT_IDS.has(zoneId) ? 13_000_000 : 7_500_000
        viewerRef.current.camera.flyTo({
          destination: Cesium.Cartesian3.fromDegrees(geo[0], geo[1], altitude),
          orientation: { heading: 0, pitch: Cesium.Math.toRadians(-90), roll: 0 },
          duration: 2.2,
        })
      }
    }

    try {
      const detail = await getZone(zoneId)
      setSelectedZone(detail)
    } catch {
      // silently ignore — zone may not exist on backend
    }
  }, [clearOverlay, clearInfrastructure, isMobile])

  // ── Auth handlers ─────────────────────────────────────────────────────────
  const handleAuthSubmit = async () => {
    if (!authEmail.trim() || !authPassword.trim()) return
    if (!isSupabaseConfigured) {
      setAuthError('Supabase env vars are missing in this frontend build.')
      return
    }

    setAuthLoading(true); setAuthError(null); setAuthNotice(null)
    try {
      if (authMode === 'sign_in') {
        await signInWithPassword(authEmail.trim(), authPassword)
        setShowSignIn(false)
      } else {
        const result = await signUpWithPassword(authEmail.trim(), authPassword)
        if (result.needsEmailConfirmation) {
          setAuthNotice('Check your email to confirm your account, then sign in here.')
          setAuthMode('sign_in')
        } else {
          setShowSignIn(false)
        }
      }
      setAuthEmail('')
      setAuthPassword('')
    } catch {
      setAuthError('Invalid token — check your Supabase access token and try again.')
    } finally { setAuthLoading(false) }
  }

  const handleSignOut = async () => {
    try {
      await signOut()
    } catch {
      // noop
    } finally {
      setAuthUser(null)
    }
  }

  // ── PDF helpers ────────────────────────────────────────────────────────────
  const buildReportData = (): ReportData => {
    const zone = selectedZone?.zone
    const metrics: Record<string, number> | null = zone ? {
      temperature:        zone.temperature,
      biodiversity_score: zone.biodiversity_score,
      tree_cover:         zone.tree_cover,
      pollution_level:    zone.pollution_level,
      ecosystem_health:   zone.ecosystem_health,
    } : null
    const sub = planResult?.assessment?.submitted_plan
    const mit = planResult?.assessment?.mitigated_plan
    return {
      generatedAt:   new Date().toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' }),
      location:      searchedLocation ? { label: searchedLocation.label, lat: searchedLocation.lat, lon: searchedLocation.lon } : null,
      zoneName:      zone?.name ?? null,
      zoneRisk:      zone?.risk_level ?? null,
      zoneSustainability: zone?.sustainability_score ?? null,
      zoneMetrics:   metrics,

      infraType:     planDraft?.infrastructure_type ?? (buildResult ? activeBuildType : null),
      plannerSummary:planDraft?.planner_summary ?? null,
      assumptions:   planDraft?.assumptions ?? [],

      deltaTemperature:    buildResult?.delta_temperature ?? null,
      deltaCo2:            buildResult?.delta_co2 ?? null,
      deltaBiodiversity:   buildResult?.delta_biodiversity ?? null,
      deltaSustainability: buildResult?.delta_sustainability ?? null,
      landClearedSqkm:     buildResult?.land_cleared_sqkm ?? null,
      newRiskLevel:        buildResult?.new_risk_level ?? null,
      narrative:           buildResult?.narrative ?? null,

      applyDeltaSustainability: applyResult ? (applyResult.after.sustainability_score - applyResult.before.sustainability_score) : null,
      applyDeltaEcosystem:      applyResult?.delta.ecosystem_health ?? null,
      applyDeltaBiodiversity:   applyResult?.delta.biodiversity_score ?? null,
      applyDeltaTreeCover:      applyResult?.delta.tree_cover ?? null,
      applyDeltaPollution:      applyResult?.delta.pollution_level ?? null,
      applyDeltaTemperature:    applyResult?.delta.temperature ?? null,
      applyRiskLevel:           applyResult?.risk_level ?? null,
      derivedEffects:           applyResult?.derived_effects ?? [],
      applySummary:             applyResult?.summary_text ?? null,

      aiScoreWithout:    sub?.sustainability_score ?? null,
      aiScoreWith:       mit?.sustainability_score ?? null,
      aiRiskWithout:     sub?.risk_level ?? null,
      aiRiskWith:        mit?.risk_level ?? null,
      aiRecommendation:  planResult?.assessment?.recommended_option ?? null,
      aiComparison:      planResult?.assessment?.comparison_summary ?? null,
      aiMitigations:     mit?.required_mitigations ?? [],
      aiPlanSummary:     planDraft?.planner_summary ?? null,
      aiConfidence:      planDraft?.confidence != null ? Math.round(planDraft.confidence * 100) : null,
    }
  }

  const handleViewPDF = () => {
    const doc = generateReportPDF(buildReportData())
    window.open(doc.output('bloburl'), '_blank')
  }

  const handleDownloadPDF = () => {
    const doc = generateReportPDF(buildReportData())
    const loc = searchedLocation?.label ?? selectedZone?.zone.name ?? 'report'
    doc.save(`earth-twin-${loc.replace(/\s+/g, '-').toLowerCase()}.pdf`)
  }


  // ── AI handlers ────────────────────────────────────────────────────────────
  const handleExplainZone = async () => {
    setAiLoading(true); setAiError(null); setAiExplanation(null)
    const activeZone = selectedZone?.zone
    try {
      const q = aiQuestion.trim() || 'What are the main environmental risks and sustainability challenges in this zone?'
      if (activeZone) {
        const locationLabel = planDraft?.resolved_location_label ?? searchedLocation?.label ?? null
        setAiExplanation(await explainZone(activeZone.zone_id, q, 'planning', locationLabel))
      } else {
        setAiExplanation(buildLocalAiExplanation(searchedLocation?.label ?? 'Earth Twin World', q))
      }
    } catch {
      const q = aiQuestion.trim() || 'What are the main environmental risks and sustainability challenges in this zone?'
      setAiExplanation(buildLocalAiExplanation(activeZone?.name ?? searchedLocation?.label ?? 'Earth Twin World', q))
    }
    finally { setAiLoading(false) }
  }

  // ── Location search ────────────────────────────────────────────────────────
  const handleLocationSelect = useCallback((result: LocationResult) => {
    const viewer = viewerRef.current
    if (!viewer) return

    // Store so build/draw functions place infrastructure here, not at zone centroid
    const loc = { lat: result.latitude, lon: result.longitude, label: result.label }
    setSearchedLocation(loc)
    searchedLocationRef.current = { lat: result.latitude, lon: result.longitude }

    const altitude = resolveSearchAltitude(result.type, result.cls)
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(result.longitude, result.latitude, altitude),
      orientation: { heading: 0, pitch: Cesium.Math.toRadians(-90), roll: 0 },
      duration: 2.4,
      easingFunction: Cesium.EasingFunction.QUINTIC_IN_OUT,
    })

    // Auto-open the nearest zone panel so the user can build at this location
    setWorld(prev => {
      if (!prev) return prev
      const ids = prev.zones.map(z => z.zone_id)
      const nearest = findNearestZoneId(result.latitude, result.longitude, ids)
      if (nearest) handleZoneSelect(nearest, { noFly: true })
      return prev
    })
  }, [handleZoneSelect])

  // Builds the shared metrics payload needed by both suggest-improvements and simulation/report
  const buildAiPayload = async (goal: string) => {
    const zoneState = selectedZone?.zone
    const defaultAction = { action_type: 'reforestation', intensity: 0.7, duration_years: 10 }
    const baseline = zoneState
      ? {
          tree_cover: zoneState.tree_cover,
          biodiversity_score: zoneState.biodiversity_score,
          pollution_level: zoneState.pollution_level,
          temperature: zoneState.temperature,
          ecosystem_health: zoneState.ecosystem_health,
          sustainability_score: zoneState.sustainability_score,
        }
      : assistantBaselineMetrics(world)

    const initialMetrics: Record<string, number> = {
      tree_cover: baseline.tree_cover,
      biodiversity_score: baseline.biodiversity_score,
      pollution_level: baseline.pollution_level,
      temperature: baseline.temperature,
      ecosystem_health: baseline.ecosystem_health,
      sustainability_score: baseline.sustainability_score,
    }

    // applyAction may return 422 for continent-level zones — fall back to
    // a slight improvement estimate so the AI endpoints still get a valid payload
    let finalMetrics = { ...initialMetrics }
    let overallOutlook = 'Moderate improvement expected with sustained effort'
    if (zoneState) {
      try {
        const simResult = await applyAction(zoneState.zone_id, defaultAction.action_type, defaultAction.intensity, defaultAction.duration_years)
        finalMetrics = {
          tree_cover:          simResult.after.tree_cover,
          biodiversity_score:  simResult.after.biodiversity_score,
          pollution_level:     simResult.after.pollution_level,
          temperature:         simResult.after.temperature,
          ecosystem_health:    simResult.after.ecosystem_health,
          sustainability_score:simResult.after.sustainability_score,
        }
        overallOutlook = simResult.summary_text ?? overallOutlook
      } catch {
        // Backend doesn't support simulation for this zone — use estimated deltas
        finalMetrics = {
          tree_cover:          Math.min(100, baseline.tree_cover + 8),
          biodiversity_score:  Math.min(100, baseline.biodiversity_score + 5),
          pollution_level:     Math.max(0,   baseline.pollution_level - 6),
          temperature:         baseline.temperature - 0.3,
          ecosystem_health:    Math.min(100, baseline.ecosystem_health + 6),
          sustainability_score:Math.min(100, baseline.sustainability_score + 7),
        }
      }
    } else {
      finalMetrics = {
        tree_cover:          Math.min(100, baseline.tree_cover + 4),
        biodiversity_score:  Math.min(100, baseline.biodiversity_score + 3),
        pollution_level:     Math.max(0, baseline.pollution_level - 4),
        temperature:         baseline.temperature - 0.2,
        ecosystem_health:    Math.min(100, baseline.ecosystem_health + 3),
        sustainability_score:Math.min(100, baseline.sustainability_score + 4),
      }
    }

    return {
      zone_id:             zoneState?.zone_id ?? 'global_context',
      location_label:      planDraft?.resolved_location_label ?? searchedLocation?.label ?? null,
      goal,
      zone_name:           zoneState?.name ?? 'Earth Twin World',
      actions:             [defaultAction],
      initial_metrics:     initialMetrics,
      final_metrics:       finalMetrics,
      projection_years:    10,
      sustainability_score:finalMetrics.sustainability_score,
      overall_outlook:     overallOutlook,
    }
  }

  const handleSuggestImprovements = async () => {
    setAiLoading(true); setAiError(null); setAiSuggestions(null)
    try {
      const goal = aiQuestion.trim() || 'Suggest improvements to boost sustainability'
      const payload = await buildAiPayload(goal)
      setAiSuggestions(await suggestImprovements(payload))
    } catch {
      const goal = aiQuestion.trim() || 'Suggest improvements to boost sustainability'
      const payload = await buildAiPayload(goal)
      setAiSuggestions(buildLocalSuggestionsAnalysis(payload.zone_name, goal, payload.initial_metrics, payload.final_metrics))
    }
    finally { setAiLoading(false) }
  }

  const handleGenerateReport = async () => {
    setAiLoading(true); setAiError(null); setAiReport(null)
    try {
      const goal = aiQuestion.trim() || 'Improve overall environmental sustainability'
      const payload = await buildAiPayload(goal)
      setAiReport(await generateSimulationReport({
        ...payload,
        actions: payload.actions.map(a => `${a.action_type} (intensity ${a.intensity}, ${a.duration_years}yr)`),
      }))
    } catch {
      const goal = aiQuestion.trim() || 'Improve overall environmental sustainability'
      const payload = await buildAiPayload(goal)
      const localReport = buildLocalSimulationReport(payload.zone_name, goal, payload.initial_metrics, payload.final_metrics)
      const pdf = generateReportPDF(buildReportData())
      setAiReport({ ...localReport, pdf_url: String(pdf.output('bloburl')) })
    } finally {
      setAiLoading(false)
    }
  }

  // ── AI Plan Builder handlers (Flow 1 — RAG + Gemini) ──────────────────────
  const handlePlanDraft = async () => {
    if (!planPrompt.trim()) return
    setPlanLoading(true); setPlanError(null); setPlanDraft(null); setPlanResult(null); setPlanMissingValues({})
    try {
      let draftGeoPoints = drawPointsRef.current
      if (draftGeoPoints.length < 2) {
        const centerLat = searchedLocationRef.current?.lat ?? 0
        const centerLon = searchedLocationRef.current?.lon ?? 0
        const offsetDeg = 0.045
        draftGeoPoints = [
          { latitude: centerLat, longitude: centerLon - offsetDeg },
          { latitude: centerLat, longitude: centerLon + offsetDeg },
        ]
      }
      const draft = await textPlanDraft({
        prompt:          planPrompt.trim(),
        geometry_points: draftGeoPoints,
      })
      const normalizedType = normalizeInfrastructureType(draft.infrastructure_type)
      setPlanDraft({ ...draft, infrastructure_type: normalizedType })

      // Seed missing-field inputs with any already-known values
      const init: Record<string, string> = {}
      for (const f of draft.missing_fields) {
        const known = draft.infrastructure_details?.[f]
        if (known != null) init[f] = String(known)
      }
      setPlanMissingValues(init)

      const viewer = viewerRef.current
      if (viewer) {
        // Remove previous AI suggestion pins
        aiSuggestPinsRef.current.forEach(id => viewer.entities.removeById(id))
        aiSuggestPinsRef.current = []

        // Place new AI-suggested pins on the globe
        if (draft.suggested_geometry_points.length > 0) {
          draft.suggested_geometry_points.forEach((pt, i) => {
            const id = `ai-suggestion-pin-${i}`
            viewer.entities.add({
              id,
              position: Cesium.Cartesian3.fromDegrees(pt.longitude, pt.latitude),
              point: { pixelSize: 12, color: Cesium.Color.ORANGE.withAlpha(0.95), outlineColor: Cesium.Color.WHITE.withAlpha(0.6), outlineWidth: 2 },
              label: {
                text: pt.label, font: '12px Inter, sans-serif',
                fillColor: Cesium.Color.WHITE.withAlpha(0.88),
                outlineColor: Cesium.Color.BLACK.withAlpha(0.5), outlineWidth: 2,
                style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                pixelOffset: new Cesium.Cartesian2(0, -22),
                verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
              },
            })
            aiSuggestPinsRef.current.push(id)
          })

          // Fly to show all suggested points
          if (draft.suggested_geometry_points.length >= 2) {
            const lons = draft.suggested_geometry_points.map(p => p.longitude)
            const lats = draft.suggested_geometry_points.map(p => p.latitude)
            viewer.camera.flyTo({
              destination: Cesium.Rectangle.fromDegrees(
                Math.min(...lons) - 0.05, Math.min(...lats) - 0.05,
                Math.max(...lons) + 0.05, Math.max(...lats) + 0.05,
              ),
              duration: 2.2,
            })
          } else {
            const pt = draft.suggested_geometry_points[0]
            viewer.camera.flyTo({
              destination: Cesium.Cartesian3.fromDegrees(pt.longitude, pt.latitude, 80_000),
              orientation: { heading: 0, pitch: Cesium.Math.toRadians(-90), roll: 0 },
              duration: 2.2,
            })
          }
        }
      }

      // Auto-select the resolved zone (no camera fly — we already flew above)
      if (draft.resolved_zone_id) {
        handleZoneSelect(draft.resolved_zone_id, { noFly: true })
        if (draft.resolved_location_label) {
          setSearchedLocation({ label: draft.resolved_location_label, lat: draft.location_context?.latitude ?? 0, lon: draft.location_context?.longitude ?? 0 })
          searchedLocationRef.current = { lat: draft.location_context?.latitude ?? 0, lon: draft.location_context?.longitude ?? 0 }
        }
      }
    } catch (e: unknown) {
      const inferred = inferInfrastructureTypeFromPrompt(planPrompt)
      const ct = CONSTRUCTION_TYPES.find(c => c.id === inferred) ?? CONSTRUCTION_TYPES[0]
      const defaultDetails = defaultDetailsForInfra(inferred)
      const zoneGeo = zone ? ZONE_GEO[zone.zone_id] : undefined
      const fallbackCenterLat = searchedLocationRef.current?.lat ?? zoneGeo?.[1] ?? ILLINOIS_CENTER[1]
      const fallbackCenterLon = searchedLocationRef.current?.lon ?? zoneGeo?.[0] ?? ILLINOIS_CENTER[0]

      const fallbackGeoPoints = drawPointsRef.current.length >= 2
        ? drawPointsRef.current
        : autoGeneratePoints(defaultDetails, [fallbackCenterLon, fallbackCenterLat], ct.map_tool)

      const fallbackDraft: TextDraftResponse = {
        infrastructure_type: inferred,
        project_type: null,
        planner_summary: `Generated a ${ct.name.toLowerCase()} plan from your prompt and current map context.`,
        confidence: 0.62,
        simulation_ready: true,
        missing_fields: [],
        assumptions: [
          'Using prompt parsing and default infrastructure templates.',
          'Location anchored to current searched/selected area on the globe.',
          'You can still adjust values before running simulation.',
        ],
        infrastructure_details: defaultDetails,
        footprint_acres: ct.map_tool === 'polygon' ? (defaultDetails.area_sqkm ? defaultDetails.area_sqkm * 247.105 : null) : null,
        estimated_daily_vehicle_trips: inferred === 'airport' || inferred === 'industrial' ? 3200 : 1200,
        buildout_years: 10,
        resolved_zone_id: zone?.zone_id ?? null,
        resolved_location_label: searchedLocation?.label ?? zone?.name ?? 'Selected location',
        suggested_geometry_points: fallbackGeoPoints.map((pt, i) => ({ latitude: pt.latitude, longitude: pt.longitude, label: `P${i + 1}` })),
        location_context: null,
      }

      setPlanDraft(fallbackDraft)
      setPlanMissingValues({})
      setPlanError(null)

      const viewer = viewerRef.current
      if (viewer) {
        aiSuggestPinsRef.current.forEach(id => viewer.entities.removeById(id))
        aiSuggestPinsRef.current = []
        fallbackDraft.suggested_geometry_points.forEach((pt, i) => {
          const id = `ai-suggestion-pin-${i}`
          viewer.entities.add({
            id,
            position: Cesium.Cartesian3.fromDegrees(pt.longitude, pt.latitude),
            point: { pixelSize: 12, color: Cesium.Color.ORANGE.withAlpha(0.95), outlineColor: Cesium.Color.WHITE.withAlpha(0.6), outlineWidth: 2 },
            label: {
              text: pt.label, font: '12px Inter, sans-serif',
              fillColor: Cesium.Color.WHITE.withAlpha(0.88),
              outlineColor: Cesium.Color.BLACK.withAlpha(0.5), outlineWidth: 2,
              style: Cesium.LabelStyle.FILL_AND_OUTLINE,
              pixelOffset: new Cesium.Cartesian2(0, -22),
              verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
            },
          })
          aiSuggestPinsRef.current.push(id)
        })

        if (fallbackDraft.suggested_geometry_points.length >= 2) {
          const lons = fallbackDraft.suggested_geometry_points.map(p => p.longitude)
          const lats = fallbackDraft.suggested_geometry_points.map(p => p.latitude)
          viewer.camera.flyTo({
            destination: Cesium.Rectangle.fromDegrees(
              Math.min(...lons) - 0.05, Math.min(...lats) - 0.05,
              Math.max(...lons) + 0.05, Math.max(...lats) + 0.05,
            ),
            duration: 1.8,
          })
        }
      }

      if (zone?.zone_id) handleZoneSelect(zone.zone_id, { noFly: true })
    }
    finally { setPlanLoading(false) }
  }

  const handlePlanRun = async () => {
    if (!planPrompt.trim() || !planDraft) return
    setPlanLoading(true); setPlanError(null)
    try {
      // Priority: user-drawn points → backend suggested points → auto-generated from location center
      let geoPoints: GeometryPoint[]
      if (drawPointsRef.current.length >= 2) {
        geoPoints = drawPointsRef.current
      } else if (planDraft.suggested_geometry_points.length >= 2) {
        geoPoints = planDraft.suggested_geometry_points.map(p => ({ latitude: p.latitude, longitude: p.longitude }))
      } else {
        // Backend couldn't geocode specific endpoints — generate 2 points around the location center
        const ctx = planDraft.location_context
        const centerLat = ctx?.latitude ?? searchedLocationRef.current?.lat ?? 0
        const centerLon = ctx?.longitude ?? searchedLocationRef.current?.lon ?? 0
        // Offset ~5km east/west as default start/end (backend just needs a valid route bbox)
        const offsetDeg = 0.045
        geoPoints = [
          { latitude: centerLat, longitude: centerLon - offsetDeg },
          { latitude: centerLat, longitude: centerLon + offsetDeg },
        ]
      }

      // Merge known details with user-filled missing values
      const mergedDetails: Record<string, number | string | boolean> = { ...planDraft.infrastructure_details }
      for (const [k, v] of Object.entries(planMissingValues)) {
        mergedDetails[k] = isNaN(Number(v)) ? v : Number(v)
      }

      // Some backend validators read these top-level fields. Promote values from
      // merged details/missing inputs when draft-level values are absent.
      const inferredFootprintAcres = (() => {
        const direct = readNumeric(mergedDetails, ['footprint_acres', 'area_acres', 'site_area_acres'])
        if (direct != null) return direct
        const sqkm = readNumeric(mergedDetails, ['area_sqkm'])
        if (sqkm != null) return sqkm * 247.105
        const sqm = readNumeric(mergedDetails, ['area_sqm', 'terminal_area_sq_m', 'apron_area_sq_m'])
        if (sqm != null) return sqm / 4046.8564224
        return null
      })()
      const inferredDailyTrips = readNumeric(mergedDetails, [
        'estimated_daily_vehicle_trips',
        'daily_vehicle_trips',
        'daily_trips',
        'vehicle_trips',
      ])
      const inferredBuildoutYears = readNumeric(mergedDetails, [
        'buildout_years',
        'construction_years',
        'duration_years',
        'build_years',
      ])

      const infraTypeForRun = toLocalInfraType(planDraft.infrastructure_type)
      const confirmedOverrides = {
        infrastructure_type: normalizeInfrastructureType(planDraft.infrastructure_type) ?? infraTypeForRun,
        infrastructure_details: sanitizeRunDetails(mergedDetails),
        footprint_acres: planDraft.footprint_acres ?? inferredFootprintAcres,
        estimated_daily_vehicle_trips: planDraft.estimated_daily_vehicle_trips ?? inferredDailyTrips,
        buildout_years: planDraft.buildout_years ?? inferredBuildoutYears,
      }

      const runRequest = {
        prompt: planPrompt.trim(),
        geometry_points: geoPoints,
        mitigation_commitment: planMitigation,
        confirmed_overrides: confirmedOverrides,
      } as const

      const buildLocalRunResult = (): TextRunResponse => {
        const params = detailsToNumericParams(infraTypeForRun, mergedDetails)
        const durationYears = Math.max(1, Math.round(confirmedOverrides.buildout_years ?? 10))
        const mock = computeMockBuildResult(infraTypeForRun, params, durationYears)
        const baseScore = selectedZone?.zone.sustainability_score ?? 55
        const submittedScore = clampScore(baseScore + mock.delta_sustainability)
        const mitigationBoost = planMitigation === 'high' ? 10 : planMitigation === 'medium' ? 6 : 3
        const mitigatedScore = clampScore(submittedScore + mitigationBoost)

        const commonRisks = {
          road: ['Habitat fragmentation', 'Traffic-driven emissions'],
          highway: ['Regional emissions increase', 'Noise and ecosystem severance'],
          bridge: ['Aquatic flow disturbance', 'Construction-phase emissions'],
          building: ['Heat island amplification', 'Construction emissions'],
          airport: ['Air and noise pollution growth', 'High land conversion pressure'],
          solar_farm: ['Land-use footprint tradeoff', 'Grid integration constraints'],
          dam: ['Hydrology disruption', 'Upstream habitat flooding'],
          industrial: ['Air quality degradation', 'Water and soil contamination risk'],
        } as const

        const mitigationList = {
          road: ['Wildlife corridors', 'Low-emission materials'],
          highway: ['Transit offsets', 'Noise barriers and reforestation buffers'],
          bridge: ['Sediment and runoff controls', 'Seasonal habitat protection windows'],
          building: ['Green roofs and high-albedo surfaces', 'Low-carbon materials'],
          airport: ['Electrified ground fleets', 'Operational emissions management'],
          solar_farm: ['Biodiversity-sensitive siting', 'Dual-use agrivoltaic layouts'],
          dam: ['Environmental flow releases', 'Fish passage and habitat restoration'],
          industrial: ['Best-available emissions controls', 'Continuous compliance monitoring'],
        } as const

        const submittedRisk = riskFromSustainabilityScore(submittedScore)
        const mitigatedRisk = riskFromSustainabilityScore(mitigatedScore)

        const extraction: TextDraftResponse = {
          ...planDraft,
          infrastructure_type: infraTypeForRun,
          infrastructure_details: sanitizeRunDetails(mergedDetails),
          footprint_acres: confirmedOverrides.footprint_acres ?? null,
          estimated_daily_vehicle_trips: confirmedOverrides.estimated_daily_vehicle_trips ?? null,
          buildout_years: confirmedOverrides.buildout_years ?? null,
        }

        return {
          extraction,
          assessment: {
            submitted_plan: {
              plan_score: submittedScore,
              sustainability_score: submittedScore,
              risk_level: submittedRisk,
              verdict: verdictFromScore(submittedScore),
              overall_outlook: submittedScore >= baseScore ? 'Stable with manageable risk' : 'Risk increases without mitigation',
              top_risks: [...commonRisks[infraTypeForRun]],
              required_mitigations: [...mitigationList[infraTypeForRun]],
              summary_text: `Estimated ${infraTypeForRun.replace(/_/g, ' ')} impacts using the current scenario model.`,
            },
            mitigated_plan: {
              plan_score: mitigatedScore,
              sustainability_score: mitigatedScore,
              risk_level: mitigatedRisk,
              verdict: verdictFromScore(mitigatedScore),
              overall_outlook: mitigatedScore >= submittedScore ? 'Mitigation improves projected resilience' : 'Limited uplift under current assumptions',
              top_risks: [...commonRisks[infraTypeForRun]],
              required_mitigations: [...mitigationList[infraTypeForRun]],
              summary_text: mock.narrative,
            },
            recommended_option: verdictFromScore(mitigatedScore),
            comparison_summary: `Run complete: sustainability ${submittedScore.toFixed(0)} → ${mitigatedScore.toFixed(0)} using ${planMitigation} mitigation commitment.`,
          },
        }
      }

      let result: TextRunResponse
      try {
        result = await textPlanRun(runRequest)
      } catch (primaryErr: unknown) {
        const primaryMsg = primaryErr instanceof Error ? primaryErr.message : ''
        try {
          if (!isLikelyJsonParseBackendError(primaryMsg)) throw primaryErr

          // Retry once with a strict numeric-only details payload.
          const numericOnlyDetails: Record<string, number> = {}
          for (const [k, v] of Object.entries(mergedDetails)) {
            const n =
              typeof v === 'number' ? v :
              typeof v === 'boolean' ? (v ? 1 : 0) :
              Number(v)
            if (Number.isFinite(n)) numericOnlyDetails[k] = n
          }

          result = await textPlanRun({
            ...runRequest,
            confirmed_overrides: {
              ...confirmedOverrides,
              infrastructure_details: numericOnlyDetails,
            },
          })
        } catch {
          result = buildLocalRunResult()
          setPlanError(null)
        }
      }
      setPlanResult(result)

      // ── Render infrastructure on the globe (same visuals as manual Build) ──
      const viewer = viewerRef.current
      const infraType = normalizeInfrastructureType(planDraft.infrastructure_type) ?? 'road'
      const ct = CONSTRUCTION_TYPES.find(c => c.id === infraType)
      const tool: 'line' | 'polygon' = ct?.map_tool ?? (
        ['road','highway','bridge'].includes(infraType) ? 'line' : 'polygon'
      )
      const minPts = tool === 'line' ? 2 : 3

      // Polygon types need 3+ points — auto-generate a square footprint if needed
      let renderPts: GeometryPoint[] = geoPoints
      if (tool === 'polygon' && renderPts.length < 3) {
        const cLon = renderPts.reduce((s, p) => s + p.longitude, 0) / renderPts.length
        const cLat = renderPts.reduce((s, p) => s + p.latitude,  0) / renderPts.length
        const areaDetails = planDraft.infrastructure_details?.area_sqkm
        renderPts = autoGeneratePoints(
          { area_sqkm: typeof areaDetails === 'number' ? areaDetails : 4 },
          [cLon, cLat],
          'polygon'
        )
      }

      if (viewer && renderPts.length >= minPts) {
        clearInfrastructure()
        const positions = renderPts.map(p => Cesium.Cartesian3.fromDegrees(p.longitude, p.latitude))

        if (infraType === 'bridge') {
          const p0 = renderPts[0], p1 = renderPts[renderPts.length - 1]
          const dx = p1.longitude - p0.longitude, dy = p1.latitude - p0.latitude
          const mag = Math.sqrt(dx * dx + dy * dy) || 1
          const ox = (-dy / mag) * 0.0016, oy = (dx / mag) * 0.0016
          const mid = { longitude: (p0.longitude + p1.longitude) / 2, latitude: (p0.latitude + p1.latitude) / 2 }
          infraRef.current.push(viewer.entities.add({ polyline: { positions, width: 9, clampToGround: true, material: Cesium.Color.fromCssColorString('#e2e8f0').withAlpha(0.96) } }))
          for (const s of [1, -1] as const) {
            infraRef.current.push(viewer.entities.add({ polyline: { positions: renderPts.map(p => Cesium.Cartesian3.fromDegrees(p.longitude + ox * s, p.latitude + oy * s)), width: 2.5, clampToGround: true, material: Cesium.Color.fromCssColorString('#a78bfa').withAlpha(0.85) } }))
          }
          for (const tp of [p0, mid, p1]) {
            infraRef.current.push(viewer.entities.add({ position: Cesium.Cartesian3.fromDegrees(tp.longitude, tp.latitude), point: { pixelSize: 14, color: Cesium.Color.fromCssColorString('#a78bfa').withAlpha(0.95), outlineColor: Cesium.Color.WHITE.withAlpha(0.80), outlineWidth: 2, heightReference: Cesium.HeightReference.CLAMP_TO_GROUND, disableDepthTestDistance: Number.POSITIVE_INFINITY } }))
          }
        } else if (infraType === 'road') {
          const p0 = renderPts[0], p1 = renderPts[renderPts.length - 1]
          const dx = p1.longitude - p0.longitude, dy = p1.latitude - p0.latitude
          const mag = Math.sqrt(dx * dx + dy * dy) || 1
          const ox = (-dy / mag) * 0.0007, oy = (dx / mag) * 0.0007
          infraRef.current.push(viewer.entities.add({ polyline: { positions, width: 7, clampToGround: true, material: Cesium.Color.fromCssColorString('#475569').withAlpha(0.92) } }))
          for (const s of [1, -1] as const) {
            infraRef.current.push(viewer.entities.add({ polyline: { positions: renderPts.map(p => Cesium.Cartesian3.fromDegrees(p.longitude + ox * s, p.latitude + oy * s)), width: 1.8, clampToGround: true, material: Cesium.Color.WHITE.withAlpha(0.75) } }))
          }
          for (let i = 0; i < renderPts.length - 1; i++) {
            const a = renderPts[i], b = renderPts[i + 1]
            for (let d = 0; d < 8; d++) {
              const t0 = d / 8, t1 = (d + 0.45) / 8
              infraRef.current.push(viewer.entities.add({ polyline: { positions: [Cesium.Cartesian3.fromDegrees(a.longitude + (b.longitude - a.longitude) * t0, a.latitude + (b.latitude - a.latitude) * t0), Cesium.Cartesian3.fromDegrees(a.longitude + (b.longitude - a.longitude) * t1, a.latitude + (b.latitude - a.latitude) * t1)], width: 1.5, clampToGround: true, material: Cesium.Color.fromCssColorString('#fbbf24').withAlpha(0.80) } }))
            }
          }
        } else if (infraType === 'highway') {
          const p0 = renderPts[0], p1 = renderPts[renderPts.length - 1]
          const dx = p1.longitude - p0.longitude, dy = p1.latitude - p0.latitude
          const mag = Math.sqrt(dx * dx + dy * dy) || 1
          const ox = (-dy / mag), oy = (dx / mag)
          infraRef.current.push(viewer.entities.add({ polyline: { positions, width: 16, clampToGround: true, material: Cesium.Color.fromCssColorString('#292524').withAlpha(0.90) } }))
          for (const s of [1, -1] as const) {
            infraRef.current.push(viewer.entities.add({ polyline: { positions: renderPts.map(p => Cesium.Cartesian3.fromDegrees(p.longitude + ox * 0.0022 * s, p.latitude + oy * 0.0022 * s)), width: 2.5, clampToGround: true, material: Cesium.Color.fromCssColorString('#f97316').withAlpha(0.92) } }))
            infraRef.current.push(viewer.entities.add({ polyline: { positions: renderPts.map(p => Cesium.Cartesian3.fromDegrees(p.longitude + ox * 0.0008 * s, p.latitude + oy * 0.0008 * s)), width: 1.2, clampToGround: true, material: new Cesium.PolylineDashMaterialProperty({ color: Cesium.Color.WHITE.withAlpha(0.55), dashLength: 24 }) } }))
          }
          infraRef.current.push(viewer.entities.add({ polyline: { positions, width: 2, clampToGround: true, material: Cesium.Color.fromCssColorString('#fbbf24').withAlpha(0.85) } }))
        } else if (infraType === 'building') {
          infraRef.current.push(viewer.entities.add({ polygon: { hierarchy: new Cesium.PolygonHierarchy(positions), material: Cesium.Color.fromCssColorString('#1e3a5f').withAlpha(0.80), outline: true, outlineColor: Cesium.Color.fromCssColorString('#60a5fa').withAlpha(0.95), outlineWidth: 2.5, height: 0 } }))
          const lons = renderPts.map(p => p.longitude), lats = renderPts.map(p => p.latitude)
          const [minLon, maxLon] = [Math.min(...lons), Math.max(...lons)]
          const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)]
          const [spanLon, spanLat] = [maxLon - minLon, maxLat - minLat]
          for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
            infraRef.current.push(viewer.entities.add({ position: Cesium.Cartesian3.fromDegrees(minLon + spanLon / 5 * (c + 1), minLat + spanLat / 5 * (r + 1)), point: { pixelSize: 4, color: Cesium.Color.fromCssColorString('#93c5fd').withAlpha(0.85), heightReference: Cesium.HeightReference.CLAMP_TO_GROUND, disableDepthTestDistance: Number.POSITIVE_INFINITY } }))
          }
        } else if (infraType === 'dam') {
          const lons = renderPts.map(p => p.longitude), lats = renderPts.map(p => p.latitude)
          const [minLon, maxLon] = [Math.min(...lons), Math.max(...lons)]
          const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)]
          const [spanLon, spanLat] = [maxLon - minLon, maxLat - minLat]
          infraRef.current.push(viewer.entities.add({ polygon: { hierarchy: new Cesium.PolygonHierarchy(positions), material: Cesium.Color.fromCssColorString('#0c4a6e').withAlpha(0.55), outline: true, outlineColor: Cesium.Color.fromCssColorString('#7dd3fc').withAlpha(0.60), outlineWidth: 1.5, height: 0 } }))
          infraRef.current.push(viewer.entities.add({ polyline: { positions: [Cesium.Cartesian3.fromDegrees(minLon, maxLat), Cesium.Cartesian3.fromDegrees(maxLon, maxLat)], width: 11, clampToGround: true, material: Cesium.Color.fromCssColorString('#94a3b8').withAlpha(0.96) } }))
          infraRef.current.push(viewer.entities.add({ polyline: { positions: [Cesium.Cartesian3.fromDegrees(minLon, maxLat), Cesium.Cartesian3.fromDegrees(maxLon, maxLat)], width: 5, clampToGround: true, material: Cesium.Color.fromCssColorString('#e2e8f0').withAlpha(0.88) } }))
          for (let i = 1; i <= 3; i++) {
            const lat = maxLat - spanLat * i / 4
            infraRef.current.push(viewer.entities.add({ polyline: { positions: [Cesium.Cartesian3.fromDegrees(minLon + spanLon * 0.08, lat), Cesium.Cartesian3.fromDegrees(maxLon - spanLon * 0.08, lat)], width: 1.5, clampToGround: true, material: Cesium.Color.fromCssColorString('#38bdf8').withAlpha(0.45) } }))
          }
        } else if (infraType === 'airport') {
          const lons = renderPts.map(p => p.longitude), lats = renderPts.map(p => p.latitude)
          const [minLon, maxLon] = [Math.min(...lons), Math.max(...lons)]
          const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)]
          const [spanLon, spanLat] = [maxLon - minLon, maxLat - minLat]
          const cLon2 = (minLon + maxLon) / 2, cLat2 = (minLat + maxLat) / 2
          infraRef.current.push(viewer.entities.add({ polygon: { hierarchy: new Cesium.PolygonHierarchy(positions), material: Cesium.Color.fromCssColorString('#1e293b').withAlpha(0.82), outline: true, outlineColor: Cesium.Color.fromCssColorString('#cbd5e1').withAlpha(0.65), outlineWidth: 2, height: 0 } }))
          infraRef.current.push(viewer.entities.add({ polyline: { positions: [Cesium.Cartesian3.fromDegrees(minLon + spanLon * 0.06, cLat2), Cesium.Cartesian3.fromDegrees(maxLon - spanLon * 0.06, cLat2)], width: 9, clampToGround: true, material: Cesium.Color.fromCssColorString('#334155').withAlpha(0.95) } }))
          infraRef.current.push(viewer.entities.add({ polyline: { positions: [Cesium.Cartesian3.fromDegrees(minLon + spanLon * 0.06, cLat2), Cesium.Cartesian3.fromDegrees(maxLon - spanLon * 0.06, cLat2)], width: 2, clampToGround: true, material: new Cesium.PolylineDashMaterialProperty({ color: Cesium.Color.WHITE.withAlpha(0.70), dashLength: 20 }) } }))
          infraRef.current.push(viewer.entities.add({ polyline: { positions: [Cesium.Cartesian3.fromDegrees(cLon2 + spanLon * 0.12, minLat + spanLat * 0.08), Cesium.Cartesian3.fromDegrees(cLon2 + spanLon * 0.12, maxLat - spanLat * 0.08)], width: 7, clampToGround: true, material: Cesium.Color.fromCssColorString('#334155').withAlpha(0.90) } }))
          infraRef.current.push(viewer.entities.add({ polyline: { positions: [Cesium.Cartesian3.fromDegrees(cLon2 + spanLon * 0.12, minLat + spanLat * 0.08), Cesium.Cartesian3.fromDegrees(cLon2 + spanLon * 0.12, maxLat - spanLat * 0.08)], width: 1.5, clampToGround: true, material: new Cesium.PolylineDashMaterialProperty({ color: Cesium.Color.WHITE.withAlpha(0.65), dashLength: 18 }) } }))
          for (let d = 1; d <= 4; d++) {
            const lon2 = minLon + spanLon * (d / 5)
            infraRef.current.push(viewer.entities.add({ polyline: { positions: [Cesium.Cartesian3.fromDegrees(lon2, cLat2 - spanLat * 0.04), Cesium.Cartesian3.fromDegrees(lon2, cLat2 + spanLat * 0.04)], width: 2.5, clampToGround: true, material: Cesium.Color.WHITE.withAlpha(0.65) } }))
          }
        } else if (infraType === 'solar_farm') {
          const lons = renderPts.map(p => p.longitude), lats = renderPts.map(p => p.latitude)
          const [minLon, maxLon] = [Math.min(...lons), Math.max(...lons)]
          const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)]
          const [spanLon, spanLat] = [maxLon - minLon, maxLat - minLat]
          infraRef.current.push(viewer.entities.add({ polygon: { hierarchy: new Cesium.PolygonHierarchy(positions), material: Cesium.Color.fromCssColorString('#1c1917').withAlpha(0.78), outline: true, outlineColor: Cesium.Color.fromCssColorString('#fbbf24').withAlpha(0.80), outlineWidth: 2, height: 0 } }))
          for (let r = 0; r < 7; r++) {
            const lat2 = minLat + (spanLat / 8) * (r + 1)
            infraRef.current.push(viewer.entities.add({ polyline: { positions: [Cesium.Cartesian3.fromDegrees(minLon + spanLon * 0.04, lat2), Cesium.Cartesian3.fromDegrees(maxLon - spanLon * 0.04, lat2)], width: 3, clampToGround: true, material: Cesium.Color.fromCssColorString('#fbbf24').withAlpha(0.65) } }))
          }
          for (let c = 1; c <= 3; c++) {
            const lon2 = minLon + (spanLon / 4) * c
            infraRef.current.push(viewer.entities.add({ polyline: { positions: [Cesium.Cartesian3.fromDegrees(lon2, minLat + spanLat * 0.06), Cesium.Cartesian3.fromDegrees(lon2, maxLat - spanLat * 0.06)], width: 1, clampToGround: true, material: Cesium.Color.fromCssColorString('#fbbf24').withAlpha(0.28) } }))
          }
        } else {
          // Industrial / fallback
          const lons = renderPts.map(p => p.longitude), lats = renderPts.map(p => p.latitude)
          const [minLon, maxLon] = [Math.min(...lons), Math.max(...lons)]
          const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)]
          const [spanLon, spanLat] = [maxLon - minLon, maxLat - minLat]
          infraRef.current.push(viewer.entities.add({ polygon: { hierarchy: new Cesium.PolygonHierarchy(positions), material: Cesium.Color.fromCssColorString('#3b0000').withAlpha(0.72), outline: true, outlineColor: Cesium.Color.fromCssColorString('#f87171').withAlpha(0.90), outlineWidth: 2.5, height: 0 } }))
          for (const [cr, cc] of [[0, 0], [0, 1], [1, 0], [1, 1]] as [number, number][]) {
            const bLon = minLon + spanLon * (0.10 + cc * 0.46)
            const bLat = minLat + spanLat * (0.12 + cr * 0.46)
            infraRef.current.push(viewer.entities.add({ polygon: { hierarchy: new Cesium.PolygonHierarchy([Cesium.Cartesian3.fromDegrees(bLon, bLat), Cesium.Cartesian3.fromDegrees(bLon + spanLon * 0.36, bLat), Cesium.Cartesian3.fromDegrees(bLon + spanLon * 0.36, bLat + spanLat * 0.32), Cesium.Cartesian3.fromDegrees(bLon, bLat + spanLat * 0.32)]), material: Cesium.Color.fromCssColorString('#7f1d1d').withAlpha(0.85), outline: true, outlineColor: Cesium.Color.fromCssColorString('#f87171').withAlpha(0.70), outlineWidth: 1.5, height: 0 } }))
          }
        }

        // Fly camera to the built infrastructure
        const avgLon = renderPts.reduce((s, p) => s + p.longitude, 0) / renderPts.length
        const avgLat = renderPts.reduce((s, p) => s + p.latitude,  0) / renderPts.length
        const spanM = tool === 'line' ? computeLineLengthM(renderPts) : Math.sqrt(computePolygonAreaSqM(renderPts))
        const altitude = Math.max(5_000, Math.min(80_000, spanM * 0.6))
        viewer.camera.flyTo({
          destination: Cesium.Cartesian3.fromDegrees(avgLon, avgLat, altitude),
          orientation: { heading: 0, pitch: Cesium.Math.toRadians(-90), roll: 0 },
          duration: 2.5,
        })
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : ''
      if (msg && !msg.startsWith('POST ')) setPlanError(msg)
      else if (msg.includes('503')) setPlanError('AI service unavailable — please try again in a moment.')
      else setPlanError('Simulation failed — try again.')
    }
    finally { setPlanLoading(false) }
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  const zone = selectedZone?.zone
  const TOPBAR_HEIGHT = isMobile ? 108 : 70
  const AI_PANEL_TOP = isMobile ? 122 : 70
  const AI_PANEL_HEIGHT = isMobile ? 360 : 280
  const AI_PANEL_GAP = 14
  const rightPanelTop = isMobile
    ? TOPBAR_HEIGHT + 8
    : aiAssistantOpen
      ? AI_PANEL_TOP + AI_PANEL_HEIGHT + AI_PANEL_GAP
      : 70
  const rightPanelMaxHeight = isMobile
    ? `calc(100vh - ${TOPBAR_HEIGHT + 18}px)`
    : aiAssistantOpen
      ? `calc(100vh - ${AI_PANEL_TOP + AI_PANEL_HEIGHT + AI_PANEL_GAP + 20}px)`
      : 'calc(100vh - 100px)'
  const aiLauncherRight = isMobile ? 12 : selectedZone && zone ? 332 : 20

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: 0.50, ease: 'easeInOut' }}
      style={{ position: 'fixed', inset: 0, zIndex: 30, background: '#000' }}
    >
      <style>{HIDE_CHROME}</style>
      <div ref={containerRef} style={{ position: 'absolute', inset: 0 }} />

      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 1 }}>

        {/* ── Top bar ─────────────────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.45, ease: 'easeOut' }}
          style={{
            position: 'absolute', top: 0, left: 0, right: 0,
            display: 'grid',
            gridTemplateColumns: isMobile ? '1fr auto' : 'auto 1fr auto',
            alignItems: 'center',
            gap: isMobile ? '8px' : '16px',
            padding: isMobile ? '10px 10px' : '14px 24px',
            pointerEvents: 'auto',
            background: 'linear-gradient(to bottom, rgba(0,0,0,0.65) 0%, transparent 100%)',
          }}
        >
          <button
            onClick={onBack}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '9px',
              padding: isMobile ? '7px 10px' : '8px 14px',
              borderRadius: '999px',
              border: '1px solid rgba(144,224,239,0.22)',
              background: 'rgba(6,30,46,0.80)',
              cursor: 'pointer',
              justifySelf: 'start',
            }}
            aria-label="Go home"
            title="Home"
          >
            <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#34d399', boxShadow: '0 0 8px #34d399', display: 'inline-block' }} />
            <span style={{ color: 'rgba(255,255,255,0.80)', fontSize: isMobile ? '0.58rem' : '0.74rem', fontWeight: 700, letterSpacing: isMobile ? '0.12em' : '0.22em', textTransform: 'uppercase' }}>
              Earth Twin · Live
            </span>
          </button>

          <div style={{ display: 'flex', gap: isMobile ? '8px' : '10px', flexDirection: isMobile ? 'column' : 'row', alignItems: isMobile ? 'stretch' : 'center', justifySelf: 'center', minWidth: 0, gridColumn: isMobile ? '1 / -1' : 'auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
              <LocationSearch onSelect={handleLocationSelect} inputWidth={isMobile ? '100%' : 210} />
              {!isMobile && world && (
                <span style={{ color: 'rgba(144,224,239,0.50)', fontSize: '0.60rem', letterSpacing: '0.10em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                  {world.zones.length} zones · {world.current_year}
                </span>
              )}
            </div>
            {isMobile && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  onClick={() => setMobileWorldPanelOpen(v => !v)}
                  style={{
                    ...btnStyle,
                    fontSize: '0.52rem',
                    padding: '5px 8px',
                    borderColor: mobileWorldPanelOpen ? 'rgba(144,224,239,0.42)' : 'rgba(144,224,239,0.20)',
                    color: mobileWorldPanelOpen ? 'rgba(144,224,239,0.90)' : 'rgba(144,224,239,0.70)',
                  }}
                >
                  Zones
                </button>
                <button
                  onClick={() => setMobileZonePanelOpen(v => !v)}
                  disabled={!selectedZone}
                  style={{
                    ...btnStyle,
                    fontSize: '0.52rem',
                    padding: '5px 8px',
                    opacity: selectedZone ? 1 : 0.45,
                    cursor: selectedZone ? 'pointer' : 'default',
                    borderColor: mobileZonePanelOpen ? 'rgba(144,224,239,0.42)' : 'rgba(144,224,239,0.20)',
                    color: mobileZonePanelOpen ? 'rgba(144,224,239,0.90)' : 'rgba(144,224,239,0.70)',
                  }}
                >
                  Details
                </button>
                {world && (
                  <span style={{ color: 'rgba(144,224,239,0.58)', fontSize: '0.52rem', letterSpacing: '0.10em', textTransform: 'uppercase', marginLeft: 'auto' }}>
                    {world.current_year}
                  </span>
                )}
              </div>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              gap: '8px',
              alignItems: 'center',
              justifySelf: 'end',
              gridColumn: isMobile ? '2' : 'auto',
              gridRow: isMobile ? '1' : 'auto',
              alignSelf: isMobile ? 'start' : 'center',
            }}
          >
            {(authUser || sessionUser) ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {!isMobile && (
                  <span style={{ color: 'rgba(52,211,153,0.80)', fontSize: '0.60rem', maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {emailHandle(authUser?.email ?? sessionUser?.email)}
                  </span>
                )}
                <button onClick={handleSignOut} style={{ ...btnStyle, fontSize: isMobile ? '0.52rem' : '0.58rem', padding: isMobile ? '4px 8px' : '5px 11px', color: 'rgba(248,113,113,0.70)', borderColor: 'rgba(248,113,113,0.22)' }}>
                  Sign Out
                </button>
              </div>
            ) : (
              <button onClick={() => setShowSignIn(true)} style={{ ...btnStyle, fontSize: isMobile ? '0.54rem' : '0.60rem', padding: isMobile ? '5px 10px' : '6px 14px', background: 'rgba(52,211,153,0.08)', borderColor: 'rgba(52,211,153,0.28)', color: 'rgba(52,211,153,0.80)', opacity: isAuthReady ? 1 : 0.7 }}>
                {isAuthReady ? 'Sign In' : 'Auth…'}
              </button>
            )}
          </div>
        </motion.div>

        {/* ── Left panel ──────────────────────────────────────────────────── */}
        {(!isMobile || mobileWorldPanelOpen) && (
        <motion.div
          initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.55, duration: 0.50, ease: 'easeOut' }}
          style={{
            position: 'absolute',
            top: isMobile ? `${TOPBAR_HEIGHT + 8}px` : '70px',
            left: isMobile ? '8px' : '20px',
            width: isMobile ? 'calc(100vw - 16px)' : '240px',
            pointerEvents: 'auto',
            zIndex: isMobile ? 11 : 'auto',
          }}
        >
          <GlassPanel style={{ padding: '16px', marginBottom: '12px' }}>
            <div style={{ color: 'rgba(144,224,239,0.55)', fontSize: '0.58rem', letterSpacing: '0.18em', textTransform: 'uppercase', marginBottom: '12px' }}>Global State</div>
            {loading && <div style={{ color: 'rgba(255,255,255,0.35)', fontSize: '0.68rem', textAlign: 'center', padding: '12px 0' }}>Loading…</div>}
            {error && <div style={{ color: '#f87171', fontSize: '0.62rem', lineHeight: 1.5 }}>{error}</div>}
            {world && !loading && (
              <>
                <StatBar label="Sustainability"  value={world.sustainability_score}  color="#34d399" />
                <StatBar label="Global Temp °C"  value={world.global_temperature}   max={5} color="#f87171" />
                <StatBar label="CO₂ Index"       value={world.global_co2_index}     max={1000} color="#fbbf24" />
              </>
            )}
          </GlassPanel>

          {world && (
            <GlassPanel className="et-scroll" style={{ padding: '12px', maxHeight: isMobile ? `calc(100vh - ${TOPBAR_HEIGHT + 140}px)` : 'calc(100vh - 260px)', overflowY: 'auto' }}>
              <div style={{ color: 'rgba(144,224,239,0.55)', fontSize: '0.58rem', letterSpacing: '0.18em', textTransform: 'uppercase', marginBottom: '8px' }}>Zones</div>

              {world.zones.map(z => (
                <button
                  key={z.zone_id}
                  onClick={() => {
                    handleZoneSelect(z.zone_id)
                    if (isMobile) setMobileWorldPanelOpen(false)
                  }}
                  style={{
                    display: 'block', width: '100%', textAlign: 'left',
                    background: zone?.zone_id === z.zone_id ? 'rgba(144,224,239,0.10)' : 'transparent',
                    border: `1px solid ${zone?.zone_id === z.zone_id ? 'rgba(144,224,239,0.25)' : 'transparent'}`,
                    borderRadius: '8px', padding: '8px 10px', marginBottom: '4px', cursor: 'pointer', transition: 'all 0.18s',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                    <span style={{ color: 'rgba(255,255,255,0.85)', fontSize: '0.68rem', fontWeight: 600 }}>{ZONE_DISPLAY_NAME[z.zone_id] ?? z.name}</span>
                    <RiskBadge level={z.risk_level} />
                  </div>
                  <div style={{ color: 'rgba(144,224,239,0.45)', fontSize: '0.58rem' }}>
                    Score: {z.sustainability_score.toFixed(0)} · {z.type}
                  </div>
                </button>
              ))}
            </GlassPanel>
          )}
        </motion.div>
        )}

        {/* ── Right panel ─────────────────────────────────────────────────── */}
        <AnimatePresence>
          {selectedZone && zone && (!isMobile || mobileZonePanelOpen) && (
            <motion.div
              key={zone.zone_id}
              initial={{ opacity: 0, x: 28 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 28 }}
              transition={{ duration: 0.38, ease: [0.25, 0.46, 0.45, 0.94] }}
              style={{
                position: 'absolute',
                top: `${rightPanelTop}px`,
                right: isMobile ? '8px' : '20px',
                width: isMobile ? 'calc(100vw - 16px)' : '300px',
                pointerEvents: 'auto',
                transition: 'top 0.22s ease',
                zIndex: isMobile ? 11 : 'auto',
              }}
            >
              <GlassPanel style={{ padding: '0', marginBottom: '10px', maxHeight: rightPanelMaxHeight, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                {/* ── Sticky header: zone info + tabs ─────────────────────── */}
                <div style={{ padding: '18px 18px 0', flexShrink: 0 }}>
                  {/* Zone header */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                    <div style={{ flex: 1, minWidth: 0, marginRight: '8px' }}>
                      {searchedLocation ? (
                        <>
                          <div style={{ color: '#fff', fontSize: '0.82rem', fontWeight: 700, marginBottom: '2px',
                            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            📍 {searchedLocation.label}
                          </div>
                          <div style={{ color: 'rgba(144,224,239,0.45)', fontSize: '0.57rem', marginBottom: '1px' }}>
                            Regional data · {zone.name}
                          </div>
                          <div style={{ color: 'rgba(255,255,255,0.28)', fontSize: '0.55rem', fontStyle: 'italic' }}>
                            Exact location metrics coming soon
                          </div>
                        </>
                      ) : (
                        <>
                          <div style={{ color: '#fff', fontSize: '0.82rem', fontWeight: 700, marginBottom: '3px' }}>{zone.name}</div>
                          <div style={{ color: 'rgba(144,224,239,0.50)', fontSize: '0.60rem' }}>{zone.type}</div>
                        </>
                      )}
                    </div>
                    <RiskBadge level={zone.risk_level} />
                  </div>
                  {isMobile && (
                    <div style={{ marginBottom: '10px', display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        onClick={() => setMobileZonePanelOpen(false)}
                        style={{
                          ...btnStyle,
                          fontSize: '0.52rem',
                          padding: '4px 8px',
                        }}
                      >
                        Close
                      </button>
                    </div>
                  )}

                  {selectedZone.risk_summary && (
                    <p style={{ color: 'rgba(255,255,255,0.45)', fontSize: '0.62rem', lineHeight: 1.55, marginBottom: '12px' }}>
                      {selectedZone.risk_summary}
                    </p>
                  )}

                  {/* Tabs */}
                  <div style={{ display: 'flex', gap: '5px', marginBottom: '14px' }}>
                    {(['metrics', 'build', 'result'] as const).map(tab => (
                      <button key={tab} onClick={() => setActiveTab(tab)} style={{
                        flex: 1, padding: '5px 0',
                        background: activeTab === tab ? (tab === 'build' ? 'rgba(251,191,36,0.15)' : 'rgba(144,224,239,0.15)') : 'rgba(255,255,255,0.04)',
                        border: `1px solid ${activeTab === tab ? (tab === 'build' ? 'rgba(251,191,36,0.35)' : 'rgba(144,224,239,0.30)') : 'rgba(255,255,255,0.06)'}`,
                        borderRadius: '6px', cursor: 'pointer',
                        color: activeTab === tab ? (tab === 'build' ? 'rgba(251,191,36,0.95)' : 'rgba(144,224,239,0.90)') : 'rgba(255,255,255,0.40)',
                        fontSize: '0.57rem', fontWeight: 600, letterSpacing: '0.04em', textTransform: 'capitalize', transition: 'all 0.18s',
                      }}>{tab}</button>
                    ))}
                  </div>
                </div>

                {/* ── Scrollable tab content ───────────────────────────────── */}
                <div className="et-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '2px 18px 18px' }}>
                <AnimatePresence mode="wait">

                  {/* ── Metrics ──────────────────────────────────────────── */}
                  {activeTab === 'metrics' && (
                    <motion.div key="metrics" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                      <StatBar label="Sustainability"    value={zone.sustainability_score}  color="#34d399" />
                      <StatBar label="Ecosystem Health"  value={zone.ecosystem_health}      color="#22d3ee" />
                      <StatBar label="Biodiversity"      value={zone.biodiversity_score}    color="#a78bfa" />
                      <StatBar label="Tree Cover %"      value={zone.tree_cover}            color="#4ade80" />
                      <StatBar label="Pollution"         value={zone.pollution_level}       color="#f87171" invert />
                      <StatBar label="Traffic"           value={zone.traffic_level}         color="#fb923c" invert />
                      <StatBar label="Temperature °C"    value={zone.temperature}           max={50} color="#fbbf24" />

                      {selectedZone.top_drivers.length > 0 && (
                        <div style={{ marginTop: '12px' }}>
                          <div style={{ color: 'rgba(144,224,239,0.45)', fontSize: '0.58rem', letterSpacing: '0.10em', textTransform: 'uppercase', marginBottom: '7px' }}>Top Drivers</div>
                          {selectedZone.top_drivers.slice(0, 4).map((d, i) => (
                            <div key={i} style={{ color: 'rgba(255,255,255,0.60)', fontSize: '0.62rem', marginBottom: '4px', paddingLeft: '8px', borderLeft: '2px solid rgba(144,224,239,0.25)' }}>
                              {d}
                            </div>
                          ))}
                        </div>
                      )}
                      {selectedZone.recommended_focus && (
                        <div style={{ marginTop: '10px', padding: '8px 10px', background: 'rgba(52,211,153,0.08)', borderRadius: '7px', border: '1px solid rgba(52,211,153,0.18)' }}>
                          <div style={{ color: 'rgba(52,211,153,0.65)', fontSize: '0.56rem', textTransform: 'uppercase', letterSpacing: '0.10em', marginBottom: '4px' }}>Recommended Focus</div>
                          <div style={{ color: 'rgba(255,255,255,0.70)', fontSize: '0.62rem', lineHeight: 1.5 }}>{selectedZone.recommended_focus}</div>
                        </div>
                      )}
                    </motion.div>
                  )}

                  {/* ── Build ────────────────────────────────────────────── */}
                  {activeTab === 'build' && (
                    <motion.div key="build" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>

                      {/* Type grid */}
                      <div style={{ color: 'rgba(251,191,36,0.55)', fontSize: '0.57rem', letterSpacing: '0.10em', textTransform: 'uppercase', marginBottom: '8px' }}>Construction Type</div>
                      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: '5px', marginBottom: '14px', opacity: drawPhase === 'placing' ? 0.45 : 1, pointerEvents: drawPhase === 'placing' ? 'none' : 'auto' }}>
                        {CONSTRUCTION_TYPES.map(ct => (
                          <button key={ct.id} onClick={() => {
                            setActiveBuildType(ct.id)
                            setBuildParams(Object.fromEntries(ct.params.map(p => [p.key, p.defaultVal])))
                            setBuildResult(null)
                          }} style={{
                            padding: '8px 4px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
                            background: activeBuildType === ct.id ? 'rgba(251,191,36,0.15)' : 'rgba(255,255,255,0.04)',
                            border: `1px solid ${activeBuildType === ct.id ? 'rgba(251,191,36,0.40)' : 'rgba(255,255,255,0.07)'}`,
                            borderRadius: '7px', cursor: 'pointer', transition: 'all 0.16s',
                          }}>
                            <span style={{ color: activeBuildType === ct.id ? '#fbbf24' : 'rgba(255,255,255,0.40)', display: 'flex' }}>{CONSTRUCTION_ICONS[ct.id]}</span>
                            <span style={{ fontSize: '0.48rem', fontWeight: 600, textAlign: 'center', lineHeight: 1.2, color: activeBuildType === ct.id ? 'rgba(251,191,36,0.90)' : 'rgba(255,255,255,0.38)' }}>{ct.name}</span>
                          </button>
                        ))}
                      </div>

                      {/* Parameter sliders */}
                      {CONSTRUCTION_TYPES.find(c => c.id === activeBuildType)?.params.map(p => (
                        <SliderRow key={p.key} label={`${p.label}${p.unit ? ` (${p.unit})` : ''}`}
                          value={buildParams[p.key] ?? p.defaultVal} min={p.min} max={p.max} step={p.step}
                          onChange={v => setBuildParams(prev => ({ ...prev, [p.key]: v }))} accent="#fbbf24" />
                      ))}
                      <SliderRow label="Duration (years)" value={buildDuration} min={1} max={25} onChange={setBuildDuration} accent="#fbbf24" />

                      {/* Draw on globe */}
                      <div style={{ margin: '12px 0 10px', height: '1px', background: 'rgba(251,191,36,0.10)' }} />
                      <div style={{ color: 'rgba(251,191,36,0.40)', fontSize: '0.55rem', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: '7px' }}>
                        Optional: Draw on Globe to measure geometry
                      </div>
                      {drawPhase === 'idle' ? (
                        <button onClick={startDraw} style={{
                          width: '100%', padding: '9px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                          background: 'rgba(251,191,36,0.07)', border: '1px solid rgba(251,191,36,0.25)',
                          borderRadius: '8px', cursor: 'pointer',
                          color: 'rgba(251,191,36,0.70)', fontSize: '0.62rem', fontWeight: 600, letterSpacing: '0.06em',
                          transition: 'all 0.18s', marginBottom: '10px',
                        }}>
                          <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
                            <path d="M10.5 1.5 L12.5 3.5 L5 11 L2 11.5 L2.5 8.5 Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" fill="none"/>
                            <circle cx="2.25" cy="11.75" r="0.6" fill="currentColor"/>
                          </svg>
                          Draw on Globe
                        </button>
                      ) : (
                        <motion.div
                          animate={{ borderColor: ['rgba(251,191,36,0.25)', 'rgba(251,191,36,0.50)', 'rgba(251,191,36,0.25)'] }}
                          transition={{ duration: 1.6, repeat: Infinity }}
                          style={{ padding: '10px 12px', borderRadius: '8px', background: 'rgba(251,191,36,0.05)', border: '1px solid rgba(251,191,36,0.25)', textAlign: 'center', marginBottom: '10px' }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginBottom: '3px' }}>
                            <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#fbbf24', display: 'inline-block' }} />
                            <span style={{ color: '#fbbf24', fontSize: '0.60rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.10em' }}>Drawing Active</span>
                          </div>
                          <div style={{ color: 'rgba(255,255,255,0.38)', fontSize: '0.55rem' }}>
                            Click globe to place points · <strong style={{ color: '#34d399' }}>✓ Done</strong> to apply to sliders
                          </div>
                        </motion.div>
                      )}

                      {/* Geometry badge — shown after drawing */}
                      {resolveResult && drawPhase === 'idle' && (
                        <div style={{ marginBottom: '10px', padding: '7px 10px', background: 'rgba(251,191,36,0.07)', border: '1px solid rgba(251,191,36,0.18)', borderRadius: '7px', display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
                          {resolveResult.derived_length_m    != null && <span style={{ color: 'rgba(255,255,255,0.70)', fontSize: '0.60rem' }}>📏 {(resolveResult.derived_length_m / 1000).toFixed(2)} km</span>}
                          {resolveResult.derived_footprint_acres != null && <span style={{ color: 'rgba(255,255,255,0.70)', fontSize: '0.60rem' }}>📐 {resolveResult.derived_footprint_acres.toFixed(1)} ac</span>}
                          <span style={{ color: 'rgba(255,255,255,0.38)', fontSize: '0.58rem' }}>{drawPoints.length} pts drawn</span>
                        </div>
                      )}

                      {/* Simulate button */}
                      <button onClick={handleBuild} disabled={isBuilding} style={{
                        width: '100%', padding: '11px',
                        background: isBuilding ? 'rgba(251,191,36,0.06)' : 'linear-gradient(135deg, rgba(251,191,36,0.26) 0%, rgba(251,191,36,0.12) 100%)',
                        border: '1px solid rgba(251,191,36,0.40)', borderRadius: '9px',
                        cursor: isBuilding ? 'default' : 'pointer',
                        color: isBuilding ? 'rgba(251,191,36,0.38)' : '#fbbf24',
                        fontSize: '0.70rem', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase',
                        transition: 'all 0.20s', boxShadow: isBuilding ? 'none' : '0 0 22px rgba(251,191,36,0.14)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                      }}>
                        {isBuilding ? 'Simulating…' : (
                          <><svg width="13" height="13" viewBox="0 0 13 13" fill="none"><polygon points="2,1.5 11.5,6.5 2,11.5" fill="currentColor"/></svg>Simulate Infrastructure</>
                        )}
                      </button>

                    </motion.div>
                  )}

                  {/* ── Result ───────────────────────────────────────────── */}
                  {activeTab === 'result' && (
                    <motion.div key="result" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                      {!buildResult && !applyResult ? (
                        <div style={{ color: 'rgba(255,255,255,0.35)', fontSize: '0.65rem', textAlign: 'center', padding: '12px 0' }}>Run a simulation to see results.</div>
                      ) : buildResult ? (
                        /* ── Build simulation result ── */
                        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.30 }}>
                          <div style={{ color: 'rgba(251,191,36,0.55)', fontSize: '0.57rem', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: '9px' }}>Projected Impact</div>
                          <DeltaRow label="Sustainability"  value={buildResult.delta_sustainability}  unit="pts"  />
                          <DeltaRow label="Temperature"     value={-buildResult.delta_temperature}    unit="°C"   />
                          <DeltaRow label="CO₂"            value={-buildResult.delta_co2}            unit="ppm"  />
                          <DeltaRow label="Biodiversity"    value={buildResult.delta_biodiversity}    unit="pts"  />
                          <DeltaRow label="Land Disturbed"  value={-buildResult.land_cleared_sqkm}   unit="sqkm" />
                          <div style={{ margin: '8px 0' }}>
                            <span style={{ color: 'rgba(144,224,239,0.45)', fontSize: '0.58rem', textTransform: 'uppercase' }}>Risk: </span>
                            <RiskBadge level={buildResult.new_risk_level} />
                          </div>
                          <p style={{ color: 'rgba(255,255,255,0.48)', fontSize: '0.62rem', lineHeight: 1.65, fontStyle: 'italic', marginTop: '8px' }}>"{buildResult.narrative}"</p>
                          <div style={{ height: '1px', background: 'rgba(255,255,255,0.06)', margin: '12px 0' }} />

                          {/* PDF actions */}
                          <div style={{ display: 'flex', gap: '6px', marginBottom: '7px' }}>
                            <button onClick={handleViewPDF}
                              style={{ flex: 1, padding: '7px 4px', borderRadius: '7px', cursor: 'pointer', background: 'rgba(144,224,239,0.08)', border: '1px solid rgba(144,224,239,0.22)', color: 'rgba(144,224,239,0.88)', fontSize: '0.58rem', fontWeight: 600, transition: 'all 0.18s' }}>
                              👁 View PDF
                            </button>
                            <button onClick={handleDownloadPDF}
                              style={{ flex: 1, padding: '7px 4px', borderRadius: '7px', cursor: 'pointer', background: 'rgba(144,224,239,0.08)', border: '1px solid rgba(144,224,239,0.22)', color: 'rgba(144,224,239,0.88)', fontSize: '0.58rem', fontWeight: 600, transition: 'all 0.18s' }}>
                              ↓ Download
                            </button>
                          </div>
                        </motion.div>
                      ) : (
                        /* ── Actions simulation result ── */
                        <>
                          <div style={{ marginBottom: '10px' }}>
                            <DeltaRow label="Sustainability"    value={applyResult!.after.sustainability_score - applyResult!.before.sustainability_score} unit="pts" />
                            <DeltaRow label="Ecosystem Health"  value={applyResult!.delta.ecosystem_health}    unit="pts" />
                            <DeltaRow label="Biodiversity"      value={applyResult!.delta.biodiversity_score}  unit="pts" />
                            <DeltaRow label="Tree Cover"        value={applyResult!.delta.tree_cover}          unit="%"   />
                            <DeltaRow label="Pollution"         value={-applyResult!.delta.pollution_level}    unit="pts" />
                            <DeltaRow label="Temperature"       value={-applyResult!.delta.temperature}        unit="°C"  />
                          </div>
                          <div style={{ marginBottom: '10px' }}><span style={{ color: 'rgba(144,224,239,0.45)', fontSize: '0.58rem', textTransform: 'uppercase' }}>Risk: </span><RiskBadge level={applyResult!.risk_level} /></div>
                          {applyResult!.derived_effects.length > 0 && (
                            <div style={{ marginBottom: '10px' }}>
                              <div style={{ color: 'rgba(144,224,239,0.45)', fontSize: '0.56rem', textTransform: 'uppercase', letterSpacing: '0.10em', marginBottom: '6px' }}>Derived Effects</div>
                              {applyResult!.derived_effects.slice(0, 3).map((e, i) => (
                                <div key={i} style={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.60rem', marginBottom: '3px', paddingLeft: '8px', borderLeft: '2px solid rgba(144,224,239,0.25)' }}>{e}</div>
                              ))}
                            </div>
                          )}
                          {applyResult!.summary_text && (
                            <p style={{ color: 'rgba(255,255,255,0.50)', fontSize: '0.62rem', lineHeight: 1.65, fontStyle: 'italic' }}>
                              "{applyResult!.summary_text}"
                            </p>
                          )}
                          <div style={{ height: '1px', background: 'rgba(255,255,255,0.06)', margin: '12px 0' }} />
                          <div style={{ display: 'flex', gap: '6px', marginBottom: '7px' }}>
                            <button onClick={handleViewPDF}
                              style={{ flex: 1, padding: '7px 4px', borderRadius: '7px', cursor: 'pointer', background: 'rgba(144,224,239,0.08)', border: '1px solid rgba(144,224,239,0.22)', color: 'rgba(144,224,239,0.88)', fontSize: '0.58rem', fontWeight: 600 }}>
                              👁 View PDF
                            </button>
                            <button onClick={handleDownloadPDF}
                              style={{ flex: 1, padding: '7px 4px', borderRadius: '7px', cursor: 'pointer', background: 'rgba(144,224,239,0.08)', border: '1px solid rgba(144,224,239,0.22)', color: 'rgba(144,224,239,0.88)', fontSize: '0.58rem', fontWeight: 600 }}>
                              ↓ Download
                            </button>
                          </div>
                        </>
                      )}
                    </motion.div>
                  )}
                  {/* ── AI ───────────────────────────────────────────────── */}
                  {activeTab === 'ai' && (
                    <motion.div key="ai" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>

                      {/* ── Flow 1: AI Plan Builder ─────────────────────────── */}
                      <div style={{ marginBottom: '4px' }}>
                        <div style={{ color: 'rgba(52,211,153,0.55)', fontSize: '0.56rem', letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: '6px' }}>▸ AI Plan Builder</div>
                        <textarea
                          value={planPrompt}
                          onChange={e => setPlanPrompt(e.target.value)}
                          placeholder={'e.g. "Build a 4-lane road from Union Station to O\'Hare, Chicago"'}
                          rows={3}
                          style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', resize: 'none', background: 'rgba(52,211,153,0.04)', border: '1px solid rgba(52,211,153,0.20)', color: 'rgba(255,255,255,0.80)', fontSize: '0.62rem', lineHeight: 1.5, fontFamily: 'inherit', outline: 'none', marginBottom: '7px', boxSizing: 'border-box' }}
                        />
                        {drawPoints.length > 0 && (
                          <div style={{ color: 'rgba(52,211,153,0.55)', fontSize: '0.58rem', marginBottom: '7px' }}>
                            ✓ {drawPoints.length} map point{drawPoints.length > 1 ? 's' : ''} attached
                          </div>
                        )}
                        <button onClick={handlePlanDraft} disabled={planLoading || !planPrompt.trim()}
                          style={{ width: '100%', padding: '8px', borderRadius: '8px', cursor: planLoading || !planPrompt.trim() ? 'default' : 'pointer', background: 'rgba(52,211,153,0.10)', border: '1px solid rgba(52,211,153,0.30)', color: 'rgba(52,211,153,0.90)', fontSize: '0.62rem', fontWeight: 700, transition: 'all 0.18s', opacity: planLoading || !planPrompt.trim() ? 0.55 : 1 }}>
                          {planLoading && !planDraft ? '✦ Analyzing…' : '✦ Analyze with AI'}
                        </button>
                      </div>

                      {planDraft && (
                        <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}
                          style={{ margin: '10px 0', padding: '12px', background: 'rgba(52,211,153,0.04)', border: '1px solid rgba(52,211,153,0.18)', borderRadius: '10px' }}>

                          {/* Header row: type + confidence */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                            <div style={{ color: 'rgba(52,211,153,0.88)', fontSize: '0.64rem', fontWeight: 700, textTransform: 'capitalize' }}>
                              {(planDraft.infrastructure_type ?? 'Unknown').replace(/_/g, ' ')}
                            </div>
                            <div style={{
                              padding: '2px 8px', borderRadius: '999px', fontSize: '0.55rem', fontWeight: 700,
                              background: planDraft.confidence >= 0.65 ? 'rgba(52,211,153,0.15)' : planDraft.confidence >= 0.50 ? 'rgba(251,191,36,0.15)' : 'rgba(248,113,113,0.15)',
                              color:      planDraft.confidence >= 0.65 ? '#34d399' : planDraft.confidence >= 0.50 ? '#fbbf24' : '#f87171',
                            }}>
                              {Math.round(planDraft.confidence * 100)}% confidence
                            </div>
                          </div>

                          {/* Low-confidence warning */}
                          {planDraft.confidence < 0.65 && (
                            <div style={{ padding: '6px 9px', marginBottom: '8px', background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.25)', borderRadius: '6px', color: 'rgba(251,191,36,0.85)', fontSize: '0.58rem', lineHeight: 1.5 }}>
                              ⚠ Low confidence — please confirm the infrastructure type before running.
                            </div>
                          )}

                          {/* Location resolved */}
                          {(planDraft.resolved_location_label ?? planDraft.location_context?.label) && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '7px' }}>
                              <span style={{ fontSize: '0.70rem' }}>📍</span>
                              <span style={{ color: 'rgba(144,224,239,0.80)', fontSize: '0.60rem', fontWeight: 600 }}>
                                {planDraft.resolved_location_label ?? planDraft.location_context?.label}
                              </span>
                              {planDraft.suggested_geometry_points.length >= 2 ? (
                                <span style={{ color: 'rgba(255,165,0,0.70)', fontSize: '0.56rem' }}>
                                  · {planDraft.suggested_geometry_points.length} points placed on map
                                </span>
                              ) : (
                                <span style={{ color: 'rgba(251,191,36,0.60)', fontSize: '0.56rem' }}>
                                  · draw route on map for precision
                                </span>
                              )}
                            </div>
                          )}

                          {/* Summary */}
                          <p style={{ color: 'rgba(255,255,255,0.58)', fontSize: '0.60rem', lineHeight: 1.6, margin: '0 0 8px' }}>{planDraft.planner_summary}</p>

                          {/* Assumptions */}
                          {planDraft.assumptions.length > 0 && (
                            <div style={{ marginBottom: '8px' }}>
                              <div style={{ color: 'rgba(144,224,239,0.45)', fontSize: '0.54rem', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '4px' }}>AI Assumptions</div>
                              {planDraft.assumptions.map((a, i) => <div key={i} style={{ color: 'rgba(255,255,255,0.42)', fontSize: '0.58rem', marginBottom: '2px' }}>· {a}</div>)}
                            </div>
                          )}

                          {/* Extracted details */}
                          {Object.keys(planDraft.infrastructure_details).length > 0 && (
                            <div style={{ marginBottom: '8px' }}>
                              <div style={{ color: 'rgba(144,224,239,0.45)', fontSize: '0.54rem', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '4px' }}>Extracted Details</div>
                              {Object.entries(planDraft.infrastructure_details).map(([k, v]) => (
                                <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.58rem', marginBottom: '2px' }}>
                                  <span style={{ color: 'rgba(255,255,255,0.38)', textTransform: 'capitalize' }}>{k.replace(/_/g, ' ')}</span>
                                  <span style={{ color: 'rgba(144,224,239,0.75)' }}>{String(v)}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Missing fields — required inputs */}
                          {planDraft.missing_fields.length > 0 && (
                            <div style={{ marginBottom: '10px' }}>
                              <div style={{ color: 'rgba(251,191,36,0.70)', fontSize: '0.54rem', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '6px' }}>Fill in missing fields</div>
                              {planDraft.missing_fields.map(field => (
                                <div key={field} style={{ marginBottom: '6px' }}>
                                  <div style={{ color: 'rgba(255,255,255,0.45)', fontSize: '0.58rem', marginBottom: '3px', textTransform: 'capitalize' }}>{field.replace(/_/g, ' ')}</div>
                                  <input
                                    type="text"
                                    value={planMissingValues[field] ?? ''}
                                    onChange={e => setPlanMissingValues(p => ({ ...p, [field]: e.target.value }))}
                                    placeholder="Enter value"
                                    style={{ width: '100%', padding: '6px 9px', borderRadius: '6px', boxSizing: 'border-box', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(251,191,36,0.30)', color: 'rgba(255,255,255,0.82)', fontSize: '0.62rem', outline: 'none', fontFamily: 'inherit' }}
                                  />
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Mitigation commitment selector */}
                          <div style={{ marginBottom: '10px' }}>
                            <div style={{ color: 'rgba(144,224,239,0.45)', fontSize: '0.54rem', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '6px' }}>Mitigation Commitment</div>
                            <div style={{ display: 'flex', gap: '6px' }}>
                              {(['low', 'medium', 'high'] as MitigationCommitment[]).map(m => (
                                <button key={m} onClick={() => setPlanMitigation(m)}
                                  style={{
                                    flex: 1, padding: '5px', borderRadius: '6px', fontSize: '0.58rem', fontWeight: 600, cursor: 'pointer', textTransform: 'capitalize', transition: 'all 0.15s',
                                    background: planMitigation === m ? (m === 'high' ? 'rgba(52,211,153,0.20)' : m === 'medium' ? 'rgba(144,224,239,0.15)' : 'rgba(248,113,113,0.15)') : 'rgba(255,255,255,0.04)',
                                    border: `1px solid ${planMitigation === m ? (m === 'high' ? 'rgba(52,211,153,0.45)' : m === 'medium' ? 'rgba(144,224,239,0.35)' : 'rgba(248,113,113,0.35)') : 'rgba(255,255,255,0.08)'}`,
                                    color: planMitigation === m ? (m === 'high' ? '#34d399' : m === 'medium' ? 'rgba(144,224,239,0.90)' : '#f87171') : 'rgba(255,255,255,0.35)',
                                  }}>
                                  {m}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Run button — disabled if missing fields not filled or not simulation_ready */}
                          {(() => {
                            const allFilled = planDraft.missing_fields.every(f => (planMissingValues[f] ?? '').trim().length > 0)
                            const canRun = planDraft.simulation_ready || allFilled
                            return (
                              <button onClick={handlePlanRun} disabled={planLoading || !canRun}
                                style={{ width: '100%', padding: '9px', borderRadius: '8px', cursor: planLoading || !canRun ? 'default' : 'pointer', background: canRun ? 'linear-gradient(135deg, rgba(52,211,153,0.22) 0%, rgba(52,211,153,0.08) 100%)' : 'rgba(255,255,255,0.04)', border: `1px solid ${canRun ? 'rgba(52,211,153,0.40)' : 'rgba(255,255,255,0.08)'}`, color: canRun ? '#34d399' : 'rgba(255,255,255,0.30)', fontSize: '0.62rem', fontWeight: 700, transition: 'all 0.18s', opacity: planLoading ? 0.6 : 1 }}>
                                {planLoading ? 'Running simulation…' : !canRun ? `Fill ${planDraft.missing_fields.length} missing field${planDraft.missing_fields.length > 1 ? 's' : ''} to run` : '⟶ Run Simulation'}
                              </button>
                            )
                          })()}
                        </motion.div>
                      )}

                      {/* Assessment result */}
                      {planResult && (() => {
                        const sub = planResult.assessment?.submitted_plan
                        const mit = planResult.assessment?.mitigated_plan
                        const rec = planResult.assessment?.recommended_option
                        if (!sub || !mit) return (
                          <div style={{ margin: '10px 0', padding: '10px 12px', background: 'rgba(251,191,36,0.06)', border: '1px solid rgba(251,191,36,0.20)', borderRadius: '8px', color: 'rgba(251,191,36,0.80)', fontSize: '0.60rem' }}>
                            Simulation complete — assessment data unavailable. Try again or adjust your prompt.
                          </div>
                        )
                        return (
                          <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}
                            style={{ margin: '10px 0', padding: '12px', background: 'rgba(52,211,153,0.04)', border: '1px solid rgba(52,211,153,0.22)', borderRadius: '10px' }}>
                            <div style={{ color: 'rgba(52,211,153,0.65)', fontSize: '0.55rem', textTransform: 'uppercase', letterSpacing: '0.10em', marginBottom: '8px' }}>Assessment Result</div>

                            {/* Score comparison */}
                            <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                              <div style={{ flex: 1, padding: '8px', background: 'rgba(255,255,255,0.04)', borderRadius: '8px', textAlign: 'center' }}>
                                <div style={{ color: 'rgba(255,255,255,0.35)', fontSize: '0.53rem', marginBottom: '4px' }}>Without Mitigation</div>
                                <div style={{ color: '#f87171', fontSize: '0.92rem', fontWeight: 700 }}>{(sub.sustainability_score ?? 0).toFixed(0)}</div>
                                <div style={{ color: 'rgba(255,255,255,0.30)', fontSize: '0.52rem', marginTop: '2px' }}>{sub.risk_level ?? '—'}</div>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', color: 'rgba(255,255,255,0.25)', fontSize: '0.80rem' }}>→</div>
                              <div style={{ flex: 1, padding: '8px', background: 'rgba(52,211,153,0.06)', borderRadius: '8px', textAlign: 'center' }}>
                                <div style={{ color: 'rgba(52,211,153,0.55)', fontSize: '0.53rem', marginBottom: '4px' }}>With Mitigation</div>
                                <div style={{ color: '#34d399', fontSize: '0.92rem', fontWeight: 700 }}>{(mit.sustainability_score ?? 0).toFixed(0)}</div>
                                <div style={{ color: 'rgba(52,211,153,0.45)', fontSize: '0.52rem', marginTop: '2px' }}>{mit.risk_level ?? '—'}</div>
                              </div>
                            </div>

                            {/* Recommendation badge */}
                            {rec && (
                              <div style={{ marginBottom: '8px' }}>
                                <span style={{
                                  padding: '3px 10px', borderRadius: '999px', fontSize: '0.56rem', fontWeight: 700, textTransform: 'capitalize',
                                  background: rec === 'recommended' ? 'rgba(52,211,153,0.15)' : rec === 'conditional' ? 'rgba(251,191,36,0.15)' : 'rgba(248,113,113,0.15)',
                                  color:      rec === 'recommended' ? '#34d399' : rec === 'conditional' ? '#fbbf24' : '#f87171',
                                }}>
                                  {rec.replace(/_/g, ' ')}
                                </span>
                              </div>
                            )}

                            {planResult.assessment?.comparison_summary && (
                              <p style={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.60rem', lineHeight: 1.6, margin: '0 0 8px' }}>{planResult.assessment.comparison_summary}</p>
                            )}

                            {/* Required mitigations */}
                            {(mit.required_mitigations ?? []).length > 0 && (
                              <div style={{ marginTop: '6px' }}>
                                <div style={{ color: 'rgba(251,191,36,0.55)', fontSize: '0.54rem', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '4px' }}>Required Mitigations</div>
                                {mit.required_mitigations!.map((m, i) => (
                                  <div key={i} style={{ color: 'rgba(251,191,36,0.75)', fontSize: '0.58rem', marginBottom: '2px' }}>· {m}</div>
                                ))}
                              </div>
                            )}
                          </motion.div>
                        )
                      })()}

                      {planError && <div style={{ color: '#f87171', fontSize: '0.60rem', marginBottom: '10px' }}>{planError}</div>}

                      <div style={{ height: '1px', background: 'rgba(144,224,239,0.08)', margin: '12px 0' }} />

                      {/* ── Flow 2 + Zone Explainer — shared prompt ─────────── */}
                      <div style={{ marginBottom: '14px' }}>
                        <div style={{ color: 'rgba(144,224,239,0.45)', fontSize: '0.56rem', letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: '6px' }}>▸ Ask AI About This Zone</div>
                        <textarea value={aiQuestion} onChange={e => setAiQuestion(e.target.value)}
                          placeholder={'e.g. "Reduce pollution by 30% in 5 years" or "What are the main risks here?"'}
                          rows={2}
                          style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', resize: 'none', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(144,224,239,0.14)', color: 'rgba(255,255,255,0.75)', fontSize: '0.62rem', lineHeight: 1.5, fontFamily: 'inherit', outline: 'none', marginBottom: '7px', boxSizing: 'border-box' }}
                        />
                        <div style={{ display: 'flex', gap: '6px', marginBottom: '6px' }}>
                          <button onClick={handleExplainZone} disabled={aiLoading || !zone} style={{ flex: 1, padding: '8px', borderRadius: '8px', cursor: aiLoading || !zone ? 'default' : 'pointer', background: 'rgba(144,224,239,0.08)', border: '1px solid rgba(144,224,239,0.22)', color: 'rgba(144,224,239,0.80)', fontSize: '0.60rem', fontWeight: 600, opacity: aiLoading || !zone ? 0.55 : 1 }}>
                            {aiLoading && !aiSuggestions ? 'Thinking…' : '✦ Explain'}
                          </button>
                          <button onClick={handleSuggestImprovements} disabled={aiLoading || !zone} style={{ flex: 1, padding: '8px', borderRadius: '8px', cursor: aiLoading || !zone ? 'default' : 'pointer', background: 'rgba(167,139,250,0.08)', border: '1px solid rgba(167,139,250,0.22)', color: 'rgba(167,139,250,0.80)', fontSize: '0.60rem', fontWeight: 600, opacity: aiLoading || !zone ? 0.55 : 1 }}>
                            {aiLoading && !aiExplanation ? 'Thinking…' : '⟳ Suggest'}
                          </button>
                        </div>
                        <button onClick={handleGenerateReport} disabled={aiLoading || !zone}
                          style={{ width: '100%', padding: '8px', borderRadius: '8px', cursor: aiLoading || !zone ? 'default' : 'pointer', background: 'rgba(167,139,250,0.08)', border: '1px solid rgba(167,139,250,0.28)', color: 'rgba(167,139,250,0.90)', fontSize: '0.62rem', fontWeight: 700, transition: 'all 0.18s', opacity: aiLoading || !zone ? 0.55 : 1 }}>
                          {aiLoading && !aiExplanation && !aiSuggestions ? 'Generating…' : '⬡ Simulate & Generate Report'}
                        </button>
                        {aiReport && (
                          <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}
                            style={{ marginTop: '10px', padding: '10px 12px', background: 'rgba(167,139,250,0.04)', border: '1px solid rgba(167,139,250,0.14)', borderRadius: '8px' }}>
                            <p style={{ color: 'rgba(255,255,255,0.68)', fontSize: '0.62rem', lineHeight: 1.65, margin: '0 0 8px' }}>{aiReport.report_text}</p>
                            {aiReport.key_findings.length > 0 && (
                              <div style={{ marginBottom: '8px' }}>
                                <div style={{ color: 'rgba(167,139,250,0.55)', fontSize: '0.55rem', textTransform: 'uppercase', letterSpacing: '0.10em', marginBottom: '5px' }}>Key Findings</div>
                                {aiReport.key_findings.map((f, i) => <div key={i} style={{ color: 'rgba(167,139,250,0.80)', fontSize: '0.60rem', marginBottom: '3px' }}>· {f}</div>)}
                              </div>
                            )}
                            {aiReport.recommendations.map((r, i) => (
                              <div key={i} style={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.60rem', marginBottom: '3px', paddingLeft: '8px', borderLeft: '2px solid rgba(167,139,250,0.25)' }}>{r}</div>
                            ))}
                            {aiReport.pdf_url && (
                              <a href={aiReport.pdf_url} download target="_blank" rel="noreferrer"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', marginTop: '10px', padding: '7px 14px', borderRadius: '8px', background: 'rgba(167,139,250,0.12)', border: '1px solid rgba(167,139,250,0.30)', color: 'rgba(167,139,250,0.90)', fontSize: '0.60rem', fontWeight: 700, textDecoration: 'none' }}>
                                ↓ Download PDF Report
                              </a>
                            )}
                          </motion.div>
                        )}
                        {aiExplanation && (
                          <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}
                            style={{ marginTop: '10px', padding: '10px 12px', background: 'rgba(144,224,239,0.05)', border: '1px solid rgba(144,224,239,0.12)', borderRadius: '8px' }}>
                            <p style={{ color: 'rgba(255,255,255,0.72)', fontSize: '0.62rem', lineHeight: 1.65, margin: '0 0 8px' }}>{aiExplanation.answer}</p>
                            {aiExplanation.bullets.map((b, i) => <div key={i} style={{ color: 'rgba(255,255,255,0.50)', fontSize: '0.60rem', marginBottom: '2px' }}>· {b}</div>)}
                            {aiExplanation.recommended_actions.length > 0 && (
                              <div style={{ marginTop: '8px' }}>
                                <div style={{ color: 'rgba(52,211,153,0.55)', fontSize: '0.54rem', textTransform: 'uppercase', marginBottom: '4px' }}>Recommended</div>
                                {aiExplanation.recommended_actions.map((a, i) => <div key={i} style={{ color: 'rgba(52,211,153,0.80)', fontSize: '0.58rem', marginBottom: '2px' }}>→ {a}</div>)}
                              </div>
                            )}
                          </motion.div>
                        )}
                        {aiSuggestions && (
                          <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}
                            style={{ marginTop: '10px', padding: '10px 12px', background: 'rgba(167,139,250,0.05)', border: '1px solid rgba(167,139,250,0.14)', borderRadius: '8px' }}>
                            <p style={{ color: 'rgba(255,255,255,0.72)', fontSize: '0.62rem', lineHeight: 1.65, margin: 0, whiteSpace: 'pre-wrap' }}>{aiSuggestions.analysis}</p>
                          </motion.div>
                        )}
                      </div>

                      {aiError && <div style={{ marginTop: '6px', color: '#f87171', fontSize: '0.60rem' }}>{aiError}</div>}
                    </motion.div>
                  )}

                </AnimatePresence>
                </div>{/* end scrollable content */}
              </GlassPanel>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Floating AI Assistant (global) ─────────────────────────────── */}
        <div
          style={{
            position: 'absolute',
            top: isMobile ? '50px' : `${AI_PANEL_TOP}px`,
            right: `${aiLauncherRight}px`,
            zIndex: 12,
            pointerEvents: 'auto',
            transition: 'right 0.22s ease',
          }}
        >
          <button
            onClick={() => {
              setAiAssistantOpen(prev => {
                const next = !prev
                if (isMobile && next) {
                  setMobileWorldPanelOpen(false)
                  setMobileZonePanelOpen(false)
                }
                return next
              })
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: isMobile ? '40px' : '44px',
              height: isMobile ? '40px' : '44px',
              padding: 0,
              borderRadius: '999px',
              background: aiAssistantOpen
                ? 'linear-gradient(135deg, rgba(167,139,250,0.22) 0%, rgba(167,139,250,0.10) 100%)'
                : 'rgba(6, 30, 46, 0.88)',
              border: `1px solid ${aiAssistantOpen ? 'rgba(167,139,250,0.45)' : 'rgba(167,139,250,0.25)'}`,
              color: aiAssistantOpen ? 'rgba(196,181,253,0.95)' : 'rgba(196,181,253,0.82)',
              fontSize: isMobile ? '0.60rem' : '0.66rem',
              fontWeight: 800,
              letterSpacing: '0.06em',
              cursor: 'pointer',
              boxShadow: aiAssistantOpen ? '0 0 26px rgba(167,139,250,0.28)' : '0 0 16px rgba(167,139,250,0.18)',
              transition: 'all 0.2s ease',
            }}
            aria-expanded={aiAssistantOpen}
            aria-label="Toggle AI assistant"
            title="Open AI Assistant"
          >
            AI
          </button>
        </div>

        <AnimatePresence>
          {aiAssistantOpen && (
            <motion.div
              key="global-ai-assistant"
              initial={{ opacity: 0, y: -10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              style={{
                position: 'absolute',
                top: `${AI_PANEL_TOP}px`,
                right: isMobile ? '8px' : '20px',
                width: isMobile ? 'calc(100vw - 16px)' : '300px',
                height: isMobile ? 'min(56vh, 420px)' : `${AI_PANEL_HEIGHT}px`,
                pointerEvents: 'auto',
                zIndex: 12,
              }}
            >
              <GlassPanel style={{ padding: '0', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <div style={{ padding: '12px 14px', borderBottom: '1px solid rgba(167,139,250,0.14)', background: 'rgba(15,10,32,0.35)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ color: 'rgba(167,139,250,0.88)', fontSize: '0.64rem', fontWeight: 700, letterSpacing: '0.10em', textTransform: 'uppercase' }}>
                      Earth Twin AI
                    </div>
                    <div style={{ color: 'rgba(255,255,255,0.45)', fontSize: '0.56rem' }}>
                      {zone ? `Context: ${searchedLocation?.label ?? zone.name}` : 'Global context'}
                    </div>
                  </div>
                  <button
                    onClick={() => setAiAssistantOpen(false)}
                    style={{
                      background: 'rgba(255,255,255,0.04)',
                      border: '1px solid rgba(255,255,255,0.10)',
                      borderRadius: '999px',
                      color: 'rgba(255,255,255,0.60)',
                      fontSize: '0.58rem',
                      padding: '4px 10px',
                      cursor: 'pointer',
                    }}
                  >
                    Close
                  </button>
                </div>

                <div className="et-scroll" style={{ flex: 1, overflowY: 'auto', padding: '12px 14px 14px' }}>
                  {/* Plan Builder */}
                  <div style={{ marginBottom: '12px' }}>
                    <div style={{ color: 'rgba(52,211,153,0.55)', fontSize: '0.56rem', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: '6px' }}>
                      ▸ AI Plan Builder
                    </div>
                    <textarea
                      value={planPrompt}
                      onChange={e => setPlanPrompt(e.target.value)}
                      placeholder={'e.g. "Build a 4-lane road from Union Station to O\'Hare, Chicago"'}
                      rows={3}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', resize: 'none', background: 'rgba(52,211,153,0.04)', border: '1px solid rgba(52,211,153,0.20)', color: 'rgba(255,255,255,0.80)', fontSize: '0.62rem', lineHeight: 1.5, fontFamily: 'inherit', outline: 'none', marginBottom: '7px', boxSizing: 'border-box' }}
                    />
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        onClick={handlePlanDraft}
                        disabled={planLoading || !planPrompt.trim()}
                        style={{ flex: 1, padding: '8px', borderRadius: '8px', cursor: planLoading || !planPrompt.trim() ? 'default' : 'pointer', background: 'rgba(52,211,153,0.10)', border: '1px solid rgba(52,211,153,0.30)', color: 'rgba(52,211,153,0.90)', fontSize: '0.60rem', fontWeight: 700, opacity: planLoading || !planPrompt.trim() ? 0.55 : 1 }}
                      >
                        {planLoading && !planDraft ? 'Analyzing…' : 'Analyze'}
                      </button>
                      <button
                        onClick={handlePlanRun}
                        disabled={
                          planLoading ||
                          !planDraft ||
                          (!planDraft.simulation_ready &&
                            planDraft.missing_fields.some(field => !(planMissingValues[field] ?? '').trim()))
                        }
                        style={{
                          flex: 1,
                          padding: '8px',
                          borderRadius: '8px',
                          cursor:
                            planLoading ||
                            !planDraft ||
                            (!planDraft.simulation_ready &&
                              planDraft.missing_fields.some(field => !(planMissingValues[field] ?? '').trim()))
                              ? 'default'
                              : 'pointer',
                          background: 'rgba(52,211,153,0.10)',
                          border: '1px solid rgba(52,211,153,0.30)',
                          color: 'rgba(52,211,153,0.90)',
                          fontSize: '0.60rem',
                          fontWeight: 700,
                          opacity:
                            planLoading ||
                            !planDraft ||
                            (!planDraft.simulation_ready &&
                              planDraft.missing_fields.some(field => !(planMissingValues[field] ?? '').trim()))
                              ? 0.55
                              : 1,
                        }}
                      >
                        {planLoading && !!planDraft
                          ? 'Running…'
                          : planDraft &&
                              !planDraft.simulation_ready &&
                              planDraft.missing_fields.some(field => !(planMissingValues[field] ?? '').trim())
                            ? 'Fill required fields'
                            : 'Run'}
                      </button>
                    </div>

                    {planDraft && (
                      <div style={{ marginTop: '8px', padding: '8px 10px', borderRadius: '8px', background: 'rgba(52,211,153,0.05)', border: '1px solid rgba(52,211,153,0.16)' }}>
                        <div style={{ color: 'rgba(52,211,153,0.80)', fontSize: '0.58rem', textTransform: 'capitalize', marginBottom: '3px' }}>
                          {(planDraft.infrastructure_type ?? 'unknown').replace(/_/g, ' ')} · {Math.round(planDraft.confidence * 100)}% confidence
                        </div>
                        <div style={{ color: 'rgba(255,255,255,0.56)', fontSize: '0.58rem', lineHeight: 1.55 }}>
                          {planDraft.planner_summary}
                        </div>
                        {planDraft.missing_fields.length > 0 && (
                          <div style={{ marginTop: '6px' }}>
                            <div style={{ color: 'rgba(251,191,36,0.72)', fontSize: '0.54rem', marginBottom: '4px' }}>
                              Missing fields
                            </div>
                            {planDraft.missing_fields.map(field => (
                              <input
                                key={field}
                                type="text"
                                value={planMissingValues[field] ?? ''}
                                onChange={e => setPlanMissingValues(p => ({ ...p, [field]: e.target.value }))}
                                placeholder={field.replace(/_/g, ' ')}
                                style={{ width: '100%', marginBottom: '4px', padding: '6px 8px', borderRadius: '6px', boxSizing: 'border-box', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(251,191,36,0.30)', color: 'rgba(255,255,255,0.82)', fontSize: '0.58rem', outline: 'none', fontFamily: 'inherit' }}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {planResult && (
                      <div style={{ marginTop: '8px', padding: '8px 10px', borderRadius: '8px', background: 'rgba(52,211,153,0.05)', border: '1px solid rgba(52,211,153,0.16)' }}>
                        <div style={{ color: 'rgba(52,211,153,0.78)', fontSize: '0.56rem', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '4px' }}>
                          Assessment
                        </div>
                        <div style={{ color: 'rgba(255,255,255,0.72)', fontSize: '0.60rem', marginBottom: '3px' }}>
                          {(planResult.assessment.submitted_plan.sustainability_score ?? 0).toFixed(0)} → {(planResult.assessment.mitigated_plan.sustainability_score ?? 0).toFixed(0)}
                        </div>
                        <div style={{ color: 'rgba(255,255,255,0.50)', fontSize: '0.58rem', lineHeight: 1.55 }}>
                          {planResult.assessment.comparison_summary}
                        </div>
                      </div>
                    )}
                  </div>

                  <div style={{ height: '1px', background: 'rgba(144,224,239,0.08)', margin: '10px 0 12px' }} />

                  {/* Assistant Chat */}
                  <div style={{ marginBottom: '8px' }}>
                    <div style={{ color: 'rgba(144,224,239,0.45)', fontSize: '0.56rem', letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: '6px' }}>
                      ▸ Ask AI
                    </div>
                    <textarea
                      value={aiQuestion}
                      onChange={e => setAiQuestion(e.target.value)}
                      placeholder={'e.g. "What are the top risks right now?"'}
                      rows={2}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', resize: 'none', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(144,224,239,0.14)', color: 'rgba(255,255,255,0.75)', fontSize: '0.62rem', lineHeight: 1.5, fontFamily: 'inherit', outline: 'none', marginBottom: '7px', boxSizing: 'border-box' }}
                    />
                    <div style={{ display: 'flex', gap: '6px', marginBottom: '6px' }}>
                      <button onClick={handleExplainZone} disabled={aiLoading} style={{ flex: 1, padding: '8px', borderRadius: '8px', cursor: aiLoading ? 'default' : 'pointer', background: 'rgba(144,224,239,0.08)', border: '1px solid rgba(144,224,239,0.22)', color: 'rgba(144,224,239,0.80)', fontSize: '0.60rem', fontWeight: 600, opacity: aiLoading ? 0.55 : 1 }}>
                        {aiLoading ? 'Thinking…' : 'Explain'}
                      </button>
                      <button onClick={handleSuggestImprovements} disabled={aiLoading} style={{ flex: 1, padding: '8px', borderRadius: '8px', cursor: aiLoading ? 'default' : 'pointer', background: 'rgba(167,139,250,0.08)', border: '1px solid rgba(167,139,250,0.22)', color: 'rgba(167,139,250,0.80)', fontSize: '0.60rem', fontWeight: 600, opacity: aiLoading ? 0.55 : 1 }}>
                        {aiLoading ? 'Thinking…' : 'Suggest'}
                      </button>
                    </div>
                    <button onClick={handleGenerateReport} disabled={aiLoading}
                      style={{ width: '100%', padding: '8px', borderRadius: '8px', cursor: aiLoading ? 'default' : 'pointer', background: 'rgba(167,139,250,0.08)', border: '1px solid rgba(167,139,250,0.28)', color: 'rgba(167,139,250,0.90)', fontSize: '0.62rem', fontWeight: 700, opacity: aiLoading ? 0.55 : 1 }}>
                      {aiLoading ? 'Generating…' : 'Simulate & Generate Report'}
                    </button>
                  </div>

                  {aiReport && (
                    <div style={{ marginTop: '10px', padding: '10px 12px', background: 'rgba(167,139,250,0.04)', border: '1px solid rgba(167,139,250,0.14)', borderRadius: '8px' }}>
                      <p style={{ color: 'rgba(255,255,255,0.68)', fontSize: '0.62rem', lineHeight: 1.65, margin: '0 0 8px' }}>{aiReport.report_text}</p>
                      {aiReport.key_findings.map((f, i) => <div key={i} style={{ color: 'rgba(167,139,250,0.80)', fontSize: '0.60rem', marginBottom: '3px' }}>· {f}</div>)}
                      {aiReport.recommendations.map((r, i) => <div key={i} style={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.60rem', marginBottom: '3px' }}>→ {r}</div>)}
                      {aiReport.pdf_url && (
                        <a href={aiReport.pdf_url} download target="_blank" rel="noreferrer"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', marginTop: '8px', padding: '6px 11px', borderRadius: '8px', background: 'rgba(167,139,250,0.12)', border: '1px solid rgba(167,139,250,0.30)', color: 'rgba(167,139,250,0.90)', fontSize: '0.58rem', fontWeight: 700, textDecoration: 'none' }}>
                          Download PDF
                        </a>
                      )}
                    </div>
                  )}

                  {aiExplanation && (
                    <div style={{ marginTop: '10px', padding: '10px 12px', background: 'rgba(144,224,239,0.05)', border: '1px solid rgba(144,224,239,0.12)', borderRadius: '8px' }}>
                      <p style={{ color: 'rgba(255,255,255,0.72)', fontSize: '0.62rem', lineHeight: 1.65, margin: '0 0 8px' }}>{aiExplanation.answer}</p>
                      {aiExplanation.bullets.map((b, i) => <div key={i} style={{ color: 'rgba(255,255,255,0.50)', fontSize: '0.60rem', marginBottom: '2px' }}>· {b}</div>)}
                    </div>
                  )}

                  {aiSuggestions && (
                    <div style={{ marginTop: '10px', padding: '10px 12px', background: 'rgba(167,139,250,0.05)', border: '1px solid rgba(167,139,250,0.14)', borderRadius: '8px' }}>
                      <p style={{ color: 'rgba(255,255,255,0.72)', fontSize: '0.62rem', lineHeight: 1.65, margin: 0, whiteSpace: 'pre-wrap' }}>{aiSuggestions.analysis}</p>
                    </div>
                  )}

                  {aiError && <div style={{ marginTop: '8px', color: '#f87171', fontSize: '0.60rem' }}>{aiError}</div>}
                </div>
              </GlassPanel>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Draw-on-map HUD ─────────────────────────────────────────────── */}
        {drawMode && <style>{'.cesium-viewer canvas { cursor: crosshair !important; }'}</style>}
        <AnimatePresence>
          {drawMode && (
            <motion.div
              key="draw-hud"
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0,  scale: 1.00 }}
              exit={{    opacity: 0, y: 14, scale: 0.96 }}
              transition={{ duration: 0.30, ease: [0.25, 0.46, 0.45, 0.94] }}
              style={{
                position: 'absolute',
                bottom: isMobile ? '14px' : '44px',
                left: isMobile ? '8px' : '50%',
                right: isMobile ? '8px' : undefined,
                transform: isMobile ? undefined : 'translateX(-50%)',
                pointerEvents: 'auto',
                zIndex: 10,
              }}
            >
              <div style={{
                background: 'rgba(4,16,28,0.90)', backdropFilter: 'blur(26px)', WebkitBackdropFilter: 'blur(26px)',
                border: '1px solid rgba(251,191,36,0.40)', borderRadius: '18px',
                padding: isMobile ? '10px 12px' : '14px 22px',
                display: 'flex',
                flexDirection: isMobile ? 'column' : 'row',
                alignItems: isMobile ? 'stretch' : 'center',
                gap: isMobile ? '10px' : '20px',
                boxShadow: '0 10px 50px rgba(0,0,0,0.65), 0 0 28px rgba(251,191,36,0.10)',
              }}>
                {/* Label + tool */}
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '3px' }}>
                    <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#fbbf24', boxShadow: '0 0 8px #fbbf24', display: 'inline-block', animation: 'pulse 1.4s ease-in-out infinite' }} />
                    <span style={{ color: '#fbbf24', fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase' }}>
                      Drawing · {CONSTRUCTION_TYPES.find(c => c.id === activeBuildType)?.name ?? activeBuildType}
                    </span>
                  </div>
                  <div style={{ color: 'rgba(255,255,255,0.38)', fontSize: '0.57rem' }}>
                    {(() => {
                      const minPts = drawTool === 'line' ? 2 : 3
                      const need   = Math.max(0, minPts - drawPoints.length)
                      return need > 0 ? `Click globe to place ${need} more point${need > 1 ? 's' : ''}` : `${drawPoints.length} pts · ready to assess`
                    })()}
                  </div>
                </div>

                {/* Point indicator dots */}
                <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
                  {drawPoints.map((_, i) => (
                    <span key={i} style={{ width: '9px', height: '9px', borderRadius: '50%', background: '#fbbf24', boxShadow: '0 0 7px #fbbf24aa' }} />
                  ))}
                  {Array.from({ length: Math.max(0, (drawTool === 'line' ? 2 : 3) - drawPoints.length) }).map((_, i) => (
                    <span key={`e${i}`} style={{ width: '9px', height: '9px', borderRadius: '50%', background: 'rgba(251,191,36,0.20)', border: '1px dashed rgba(251,191,36,0.50)' }} />
                  ))}
                </div>

                {/* Resolve preview (brief) */}
                {resolveResult && !isMobile && (
                  <div style={{ padding: '5px 10px', background: 'rgba(251,191,36,0.10)', border: '1px solid rgba(251,191,36,0.25)', borderRadius: '8px' }}>
                    {resolveResult.derived_length_m    != null && <div style={{ color: 'rgba(255,255,255,0.75)', fontSize: '0.58rem' }}>{(resolveResult.derived_length_m / 1000).toFixed(2)} km</div>}
                    {resolveResult.derived_area_sq_m   != null && <div style={{ color: 'rgba(255,255,255,0.75)', fontSize: '0.58rem' }}>{(resolveResult.derived_area_sq_m / 10000).toFixed(1)} ha</div>}
                    {resolveResult.derived_footprint_acres != null && <div style={{ color: 'rgba(255,255,255,0.75)', fontSize: '0.58rem' }}>{resolveResult.derived_footprint_acres.toFixed(1)} acres</div>}
                  </div>
                )}

                {/* Controls */}
                <div style={{ display: 'flex', gap: '7px', alignItems: 'center', justifyContent: isMobile ? 'space-between' : 'flex-start' }}>
                  {/* Undo last point */}
                  <button onClick={undoLastPoint} disabled={drawPoints.length === 0} title="Undo last point" style={{
                    padding: '7px 11px', borderRadius: '8px', cursor: drawPoints.length === 0 ? 'default' : 'pointer',
                    background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)',
                    color: drawPoints.length === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.70)',
                    fontSize: '0.60rem', fontWeight: 600, transition: 'all 0.16s',
                  }}>↩</button>

                  {/* Cancel — wipes everything */}
                  <button onClick={cancelDraw} title="Cancel drawing" style={{
                    padding: '7px 12px', borderRadius: '8px', cursor: 'pointer',
                    background: 'rgba(248,113,113,0.10)', border: '1px solid rgba(248,113,113,0.28)',
                    color: 'rgba(248,113,113,0.80)', fontSize: '0.60rem', fontWeight: 600, transition: 'all 0.16s',
                  }}>✕</button>

                  {/* Tick — locks geometry, enters review phase */}
                  <motion.button
                    onClick={finishDraw}
                    disabled={drawPoints.length < (drawTool === 'line' ? 2 : 3)}
                    animate={drawPoints.length >= (drawTool === 'line' ? 2 : 3)
                      ? { scale: [1, 1.06, 1], boxShadow: ['0 0 0px rgba(52,211,153,0)', '0 0 22px rgba(52,211,153,0.45)', '0 0 12px rgba(52,211,153,0.25)'] }
                      : {}}
                    transition={{ duration: 0.5, repeat: Infinity, repeatDelay: 1.8 }}
                    style={{
                      padding: '7px 18px', borderRadius: '9px',
                      cursor: drawPoints.length < (drawTool === 'line' ? 2 : 3) ? 'default' : 'pointer',
                      background: drawPoints.length >= (drawTool === 'line' ? 2 : 3)
                        ? 'linear-gradient(135deg, rgba(52,211,153,0.28) 0%, rgba(52,211,153,0.14) 100%)'
                        : 'rgba(52,211,153,0.06)',
                      border: `1px solid ${drawPoints.length >= (drawTool === 'line' ? 2 : 3) ? 'rgba(52,211,153,0.55)' : 'rgba(52,211,153,0.18)'}`,
                      color: drawPoints.length >= (drawTool === 'line' ? 2 : 3) ? '#34d399' : 'rgba(52,211,153,0.30)',
                      fontSize: '0.68rem', fontWeight: 800, letterSpacing: '0.04em', transition: 'background 0.2s, border-color 0.2s, color 0.2s',
                      display: 'flex', alignItems: 'center', gap: '6px',
                    }}
                  >
                    <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
                      <path d="M2 6.5 L5.5 10 L11 3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    Done
                  </motion.button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.0, duration: 0.5 }}
          style={{ position: 'absolute', bottom: '16px', left: '50%', transform: 'translateX(-50%)', color: 'rgba(144,224,239,0.18)', fontSize: '0.55rem', letterSpacing: '0.16em', textTransform: 'uppercase', whiteSpace: 'nowrap', display: isMobile ? 'none' : 'block' }}
        >
          Earth Twin · CesiumJS · Bing Imagery · OSM Buildings
        </motion.div>

        {/* ── Sign In Modal ────────────────────────────────────────────────── */}
        <AnimatePresence>
          {showSignIn && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(6px)', pointerEvents: 'auto' }}
              onClick={e => { if (e.target === e.currentTarget) { setShowSignIn(false); setAuthError(null) } }}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 18 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94 }}
                transition={{ duration: 0.28, ease: [0.25, 0.46, 0.45, 0.94] }}
                style={{ background: 'rgba(4,22,38,0.96)', border: '1px solid rgba(144,224,239,0.18)', borderRadius: '18px', padding: isMobile ? '20px 16px' : '32px 28px', width: isMobile ? 'calc(100vw - 24px)' : '340px', maxWidth: '340px', boxShadow: '0 24px 80px rgba(0,0,0,0.70)' }}
              >
                <div style={{ color: 'rgba(144,224,239,0.55)', fontSize: '0.58rem', letterSpacing: '0.18em', textTransform: 'uppercase', marginBottom: '6px' }}>Earth Twin</div>
                <h2 style={{ color: '#fff', fontSize: '1.25rem', fontWeight: 800, letterSpacing: '-0.02em', margin: '0 0 6px' }}>{authMode === 'sign_in' ? 'Sign In' : 'Create Account'}</h2>
                <p style={{ color: 'rgba(255,255,255,0.40)', fontSize: '0.62rem', lineHeight: 1.6, margin: '0 0 22px' }}>
                  Use Supabase auth to sync your account and access personalized simulation features.
                </p>
                <div style={{ marginBottom: '12px' }}>
                  <div style={{ color: 'rgba(144,224,239,0.50)', fontSize: '0.58rem', letterSpacing: '0.10em', textTransform: 'uppercase', marginBottom: '6px' }}>Email</div>
                  <input
                    type="email"
                    value={authEmail}
                    onChange={e => setAuthEmail(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') handleAuthSubmit() }}
                    placeholder="eyJ…"
                    style={{
                      width: '100%', padding: '10px 12px', borderRadius: '8px', boxSizing: 'border-box',
                      background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(144,224,239,0.18)',
                      color: 'rgba(255,255,255,0.80)', fontSize: '0.65rem', fontFamily: 'monospace', outline: 'none',
                    }}
                  />
                </div>
                <div style={{ marginBottom: '12px' }}>
                  <div style={{ color: 'rgba(144,224,239,0.50)', fontSize: '0.58rem', letterSpacing: '0.10em', textTransform: 'uppercase', marginBottom: '6px' }}>Password</div>
                  <input
                    type="password"
                    value={authPassword}
                    onChange={e => setAuthPassword(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') handleAuthSubmit() }}
                    placeholder="Minimum 6 characters"
                    style={{
                      width: '100%', padding: '10px 12px', borderRadius: '8px', boxSizing: 'border-box',
                      background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(144,224,239,0.18)',
                      color: 'rgba(255,255,255,0.80)', fontSize: '0.65rem', outline: 'none',
                    }}
                  />
                </div>
                {!isSupabaseConfigured && <div style={{ color: '#fbbf24', fontSize: '0.60rem', lineHeight: 1.6, marginBottom: '10px' }}>Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to enable frontend login.</div>}
                <button onClick={() => { setAuthMode(authMode === 'sign_in' ? 'sign_up' : 'sign_in'); setAuthError(null); setAuthNotice(null) }} style={{ marginBottom: '12px', background: 'transparent', border: 'none', padding: 0, color: 'rgba(144,224,239,0.70)', fontSize: '0.60rem', cursor: 'pointer' }}>
                  {authMode === 'sign_in' ? 'Need an account? Create one' : 'Already have an account? Sign in'}
                </button>
                {authNotice && <div style={{ color: '#34d399', fontSize: '0.60rem', marginBottom: '10px' }}>{authNotice}</div>}
                {authError && <div style={{ color: '#f87171', fontSize: '0.60rem', marginBottom: '10px' }}>{authError}</div>}
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button onClick={() => { setShowSignIn(false); setAuthError(null); setAuthNotice(null); setAuthEmail(''); setAuthPassword('') }} style={{ flex: 1, padding: '10px', borderRadius: '8px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.10)', color: 'rgba(255,255,255,0.50)', fontSize: '0.62rem', cursor: 'pointer' }}>
                    Cancel
                  </button>
                  <button onClick={handleAuthSubmit} disabled={authLoading || !authEmail.trim() || !authPassword.trim() || !isSupabaseConfigured} style={{ flex: 2, padding: '10px', borderRadius: '8px', background: 'linear-gradient(135deg, rgba(52,211,153,0.22) 0%, rgba(52,211,153,0.10) 100%)', border: '1px solid rgba(52,211,153,0.38)', color: '#34d399', fontSize: '0.62rem', fontWeight: 700, cursor: authLoading ? 'default' : 'pointer', opacity: authLoading ? 0.6 : 1 }}>
                    {authLoading ? 'Working…' : authMode === 'sign_in' ? 'Sign In' : 'Create Account'}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </motion.div>
  )
}

// ── Small reusable pieces ─────────────────────────────────────────────────────

function SliderRow({ label, value, min, max, step = 1, onChange, accent = '#38c8e0' }: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; accent?: string
}) {
  return (
    <div style={{ marginBottom: '11px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
        <span style={{ color: 'rgba(144,224,239,0.50)', fontSize: '0.58rem', letterSpacing: '0.06em', textTransform: 'uppercase' }}>{label}</span>
        <span style={{ color: 'rgba(255,255,255,0.80)', fontSize: '0.65rem', fontWeight: 700 }}>{value.toLocaleString()}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(+e.target.value)} style={{ width: '100%', accentColor: accent, cursor: 'pointer' }} />
    </div>
  )
}

function DeltaRow({ label, value, unit }: { label: string; value: number; unit: string }) {
  const positive = value >= 0
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '7px' }}>
      <span style={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.63rem' }}>{label}</span>
      <span style={{ color: positive ? '#34d399' : '#f87171', fontSize: '0.70rem', fontWeight: 700 }}>
        {positive ? '+' : ''}{value.toFixed(2)} {unit}
      </span>
    </div>
  )
}

// ── Style constants ───────────────────────────────────────────────────────────

const btnStyle: React.CSSProperties = {
  background: 'rgba(255,255,255,0.06)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)',
  border: '1px solid rgba(144,224,239,0.20)', borderRadius: '999px', cursor: 'pointer',
  color: 'rgba(144,224,239,0.80)', fontSize: '0.78rem', fontWeight: 500, letterSpacing: '0.08em', textTransform: 'uppercase',
  display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '8px 18px',
  transition: 'color 0.18s, border-color 0.18s, background 0.18s',
}
