import { getApiBaseUrl } from '@/lib/env'

const BASE = getApiBaseUrl()

// ── Enums ────────────────────────────────────────────────────────────────────

export type RiskLevel            = 'low' | 'medium' | 'high' | 'critical'
export type SimulationMode       = 'planning' | 'learning'
export type AudienceType         = 'planner' | 'municipality' | 'student' | 'educator' | 'general'
export type ZoneType             = 'forest' | 'city' | 'industrial' | 'coastal' | 'agricultural' | 'wetland'
export type PlanVerdict          = 'recommended' | 'conditional' | 'not_recommended'
export type MitigationCommitment = 'low' | 'medium' | 'high'
export type PlannerProjectType   = 'industrial_facility' | 'roadway_logistics_expansion' | 'mixed_use_redevelopment'
export type InfrastructureType   =
  | 'road' | 'highway' | 'bridge' | 'building' | 'buildings'
  | 'airport' | 'solar_farm' | 'solar_panel'
  | 'dam' | 'industrial'
  | null

// ── Zone / World ──────────────────────────────────────────────────────────────

export interface ZoneState {
  zone_id:           string
  name:              string
  type:              ZoneType
  tree_cover:        number   // 0–100
  biodiversity_score:number   // 0–100
  pollution_level:   number   // 0–100
  traffic_level:     number   // 0–100
  temperature:       number   // °C
  ecosystem_health:  number   // 0–100
  risk_level:        RiskLevel
  sustainability_score: number // 0–100
}

export interface WorldState {
  world_id:            string
  name:                string
  current_year:        number
  global_temperature:  number
  global_co2_index:    number
  sustainability_score:number
  zones:               ZoneState[]
}

export interface ZoneDetailResponse {
  zone:               ZoneState
  risk_summary:       string
  top_drivers:        string[]
  recommended_focus:  string
}

// ── Simulation ────────────────────────────────────────────────────────────────

export interface MetricDelta {
  tree_cover:         number
  biodiversity_score: number
  pollution_level:    number
  traffic_level:      number
  temperature:        number
  ecosystem_health:   number
}

export interface ApplyActionResponse {
  zone_id:                string
  requested_action_type:  string
  normalized_action_type: string
  mode:                   SimulationMode
  applied_action:         { action_type: string; intensity: number; duration_years: number }
  before:                 ZoneState
  after:                  ZoneState
  delta:                  MetricDelta
  deltas:                 MetricDelta
  derived_effects:        string[]
  risk_level:             string
  sustainability_score:   number
  summary_text:           string
  top_drivers:            string[]
}

export interface ProjectFutureResponse {
  projection_years:              number
  mode:                         SimulationMode
  summary:                      string
  summary_text:                 string
  projected_zones:              ZoneState[]
  highest_risk_zone:            ZoneState | null
  highest_risk_zone_top_drivers:string[]
  avg_biodiversity_drop:        number
  avg_temperature_change:       number
  sustainability_score:         number
  overall_outlook:              string
  recommended_focus:            string
}

// ── Planning ──────────────────────────────────────────────────────────────────

export interface PlanningArea {
  area_id:              string
  name:                 string
  baseline_zone_id:     string
  current_risk_level:   string
  planning_notes:       string
  allowed_project_types:PlannerProjectType[]
}

export interface PlanningSite {
  site_id: string
  name:    string
  state:   string
  summary: string
  areas:   PlanningArea[]
}

export interface CompactZoneSummary {
  zone_id:             string
  name:                string
  risk_level:          RiskLevel
  sustainability_score:number
}

export interface PlanScorecard {
  plan_score:           number
  verdict:              PlanVerdict
  overall_outlook:      string
  highest_risk_zone:    CompactZoneSummary | null
  top_risks:            string[]
  required_mitigations: string[]
  summary_text:         string
}

export interface PlannerSimulationInputs {
  projection_years:  number
  baseline_zone_id:  string
  footprint_bucket:  string
  traffic_bucket:    string
  submitted_actions: { zone_id:string; requested_action_type:string; normalized_action_type:string; intensity:number; duration_years:number }[]
  mitigated_actions: { zone_id:string; requested_action_type:string; normalized_action_type:string; intensity:number; duration_years:number }[]
}

