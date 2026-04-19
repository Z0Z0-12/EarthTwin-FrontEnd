import jsPDF from 'jspdf'

// ── Types ─────────────────────────────────────────────────────────────────────

export interface ReportData {
  generatedAt:     string
  location:        { label: string; lat: number; lon: number } | null
  zoneName:        string | null
  zoneRisk:        string | null
  zoneSustainability: number | null
  zoneMetrics:     Record<string, number> | null

  infraType:       string | null
  plannerSummary:  string | null
  assumptions:     string[]

  // Build sim impact
  deltaTemperature:    number | null
  deltaCo2:            number | null
  deltaBiodiversity:   number | null
  deltaSustainability: number | null
  landClearedSqkm:     number | null
  newRiskLevel:        string | null
  narrative:           string | null

  // Apply-action impact
  applyDeltaSustainability: number | null
  applyDeltaEcosystem:      number | null
  applyDeltaBiodiversity:   number | null
  applyDeltaTreeCover:      number | null
  applyDeltaPollution:      number | null
  applyDeltaTemperature:    number | null
  applyRiskLevel:           string | null
  derivedEffects:           string[]
  applySummary:             string | null

  // AI Plan assessment
  aiScoreWithout:          number | null
  aiScoreWith:             number | null
  aiRiskWithout:           string | null
  aiRiskWith:              string | null
  aiRecommendation:        string | null
  aiComparison:            string | null
  aiMitigations:           string[]
  aiPlanSummary:           string | null
  aiConfidence:            number | null
}

// ── Colour helpers ────────────────────────────────────────────────────────────

const DARK_BG   = [8, 20, 36] as [number, number, number]
const TEAL      = [144, 224, 239] as [number, number, number]
const GREEN     = [52, 211, 153] as [number, number, number]
const AMBER     = [251, 191, 36] as [number, number, number]
const RED       = [248, 113, 113] as [number, number, number]
const PURPLE    = [167, 139, 250] as [number, number, number]
const WHITE     = [255, 255, 255] as [number, number, number]
const MUTED     = [160, 180, 200] as [number, number, number]

function riskColor(r: string | null): [number, number, number] {
  if (!r) return MUTED
  const l = r.toLowerCase()
  if (l === 'low') return GREEN
  if (l === 'medium' || l === 'moderate') return AMBER
  if (l === 'high') return RED
  if (l === 'critical') return [220, 38, 38]
  return MUTED
}

function deltaColor(v: number | null): [number, number, number] {
  if (v === null) return MUTED
  return v >= 0 ? GREEN : RED
}

// ── Main generator ────────────────────────────────────────────────────────────

