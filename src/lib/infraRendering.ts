import * as Cesium from 'cesium'

// ── Coordinate helpers ────────────────────────────────────────────────────────

const mToLon = (m: number, lat: number) =>
  m / (111_320 * Math.cos((lat * Math.PI) / 180))

const mToLat = (m: number) => m / 110_574

// Ease-in-out quad
const eio = (t: number) => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t)
const animT = (start: number, dur: number) => eio(Math.min(1, (Date.now() - start) / dur))

// ── Road / Highway ────────────────────────────────────────────────────────────

function buildRoad(
  viewer: Cesium.Viewer,
  lon: number, lat: number,
  params: Record<string, number>,
  isHighway: boolean,
): Cesium.Entity[] {
  const lengthM  = (params.length_km ?? 50) * 1000
  const widthM   = (params.lanes ?? 2) * 3.7
  const color    = isHighway ? '#6a6a6a' : '#303030'
  const BUILD_DUR = 2600
  const t0 = Date.now()
  const entities: Cesium.Entity[] = []

  const makePositions = () => new Cesium.CallbackProperty(() => {
    const t   = animT(t0, BUILD_DUR)
    const cur = Math.max(1, t * lengthM)
    const N   = Math.max(2, Math.round(t * 36))
    const pts: Cesium.Cartesian3[] = []
    for (let i = 0; i < N; i++) {
      const frac = i / (N - 1)
      const d    = (frac - 0.5) * cur
      // Gentle S-curve for naturalism
      const curl = Math.sin(frac * Math.PI * 2) * mToLat(lengthM * 0.016)
      pts.push(Cesium.Cartesian3.fromDegrees(lon + mToLon(d, lat), lat + curl))
    }
    return pts
  }, false) as unknown as Cesium.Cartesian3[]

  // Road surface
  entities.push(viewer.entities.add({
    corridor: { positions: makePositions(), width: widthM, material: Cesium.Color.fromCssColorString(color), outline: false },
  }))

  // Highway: white centre divider + kerb stripes
  if (isHighway) {
    entities.push(viewer.entities.add({
      corridor: { positions: makePositions(), width: 1.5, material: Cesium.Color.WHITE.withAlpha(0.55), outline: false },
    }))
    // Shoulder lines
    entities.push(viewer.entities.add({
      corridor: { positions: makePositions(), width: widthM + 2, material: Cesium.Color.fromCssColorString('#f0e060').withAlpha(0.35), outline: false },
    }))
  }

  return entities
}

// ── Bridge ────────────────────────────────────────────────────────────────────

function buildBridge(
  viewer: Cesium.Viewer,
  lon: number, lat: number,
  params: Record<string, number>,
): Cesium.Entity[] {
  const lengthM = params.length_m ?? 500
  const heightM = params.height_m ?? 50
  const BUILD_DUR = 2000
  const t0 = Date.now()
  const entities: Cesium.Entity[] = []

  const deckPos = new Cesium.CallbackProperty(() => {
    const t   = animT(t0, BUILD_DUR)
    const cur = Math.max(1, t * lengthM)
    const N   = 22
    return Array.from({ length: N }, (_, i) => {
      const d = (i / (N - 1) - 0.5) * cur
      return Cesium.Cartesian3.fromDegrees(lon + mToLon(d, lat), lat, heightM)
    })
  }, false) as unknown as Cesium.Cartesian3[]

  // Bridge deck
  entities.push(viewer.entities.add({
    corridor: { positions: deckPos, width: 14, material: Cesium.Color.fromCssColorString('#8a8a8a'), outline: false },
  }))

  // Suspension cables (two arched polylines)
  for (const side of [-1, 1]) {
    const cablePos = new Cesium.CallbackProperty(() => {
      const t   = animT(t0 + 300, BUILD_DUR)
      const cur = Math.max(1, t * lengthM)
      const N   = 30
      return Array.from({ length: N }, (_, i) => {
        const frac = i / (N - 1)
        const d    = (frac - 0.5) * cur
        const arch = Math.sin(frac * Math.PI) * heightM * 0.8 + heightM
        return Cesium.Cartesian3.fromDegrees(lon + mToLon(d, lat), lat + mToLat(side * 8), arch)
      })
    }, false) as unknown as Cesium.Cartesian3[]

    entities.push(viewer.entities.add({
      polyline: { positions: cablePos, width: 2, material: Cesium.Color.fromCssColorString('#aaaaaa'), arcType: Cesium.ArcType.NONE },
    }))
  }

  // Pillars every 80m
  const pillarCount = Math.max(2, Math.floor(lengthM / 80))
  for (let i = 0; i <= pillarCount; i++) {
    const d    = (i / pillarCount - 0.5) * lengthM
    const pLon = lon + mToLon(d, lat)
    const t0p  = t0 + i * 90

    entities.push(viewer.entities.add({
      polygon: {
        hierarchy: new Cesium.PolygonHierarchy([
          Cesium.Cartesian3.fromDegrees(pLon - mToLon(3, lat), lat - mToLat(3)),
          Cesium.Cartesian3.fromDegrees(pLon + mToLon(3, lat), lat - mToLat(3)),
          Cesium.Cartesian3.fromDegrees(pLon + mToLon(3, lat), lat + mToLat(3)),
          Cesium.Cartesian3.fromDegrees(pLon - mToLon(3, lat), lat + mToLat(3)),
        ]),
        extrudedHeight: new Cesium.CallbackProperty(
          () => animT(t0p, 1400) * heightM, false,
        ) as unknown as number,
        material: Cesium.Color.fromCssColorString('#777777').withAlpha(0.92),
      },
    }))
  }

  return entities
}