export interface ProposalAssessmentResponse {
  site_id:                      string
  area_id:                      string
  project_type:                 PlannerProjectType
  footprint_acres:              number
  estimated_daily_vehicle_trips:number
  buildout_years:               number
  mitigation_commitment:        MitigationCommitment
  planner_notes:                string | null
  submitted_plan:               PlanScorecard
  mitigated_plan:               PlanScorecard
  recommended_option:           string
  comparison_summary:           string
  analysis_document?:           string
  simulation_inputs:            PlannerSimulationInputs
}

// ── Build Options ─────────────────────────────────────────────────────────────

export interface BuildField {
  key:           string
  label:         string
  unit?:         string
  min?:          number
  max?:          number
  step?:         number
  default_value?:number
}

export interface BuildSection {
  id:          string
  name:        string
  description?:string
  map_tool?:   'line' | 'polygon'
  fields:      BuildField[]
}

// ── Geometry / Map Draw ───────────────────────────────────────────────────────

export interface GeometryPoint {
  latitude:  number
  longitude: number
}

export interface GeometryResolveResponse {
  derived_length_m?:               number
  derived_area_sq_m?:              number
  derived_footprint_acres?:        number
  estimated_daily_vehicle_trips?:  number
  infrastructure_details?:         Record<string, number | string>
  summary?:                        string
  [key: string]:                   unknown
}

export const resolveGeometry = (req: {
  site_id:               string
  area_id:               string
  infrastructure_type:   string
  geometry_points:       GeometryPoint[]
  infrastructure_details:Record<string, number | string>
}) => post<GeometryResolveResponse>('/planning/geometry/resolve', req)

// ── AI ────────────────────────────────────────────────────────────────────────

export interface AIExplainResponse {
  answer:              string
  bullets:             string[]
  recommended_actions: string[]
  tone:                string
  audience:            AudienceType
  mode:                SimulationMode
}

// ── Action type catalogue (backend normalises any string) ─────────────────────

export const ACTION_TYPES = [
  { id: 'reforestation',            name: 'Reforestation',           description: 'Plant native trees to restore forest cover and carbon sinks.'        },
  { id: 'carbon_capture',           name: 'Carbon Capture',          description: 'Deploy atmospheric CO₂ scrubbing arrays powered by clean energy.'    },
  { id: 'renewable_energy',         name: 'Renewable Energy',        description: 'Transition to solar, wind, and hydro power generation.'              },
  { id: 'pollution_control',        name: 'Pollution Control',       description: 'Reduce industrial emissions and implement clean air standards.'       },
  { id: 'biodiversity_restoration', name: 'Biodiversity Restore',    description: 'Rewild habitats and reintroduce keystone species.'                   },
  { id: 'traffic_reduction',        name: 'Traffic Reduction',       description: 'Implement congestion pricing and expand public transit.'              },
  { id: 'urban_greening',           name: 'Urban Greening',          description: 'Add parks, green corridors, and urban tree canopy.'                  },
  { id: 'wetland_restoration',      name: 'Wetland Restoration',     description: 'Restore natural water filtration and flood-buffer wetlands.'         },
]

// ── Auth ──────────────────────────────────────────────────────────────────────

export interface AuthUser {
  id:    string
  email: string
  user_metadata?: Record<string, unknown>
}

// ── My Projects ───────────────────────────────────────────────────────────────

export interface MyProject {
  project_id:          string
  name:                string
  created_at:          string
  infrastructure_type: string
  verdict?:            string
  sustainability_score?:number
  location?:           { latitude: number; longitude: number }
  zone_id?:            string
  text_planning?: {
    original_prompt:  string
    planner_summary:  string
    inferred_type:    string
    assumptions:      string[]
    missing_fields:   string[]
    overrides_used:   boolean
  }
  simulation_result?: {
    delta_sustainability?: number
    delta_temperature?:    number
    delta_co2?:            number
    delta_biodiversity?:   number
    land_cleared_sqkm?:    number
    new_risk_level?:       string
    narrative?:            string
    pdf_url?:              string
    [key: string]:         unknown
  }
}

export interface ProjectReportGenerationResponse {
  project_id:       string
  status?:          string
  report_text?:     string
  key_findings?:    string[]
  recommendations?: string[]
  pdf_url?:         string
  [key: string]:    unknown
}