export function generateReportPDF(d: ReportData): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const W = 210, PL = 18, PR = 192
  let y = 0

  // ── helpers ─────────────────────────────────────────────────────────────────

  const setRGB = (c: [number,number,number]) => doc.setTextColor(c[0], c[1], c[2])
  const setFill = (c: [number,number,number]) => doc.setFillColor(c[0], c[1], c[2])

  const text = (s: string, x: number, fontSize = 9, color = WHITE, style: 'normal'|'bold' = 'normal') => {
    doc.setFontSize(fontSize)
    doc.setFont('helvetica', style)
    setRGB(color)
    doc.text(s, x, y)
  }

  const wrap = (s: string, x: number, maxW: number, fontSize = 8.5, color = MUTED) => {
    doc.setFontSize(fontSize)
    doc.setFont('helvetica', 'normal')
    setRGB(color)
    const lines = doc.splitTextToSize(s, maxW)
    doc.text(lines, x, y)
    return (lines.length - 1) * (fontSize * 0.38)
  }

  const newPage = () => {
    doc.addPage()
    drawDarkBg()
    y = 20
  }

  const checkPage = (needed = 20) => {
    if (y + needed > 278) newPage()
  }

  const rule = (color: [number,number,number] = [30, 55, 80]) => {
    doc.setDrawColor(color[0], color[1], color[2])
    doc.setLineWidth(0.3)
    doc.line(PL, y, PR, y)
    y += 5
  }

  const sectionTitle = (label: string, color: [number,number,number] = TEAL) => {
    checkPage(14)
    y += 3
    text(label.toUpperCase(), PL, 7.5, color, 'bold')
    y += 1
    rule([30, 60, 80])
  }

  const kv = (label: string, value: string, valColor: [number,number,number] = WHITE) => {
    checkPage(8)
    text(label, PL, 8.5, MUTED)
    text(value, PL + 52, 8.5, valColor)
    y += 5.5
  }

  const deltaRow = (label: string, value: number | null, unit: string) => {
    if (value === null) return
    checkPage(7)
    const sign = value >= 0 ? '+' : ''
    text(label, PL, 8.5, MUTED)
    text(`${sign}${value.toFixed(2)} ${unit}`, PL + 52, 8.5, deltaColor(value), 'bold')
    y += 5.5
  }

  const bullet = (s: string, color: [number,number,number] = MUTED) => {
    checkPage(8)
    text('·', PL, 8.5, color)
    const extra = wrap(s, PL + 4, PR - PL - 4, 8.5, color)
    y += 5.5 + extra
  }

  // ── Page background ──────────────────────────────────────────────────────────

  function drawDarkBg() {
    setFill(DARK_BG)
    doc.rect(0, 0, W, 297, 'F')
    // top gradient band
    setFill([12, 28, 50])
    doc.rect(0, 0, W, 38, 'F')
  }

  // ── PAGE 1 — Cover ───────────────────────────────────────────────────────────
  drawDarkBg()

  // Logo area
  y = 16
  setFill(TEAL)
  doc.circle(PL + 4, y - 1, 3.5, 'F')
  text('EARTH TWIN', PL + 11, 16, TEAL, 'bold')
  text('· LIVE', PL + 47, 16, MUTED)

  // Report title
  y = 36
  text('Environmental Impact Report', PL, 22, WHITE, 'bold')
  y += 10
  text('Sustainability Simulation & Infrastructure Assessment', PL, 10, MUTED)
  y += 9

  rule(TEAL)

  // Meta info
  kv('Generated', d.generatedAt)
  kv('Location', d.location?.label ?? 'Global')
  kv('Coordinates', d.location ? `${d.location.lat.toFixed(4)}°N, ${d.location.lon.toFixed(4)}°E` : '—')
  kv('Zone', d.zoneName ?? '—')
  kv('Infrastructure', d.infraType ? d.infraType.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : '—')

  // ── SECTION: Zone baseline ───────────────────────────────────────────────────
  sectionTitle('Zone Baseline Metrics', TEAL)

  if (d.zoneSustainability !== null) kv('Sustainability Score', d.zoneSustainability.toFixed(1) + ' / 100', GREEN)
  if (d.zoneRisk) kv('Risk Level', d.zoneRisk.toUpperCase(), riskColor(d.zoneRisk))

  if (d.zoneMetrics) {
    const fields: [string, string][] = [
      ['temperature', '°C'], ['co2_level', 'ppm'], ['biodiversity_score', 'pts'],
      ['tree_cover', '%'], ['pollution_level', 'pts'], ['ecosystem_health', 'pts'],
    ]
    for (const [key, unit] of fields) {
      const val = d.zoneMetrics[key]
      if (val !== undefined) kv(key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()), `${val.toFixed(1)} ${unit}`)
    }
  }

  // ── SECTION: Infrastructure plan ─────────────────────────────────────────────
  if (d.infraType || d.plannerSummary) {
    sectionTitle('Infrastructure Plan', GREEN)
    if (d.infraType) kv('Type', d.infraType.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()))
    if (d.plannerSummary) {
      checkPage(18)
      text('Plan Description', PL, 8.5, MUTED)
      y += 5.5
      const extra = wrap(d.plannerSummary, PL, PR - PL, 8.5, WHITE)
      y += 5 + extra
    }
    if (d.assumptions.length > 0) {
      checkPage(10)
      text('AI Assumptions', PL, 8.5, AMBER)
      y += 5.5
      for (const a of d.assumptions) bullet(a, AMBER)
    }
    if (d.aiConfidence !== null) kv('AI Confidence', `${d.aiConfidence}%`, d.aiConfidence >= 80 ? GREEN : d.aiConfidence >= 60 ? AMBER : RED)
  }

  // ── SECTION: Projected impact ─────────────────────────────────────────────────
  if (d.deltaSustainability !== null || d.applyDeltaSustainability !== null) {
    sectionTitle('Projected Environmental Impact', AMBER)

    if (d.deltaSustainability !== null) {
      // Build simulation results
      text('Build Simulation Results', PL, 9, WHITE, 'bold')
      y += 6
      deltaRow('Sustainability',   d.deltaSustainability,  'pts')
      deltaRow('Temperature',      d.deltaTemperature !== null ? -d.deltaTemperature : null, '°C')
      deltaRow('CO₂ Index',        d.deltaCo2 !== null ? -d.deltaCo2 : null, 'ppm')
      deltaRow('Biodiversity',     d.deltaBiodiversity, 'pts')
      deltaRow('Land Disturbed',   d.landClearedSqkm !== null ? -d.landClearedSqkm : null, 'sqkm')
      if (d.newRiskLevel) kv('Resulting Risk', d.newRiskLevel.toUpperCase(), riskColor(d.newRiskLevel))
    }

    if (d.applyDeltaSustainability !== null) {
      if (d.deltaSustainability !== null) { y += 3 }
      text('Action Simulation Results', PL, 9, WHITE, 'bold')
      y += 6
      deltaRow('Sustainability',   d.applyDeltaSustainability, 'pts')
      deltaRow('Ecosystem Health', d.applyDeltaEcosystem,      'pts')
      deltaRow('Biodiversity',     d.applyDeltaBiodiversity,   'pts')
      deltaRow('Tree Cover',       d.applyDeltaTreeCover,      '%')
      deltaRow('Pollution',        d.applyDeltaPollution !== null ? -d.applyDeltaPollution : null, 'pts')
      deltaRow('Temperature',      d.applyDeltaTemperature !== null ? -d.applyDeltaTemperature : null, '°C')
      if (d.applyRiskLevel) kv('Resulting Risk', d.applyRiskLevel.toUpperCase(), riskColor(d.applyRiskLevel))
    }

    if (d.derivedEffects.length > 0) {
      checkPage(10)
      y += 2
      text('Derived Effects', PL, 8.5, MUTED)
      y += 5.5
      for (const e of d.derivedEffects) bullet(e)
    }
  }

  // ── SECTION: AI Assessment ────────────────────────────────────────────────────
  if (d.aiScoreWithout !== null || d.aiComparison) {
    sectionTitle('AI Plan Assessment', PURPLE)

    if (d.aiScoreWithout !== null) {
      kv('Score Without Mitigation', d.aiScoreWithout.toFixed(1), RED)
      if (d.aiRiskWithout) kv('Risk Without Mitigation', d.aiRiskWithout.toUpperCase(), riskColor(d.aiRiskWithout))
    }
    if (d.aiScoreWith !== null) {
      kv('Score With Mitigation', d.aiScoreWith.toFixed(1), GREEN)
      if (d.aiRiskWith) kv('Risk With Mitigation', d.aiRiskWith.toUpperCase(), riskColor(d.aiRiskWith))
    }
    if (d.aiRecommendation) kv('Recommendation', d.aiRecommendation.replace(/_/g, ' ').toUpperCase(), GREEN)

    if (d.aiComparison) {
      checkPage(20)
      text('Assessment Summary', PL, 8.5, MUTED)
      y += 5.5
      const extra = wrap(d.aiComparison, PL, PR - PL, 8.5, WHITE)
      y += 5 + extra
    }

    if (d.aiMitigations.length > 0) {
      checkPage(10)
      text('Required Mitigations', PL, 8.5, AMBER)
      y += 5.5
      for (const m of d.aiMitigations) bullet(m, AMBER)
    }

    if (d.aiPlanSummary) {
      checkPage(20)
      y += 3
      text('AI Plan Description', PL, 8.5, MUTED)
      y += 5.5
      const extra = wrap(d.aiPlanSummary, PL, PR - PL, 8.5, WHITE)
      y += 5 + extra
    }
  }

  // ── SECTION: Narrative ────────────────────────────────────────────────────────
  const narrative = d.narrative ?? d.applySummary
  if (narrative) {
    sectionTitle('Simulation Narrative', MUTED)
    checkPage(25)
    const extra = wrap(`"${narrative}"`, PL, PR - PL, 9, [200, 215, 230])
    y += 6 + extra
  }

  // ── Footer on every page ──────────────────────────────────────────────────────
  const totalPages = (doc as unknown as { internal: { getNumberOfPages: () => number } }).internal.getNumberOfPages()
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i)
    setRGB(MUTED)
    doc.setFontSize(7)
    doc.setFont('helvetica', 'normal')
    doc.text('Earth Twin · Environmental Simulation Platform', PL, 291)
    doc.text(`Page ${i} of ${totalPages}`, PR - 18, 291)
    doc.setDrawColor(30, 55, 80)
    doc.setLineWidth(0.25)
    doc.line(PL, 286, PR, 286)
  }

  return doc
}