// ── Buildings ────────────────────────────────────────────────────────────────

function buildBuildings(
  viewer: Cesium.Viewer,
  lon: number, lat: number,
  params: Record<string, number>,
): Cesium.Entity[] {
  const maxH     = (params.floors ?? 20) * 3.5
  const areaM    = Math.sqrt(params.area_sqm ?? 2000)
  const count    = Math.min(20, Math.max(6, Math.round((params.floors ?? 20) * 0.8)))
  const BUILD_DUR = 1800
  const entities: Cesium.Entity[] = []

  // Pre-compute stable layout
  const layout = Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.35
    const r     = areaM * (0.18 + (i % 5) * 0.10)
    const h     = maxH  * (0.30 + (i % 7) * 0.10)
    const w     = 22    + (i % 5) * 20
    const d     = w     * (0.55 + (i % 3) * 0.22)
    const delay = i * 95
    return { angle, r, h, w, d, delay }
  })

  const glassColors = ['#a8d8f0', '#b8e8ff', '#8ec8e8', '#c0e0f8', '#70b8e0']

  for (const b of layout) {
    const bLon = lon + mToLon(b.r * Math.cos(b.angle), lat)
    const bLat = lat + mToLat(b.r * Math.sin(b.angle))
    const t0b  = Date.now() + b.delay
    const col  = Cesium.Color.fromCssColorString(glassColors[Math.floor(b.h / maxH * glassColors.length) % glassColors.length])

    const corners = [
      Cesium.Cartesian3.fromDegrees(bLon - mToLon(b.w / 2, lat), bLat - mToLat(b.d / 2)),
      Cesium.Cartesian3.fromDegrees(bLon + mToLon(b.w / 2, lat), bLat - mToLat(b.d / 2)),
      Cesium.Cartesian3.fromDegrees(bLon + mToLon(b.w / 2, lat), bLat + mToLat(b.d / 2)),
      Cesium.Cartesian3.fromDegrees(bLon - mToLon(b.w / 2, lat), bLat + mToLat(b.d / 2)),
    ]

    entities.push(viewer.entities.add({
      polygon: {
        hierarchy: new Cesium.PolygonHierarchy(corners),
        extrudedHeight: new Cesium.CallbackProperty(
          () => Math.max(0.1, animT(t0b, BUILD_DUR) * b.h), false,
        ) as unknown as number,
        material: col.withAlpha(0.84),
        outline: true,
        outlineColor: Cesium.Color.fromCssColorString('#38c8e0').withAlpha(0.38),
        outlineWidth: 1,
      },
    }))
  }

  return entities
}

// ── Dam ───────────────────────────────────────────────────────────────────────