export interface SaveProjectRequest {
  name:                  string
  infrastructure_type:   string
  zone_id?:              string
  location?:             { latitude: number; longitude: number }
  mitigation_commitment?:MitigationCommitment
  simulation_result?:    Record<string, unknown>
  text_planning?:        MyProject['text_planning']
}

// ── Text Planning ─────────────────────────────────────────────────────────────

export interface SuggestedPoint {
  latitude:  number
  longitude: number
  label:     string
}

export interface LocationContext {
  label:            string
  latitude:         number
  longitude:        number
  continent_id:     string
  continent_name:   string
  baseline_zone_id: string
  country_code?:    string | null
  country_name?:    string | null
  state_name?:      string | null
}

export interface TextDraftResponse {
  // Extraction
  infrastructure_type:           InfrastructureType
  project_type:                  string | null
  planner_summary:               string
  confidence:                    number
  simulation_ready:              boolean
  missing_fields:                string[]
  assumptions:                   string[]
  infrastructure_details:        Record<string, string | number | boolean>
  footprint_acres:               number | null
  estimated_daily_vehicle_trips: number | null
  buildout_years:                number | null
  // Location resolution
  resolved_zone_id:              string | null
  resolved_location_label:       string | null
  suggested_geometry_points:     SuggestedPoint[]
  location_context:              LocationContext | null
}

export interface PlanAssessmentResult {
  plan_score?:           number
  sustainability_score:  number
  risk_level?:           string
  verdict?:              PlanVerdict
  overall_outlook?:      string
  top_risks?:            string[]
  required_mitigations?: string[]
  summary_text?:         string
}

export interface TextRunResponse {
  extraction: TextDraftResponse
  assessment: {
    submitted_plan:    PlanAssessmentResult
    mitigated_plan:    PlanAssessmentResult
    recommended_option:string
    comparison_summary:string
    analysis_document?:Record<string, unknown>
  }
}

// ── AI Suggest Improvements ───────────────────────────────────────────────────

export interface SuggestImprovementsRequest {
  zone_id:             string
  location_label?:     string | null
  goal:                string
  zone_name:           string
  actions:             { action_type: string; intensity: number; duration_years: number }[]
  initial_metrics:     Record<string, number>
  final_metrics:       Record<string, number>
  projection_years:    number
  sustainability_score:number
  overall_outlook:     string
}

export interface SuggestImprovementsResponse {
  analysis: string
}

// ── Simulation Report ─────────────────────────────────────────────────────────

export interface SimulationReportRequest {
  location_label?:      string | null
  goal:                 string
  zone_name:            string
  actions:              string[]
  initial_metrics:      Record<string, number>
  final_metrics:        Record<string, number>
  projection_years:     number
  sustainability_score: number
  overall_outlook:      string
  zone_id?:             string
}

export interface SimulationReportResponse {
  report_text:     string
  key_findings:    string[]
  recommendations: string[]
  pdf_url?:        string
}