function buildDam(
  viewer: Cesium.Viewer,
  lon: number, lat: number,
  params: Record<string, number>,
): Cesium.Entity[] {
  const heightM = params.height_m ?? 80
  const wallM   = params.length_m ?? 500
  const BUILD_DUR = 2200
  const t0 = Date.now()
  const entities: Cesium.Entity[] = []

  const hW = mToLon(wallM / 2, lat)
  const thick = mToLat(32)

  // Concrete wall
  entities.push(viewer.entities.add({
    polygon: {
      hierarchy: new Cesium.PolygonHierarchy([
        Cesium.Cartesian3.fromDegrees(lon - hW, lat - thick),
        Cesium.Cartesian3.fromDegrees(lon + hW, lat - thick),
        Cesium.Cartesian3.fromDegrees(lon + hW, lat + thick),
        Cesium.Cartesian3.fromDegrees(lon - hW, lat + thick),
      ]),
      extrudedHeight: new Cesium.CallbackProperty(
        () => Math.max(0.1, animT(t0, BUILD_DUR) * heightM), false,
      ) as unknown as number,
      material: Cesium.Color.fromCssColorString('#9a9a8a').withAlpha(0.92),
      outline: true,
      outlineColor: Cesium.Color.fromCssColorString('#bbbbaa').withAlpha(0.45),
    },
  }))

  // Reservoir behind dam (blue ellipse fading in)
  entities.push(viewer.entities.add({
    position: Cesium.Cartesian3.fromDegrees(lon, lat + mToLat(wallM * 0.55)),
    ellipse: {
      semiMajorAxis: wallM * 0.85,
      semiMinorAxis: wallM * 0.48,
      material: new Cesium.ColorMaterialProperty(
        new Cesium.CallbackProperty(
          () => Cesium.Color.fromCssColorString('#2a90c8').withAlpha(animT(t0 + 400, BUILD_DUR) * 0.50),
          false,
        ),
      ),
    },
  }))

  // Access road along dam top (thin corridor)
  entities.push(viewer.entities.add({
    corridor: {
      positions: new Cesium.CallbackProperty(() => {
        const t = animT(t0 + 200, BUILD_DUR)
        return [
          Cesium.Cartesian3.fromDegrees(lon - mToLon(t * wallM / 2, lat), lat, heightM),
          Cesium.Cartesian3.fromDegrees(lon + mToLon(t * wallM / 2, lat), lat, heightM),
        ]
      }, false) as unknown as Cesium.Cartesian3[],
      width: 8,
      material: Cesium.Color.fromCssColorString('#7a7a6a'),
      outline: false,
    },
  }))

  return entities
}

// ── Airport ───────────────────────────────────────────────────────────────────

function buildAirport(
  viewer: Cesium.Viewer,
  lon: number, lat: number,
  params: Record<string, number>,
): Cesium.Entity[] {
  const sideM   = Math.sqrt((params.area_sqkm ?? 8) * 1_000_000)
  const runways = Math.round(params.runways ?? 2)
  const t0 = Date.now()
  const entities: Cesium.Entity[] = []

  const hW = mToLon(sideM / 2, lat)
  const hH = mToLat(sideM / 2)

  // Tarmac base
  entities.push(viewer.entities.add({
    polygon: {
      hierarchy: new Cesium.PolygonHierarchy([
        Cesium.Cartesian3.fromDegrees(lon - hW, lat - hH),
        Cesium.Cartesian3.fromDegrees(lon + hW, lat - hH),
        Cesium.Cartesian3.fromDegrees(lon + hW, lat + hH),
        Cesium.Cartesian3.fromDegrees(lon - hW, lat + hH),
      ]),
      material: new Cesium.ColorMaterialProperty(
        new Cesium.CallbackProperty(
          () => Cesium.Color.fromCssColorString('#4a4a4a').withAlpha(animT(t0, 1600) * 0.88), false,
        ),
      ),
    },
  }))

  // Runways
  for (let r = 0; r < runways; r++) {
    const offset  = mToLat((r - (runways - 1) / 2) * sideM * 0.32)
    const t0r     = t0 + r * 350
    entities.push(viewer.entities.add({
      corridor: {
        positions: new Cesium.CallbackProperty(() => {
          const t = animT(t0r, 1400)
          const cur = t * sideM * 0.85
          return [
            Cesium.Cartesian3.fromDegrees(lon - mToLon(cur / 2, lat), lat + offset, 1),
            Cesium.Cartesian3.fromDegrees(lon + mToLon(cur / 2, lat), lat + offset, 1),
          ]
        }, false) as unknown as Cesium.Cartesian3[],
        width: 48,
        material: Cesium.Color.fromCssColorString('#636363').withAlpha(0.95),
        outline: false,
      },
    }))

    // Runway centre line (white)
    entities.push(viewer.entities.add({
      corridor: {
        positions: new Cesium.CallbackProperty(() => {
          const t = animT(t0r + 200, 1200)
          const cur = t * sideM * 0.85
          return [
            Cesium.Cartesian3.fromDegrees(lon - mToLon(cur / 2, lat), lat + offset, 2),
            Cesium.Cartesian3.fromDegrees(lon + mToLon(cur / 2, lat), lat + offset, 2),
          ]
        }, false) as unknown as Cesium.Cartesian3[],
        width: 3,
        material: Cesium.Color.WHITE.withAlpha(0.80),
        outline: false,
      },
    }))
  }

  // Terminal building (small extruded block)
  entities.push(viewer.entities.add({
    polygon: {
      hierarchy: new Cesium.PolygonHierarchy([
        Cesium.Cartesian3.fromDegrees(lon - mToLon(sideM * 0.08, lat), lat - hH * 0.55),
        Cesium.Cartesian3.fromDegrees(lon + mToLon(sideM * 0.08, lat), lat - hH * 0.55),
        Cesium.Cartesian3.fromDegrees(lon + mToLon(sideM * 0.08, lat), lat - hH * 0.35),
        Cesium.Cartesian3.fromDegrees(lon - mToLon(sideM * 0.08, lat), lat - hH * 0.35),
      ]),
      extrudedHeight: new Cesium.CallbackProperty(
        () => Math.max(0.1, animT(t0 + 600, 1400) * 28), false,
      ) as unknown as number,
      material: Cesium.Color.fromCssColorString('#a0b8c8').withAlpha(0.85),
    },
  }))

  return entities
}

// ── Solar Farm ────────────────────────────────────────────────────────────────

function buildSolarFarm(
  viewer: Cesium.Viewer,
  lon: number, lat: number,
  params: Record<string, number>,
): Cesium.Entity[] {
  const sideM    = Math.sqrt((params.area_sqkm ?? 10) * 1_000_000)
  const BUILD_DUR = 1800
  const t0 = Date.now()
  const entities: Cesium.Entity[] = []
  const N = 9  // grid size — 9×9 = 81 panels

  const cellM  = sideM / N
  const panelW = cellM * 0.76
  const panelH = cellM * 0.44  // panels are landscape-oriented (tilt)

  for (let row = 0; row < N; row++) {
    for (let col = 0; col < N; col++) {
      const pLon = lon + mToLon((col - (N - 1) / 2) * cellM, lat)
      const pLat = lat + mToLat((row - (N - 1) / 2) * cellM)
      const hW   = mToLon(panelW / 2, lat)
      const hH   = mToLat(panelH / 2)
      const idx  = row * N + col
      const t0p  = t0 + idx * 14

      entities.push(viewer.entities.add({
        polygon: {
          hierarchy: new Cesium.PolygonHierarchy([
            Cesium.Cartesian3.fromDegrees(pLon - hW, pLat - hH),
            Cesium.Cartesian3.fromDegrees(pLon + hW, pLat - hH),
            Cesium.Cartesian3.fromDegrees(pLon + hW, pLat + hH),
            Cesium.Cartesian3.fromDegrees(pLon - hW, pLat + hH),
          ]),
          material: new Cesium.ColorMaterialProperty(
            new Cesium.CallbackProperty(
              () => Cesium.Color.fromCssColorString('#1a2e5a').withAlpha(animT(t0p, BUILD_DUR) * 0.90),
              false,
            ),
          ),
          outline: true,
          outlineColor: Cesium.Color.fromCssColorString('#3060a0').withAlpha(0.35),
          height: 2,
        },
      }))
    }
  }

  return entities
}

// ── Industrial Zone ───────────────────────────────────────────────────────────