// ── HTTP helpers ─────────────────────────────────────────────────────────────

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`)
  if (!res.ok) throw new Error(`GET ${path} → ${res.status}`)
  return res.json()
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(body),
  })
  if (!res.ok) {
    let detail = ''
    try {
      const err = await res.json()
      if (typeof err.detail === 'string') detail = err.detail
      else if (Array.isArray(err.detail)) detail = err.detail.map((d: { msg?: string }) => d.msg ?? '').join(', ')
      else if (typeof err.message === 'string') detail = err.message
    } catch { /* non-JSON body */ }
    throw new Error(detail || `POST ${path} → ${res.status}`)
  }
  return res.json()
}

async function getAuthed<T>(path: string, token: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) throw new Error(`GET ${path} → ${res.status}`)
  return res.json()
}

async function postAuthed<T>(path: string, body: unknown, token: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body:    JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`POST ${path} → ${res.status}`)
  return res.json()
}

async function patchAuthed<T>(path: string, body: unknown, token: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method:  'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body:    JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`PATCH ${path} → ${res.status}`)
  return res.json()
}

// ── API client ────────────────────────────────────────────────────────────────

export const getWorld      = () => get<{ world: WorldState }>('/world').then(r => r.world)
export const resetWorld    = () => post<{ message: string; world: WorldState }>('/world/reset', {}).then(r => r.world)
export const listZones     = () => get<{ zones: ZoneState[]; count: number }>('/zones').then(r => r.zones)
export const getZone       = (id: string) => get<ZoneDetailResponse>(`/zones/${id}`)

export const applyAction   = (
  zone_id:       string,
  action_type:   string,
  intensity:     number,   // 0–1
  duration_years:number,
  mode:          SimulationMode = 'planning',
) => post<ApplyActionResponse>('/simulation/apply', { zone_id, action_type, intensity, duration_years, mode })

export const getPlanSite   = () => get<PlanningSite>('/planning/site')

export const assessProposal = (req: {
  site_id:               string
  area_id:               string
  infrastructure_type:   string
  infrastructure_details:Record<string, number | string>
  geometry_points?:      GeometryPoint[]
  mitigation_commitment: MitigationCommitment
  planner_notes?:        string
}) => post<ProposalAssessmentResponse>('/planning/proposals/assess', req)

export const getBuildOptions = (): Promise<BuildSection[]> =>
  get<unknown>('/planning/build-options').then(r => {
    if (Array.isArray(r)) return r as BuildSection[]
    const obj = r as Record<string, unknown>
    for (const key of ['sections', 'build_options', 'data', 'options', 'results']) {
      if (Array.isArray(obj[key])) return obj[key] as BuildSection[]
    }
    // Last resort: if it's an object with string keys pointing to arrays, grab the first array
    const firstArr = Object.values(obj).find(v => Array.isArray(v))
    if (firstArr) return firstArr as BuildSection[]
    return [] as BuildSection[]
  })

export const explainZone = (
  zone_id: string,
  question: string,
  mode: SimulationMode = 'planning',
  location_label?: string | null,
) => post<AIExplainResponse>('/ai/explain', { zone_id, question, mode, ...(location_label ? { location_label } : {}) })

export const suggestImprovements = (req: SuggestImprovementsRequest) =>
  post<SuggestImprovementsResponse>('/ai/suggest-improvements', req)

export const generateSimulationReport = async (req: SimulationReportRequest): Promise<SimulationReportResponse> => {
  const res = await fetch(`${BASE}/simulation/report`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(req),
  })
  if (!res.ok) throw new Error(`POST /simulation/report → ${res.status}`)
  const contentType = res.headers.get('content-type') ?? ''
  if (contentType.includes('application/pdf')) {
    const blob = await res.blob()
    const pdf_url = URL.createObjectURL(blob)
    return { report_text: '', key_findings: [], recommendations: [], pdf_url }
  }
  return res.json()
}

export const textPlanDraft = (req: {
  prompt:          string
  geometry_points: GeometryPoint[]
  location?:       { latitude: number; longitude: number; label: string } | null
}) => post<TextDraftResponse>('/planning/text/draft', req)

export const textPlanRun = (req: {
  prompt:                string
  geometry_points:       GeometryPoint[]
  mitigation_commitment: MitigationCommitment
  confirmed_overrides?:  {
    infrastructure_type?:              InfrastructureType
    infrastructure_details?:           Record<string, number | string | boolean>
    footprint_acres?:                  number | null
    estimated_daily_vehicle_trips?:    number | null
    buildout_years?:                   number | null
  }
}) => post<TextRunResponse>('/planning/text/run', req)

export const getAuthMe       = (token: string) => getAuthed<AuthUser>('/auth/me', token)
export const getMyProjects   = (token: string) =>
  getAuthed<{ projects: MyProject[] }>('/my-projects', token).then(r => r.projects ?? (r as unknown as MyProject[]))
export const saveMyProject   = (req: SaveProjectRequest, token: string) =>
  postAuthed<MyProject>('/my-projects', req, token)
export const getMyProjectById = (projectId: string, token: string) =>
  getAuthed<MyProject>(`/my-projects/${projectId}`, token)
export const patchProjectReport = (projectId: string, data: Record<string, unknown>, token: string) =>
  patchAuthed<MyProject>(`/my-projects/${projectId}/report`, data, token)
export const generateProjectReport = (projectId: string, token: string) =>
  postAuthed<ProjectReportGenerationResponse>(`/my-projects/${projectId}/report/generate`, {}, token)