function buildIndustrial(
  viewer: Cesium.Viewer,
  lon: number, lat: number,
  params: Record<string, number>,
): Cesium.Entity[] {
  const areaM    = Math.sqrt((params.area_sqkm ?? 5) * 1_000_000)
  const count    = Math.min(10, Math.round(params.factories ?? 10))
  const BUILD_DUR = 1800
  const entities: Cesium.Entity[] = []

  // Pre-compute stable grid layout
  const cols    = 4
  const spacing = areaM / 4
  const layout  = Array.from({ length: count }, (_, i) => {
    const col = i % cols
    const row = Math.floor(i / cols)
    const w   = 55 + (i % 4) * 25
    const d   = 40 + (i % 3) * 18
    const h   = 20 + (i % 5) * 14
    const delay = i * 120
    return {
      lon: lon + mToLon((col - (cols - 1) / 2) * spacing, lat),
      lat: lat + mToLat((row - 0.5) * spacing),
      w, d, h, delay,
    }
  })

  for (const f of layout) {
    const t0f = Date.now() + f.delay

    // Factory shed
    entities.push(viewer.entities.add({
      polygon: {
        hierarchy: new Cesium.PolygonHierarchy([
          Cesium.Cartesian3.fromDegrees(f.lon - mToLon(f.w / 2, lat), f.lat - mToLat(f.d / 2)),
          Cesium.Cartesian3.fromDegrees(f.lon + mToLon(f.w / 2, lat), f.lat - mToLat(f.d / 2)),
          Cesium.Cartesian3.fromDegrees(f.lon + mToLon(f.w / 2, lat), f.lat + mToLat(f.d / 2)),
          Cesium.Cartesian3.fromDegrees(f.lon - mToLon(f.w / 2, lat), f.lat + mToLat(f.d / 2)),
        ]),
        extrudedHeight: new Cesium.CallbackProperty(
          () => Math.max(0.1, animT(t0f, BUILD_DUR) * f.h), false,
        ) as unknown as number,
        material: Cesium.Color.fromCssColorString('#5a5a50').withAlpha(0.90),
        outline: true,
        outlineColor: Cesium.Color.fromCssColorString('#808070').withAlpha(0.40),
      },
    }))

    // Chimney stack (narrow extruded polygon, taller than building)
    const chimneyH = f.h * 2.4
    const cLon     = f.lon + mToLon(f.w * 0.34, lat)
    const cSide    = mToLon(4, lat)
    const t0c      = t0f + 350

    entities.push(viewer.entities.add({
      polygon: {
        hierarchy: new Cesium.PolygonHierarchy([
          Cesium.Cartesian3.fromDegrees(cLon - cSide, f.lat - mToLat(4)),
          Cesium.Cartesian3.fromDegrees(cLon + cSide, f.lat - mToLat(4)),
          Cesium.Cartesian3.fromDegrees(cLon + cSide, f.lat + mToLat(4)),
          Cesium.Cartesian3.fromDegrees(cLon - cSide, f.lat + mToLat(4)),
        ]),
        extrudedHeight: new Cesium.CallbackProperty(
          () => Math.max(0.1, animT(t0c, BUILD_DUR) * chimneyH), false,
        ) as unknown as number,
        material: Cesium.Color.fromCssColorString('#383830').withAlpha(0.95),
        outline: false,
      },
    }))
  }

  return entities
}

// ── Camera fly-down ───────────────────────────────────────────────────────────

export function flyToInfra(
  viewer: Cesium.Viewer,
  typeId: string,
  lon: number, lat: number,
  params: Record<string, number>,
) {
  const isRoad = typeId === 'road' || typeId === 'highway'

  const alt: Record<string, number> = {
    road:       Math.max(3500, (params.length_km ?? 50) * 35),
    highway:    Math.max(7000, (params.length_km ?? 200) * 55),
    bridge:     2200,
    building:   1600,
    dam:        3000,
    airport:    6500,
    solar_farm: 4500,
    industrial: 2800,
  }

  const pitch: Record<string, number> = {
    road: -22, highway: -25, bridge: -38, building: -42,
    dam: -30, airport: -48, solar_farm: -52, industrial: -40,
  }

  // For roads: position camera at one end looking along the road length (cinematic)
  const destLon = isRoad
    ? lon - mToLon((params.length_km ?? 50) * 480, lat)
    : lon
  const destLat = isRoad ? lat : lat - mToLat(alt[typeId] ?? 3000) * 0.25

  setTimeout(() => {
    if (viewer.isDestroyed()) return
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(destLon, destLat, alt[typeId] ?? 3000),
      orientation: {
        heading: Cesium.Math.toRadians(isRoad ? 90 : 0),
        pitch:   Cesium.Math.toRadians(pitch[typeId] ?? -38),
        roll:    0,
      },
      duration: 2.8,
    })
  }, 350)
}

// ── Main dispatcher ───────────────────────────────────────────────────────────

export function renderInfra(
  viewer: Cesium.Viewer,
  typeId: string,
  params: Record<string, number>,
  lon: number,
  lat: number,
): Cesium.Entity[] {
  switch (typeId) {
    case 'road':       return buildRoad(viewer, lon, lat, params, false)
    case 'highway':    return buildRoad(viewer, lon, lat, params, true)
    case 'bridge':     return buildBridge(viewer, lon, lat, params)
    case 'building':   return buildBuildings(viewer, lon, lat, params)
    case 'dam':        return buildDam(viewer, lon, lat, params)
    case 'airport':    return buildAirport(viewer, lon, lat, params)
    case 'solar_farm': return buildSolarFarm(viewer, lon, lat, params)
    case 'industrial': return buildIndustrial(viewer, lon, lat, params)
    default:           return []
  }
}
