import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, useGLTF } from '@react-three/drei'
import { motion } from 'framer-motion'
import type { BufferGeometry, Group, Mesh, Object3D } from 'three'
import { Vector3 } from 'three'

const alienPlantUrl = '/alien_plant.glb'

export interface AboutBudCard {
  title: string
  body: string
  tag: string
}

interface AboutPlantSceneProps {
  cards: AboutBudCard[]
  activeIndex: number | null
  onActiveIndexChange: (index: number | null) => void
  isMobile?: boolean
}

type Anchor = [number, number, number]

interface AnchorResult {
  anchors: Anchor[]
  topY: number
  baseY: number
}

interface MeshSample {
  center: Vector3
  size: Vector3
  score: number
}

const PLANT_SCALE = 0.74
const PLANT_X = 1.1
const PLANT_Y = -3.25
const PLANT_ROT_Y = -0.2
const CAMERA_DEFAULT_Z = 14.2
const DEFAULT_LOOK_Y_OFFSET = 3.3
const CARD_FORWARD_BIAS = 0.56
const ROTATE_DRAG_SENSITIVITY_MOUSE = 0.0058
const ROTATE_DRAG_SENSITIVITY_TOUCH = 0.0105
const ROTATE_INERTIA_DAMPING = 5.4
const ROT_AXIS = new Vector3(0, 1, 0)

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function circularHueDistance(a: number, b: number): number {
  const delta = Math.abs(a - b)
  return Math.min(delta, 1 - delta)
}

function getMeshBudScore(mesh: Mesh): number {
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
  if (!materials.length) return 0

  let scoreTotal = 0
  let counted = 0
  materials.forEach(material => {
    const color = (material as { color?: { getHSL: (hsl: { h: number; s: number; l: number }) => void } })?.color
    if (!color?.getHSL) return
    const hsl = { h: 0, s: 0, l: 0 }
    color.getHSL(hsl)

    const blueProximity = 1 - Math.min(circularHueDistance(hsl.h, 0.56) / 0.22, 1)
    const violetProximity = 1 - Math.min(circularHueDistance(hsl.h, 0.76) / 0.22, 1)
    const hueMatch = Math.max(blueProximity, violetProximity)
    const saturationBoost = Math.max(0, Math.min((hsl.s - 0.1) / 0.6, 1))
    const lightnessBoost = hsl.l >= 0.15 ? 1 : 0.35

    scoreTotal += hueMatch * saturationBoost * lightnessBoost
    counted += 1
  })

  return counted ? scoreTotal / counted : 0
}

function anchorToWorld(anchor: Anchor, rotY: number): Vector3 {
  const v = new Vector3(anchor[0], anchor[1], anchor[2]).multiplyScalar(PLANT_SCALE)
  v.applyAxisAngle(ROT_AXIS, rotY)
  v.x += PLANT_X
  v.y += PLANT_Y
  return v
}

function computeBudAnchors(model: Group): AnchorResult {
  const centers: Vector3[] = []
  const samples: MeshSample[] = []
  model.updateMatrixWorld(true)

  model.traverse((obj: Object3D) => {
    const mesh = obj as Mesh
    if (!mesh.isMesh || !mesh.geometry) return
    const geometry = mesh.geometry as BufferGeometry
    if (!geometry.boundingBox) geometry.computeBoundingBox()
    const box = geometry.boundingBox
    if (!box) return
    const center = box.getCenter(new Vector3())
    const size = box.getSize(new Vector3())
    mesh.localToWorld(center)
    model.worldToLocal(center)
    centers.push(center)
    samples.push({ center: center.clone(), size, score: getMeshBudScore(mesh) })
  })

  if (centers.length === 0) {
    return {
      anchors: [
        [-1.3, 1.5, 0.3],
        [-0.6, 1.85, -0.35],
        [0, 2.05, 0.05],
        [0.7, 1.9, -0.25],
        [1.25, 1.55, 0.25],
      ],
      topY: 2.2,
      baseY: -1.8,
    }
  }

  // Estimate model bounds from all mesh centers.
  const min = new Vector3(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY)
  const max = new Vector3(Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY)
  centers.forEach(c => {
    min.min(c)
    max.max(c)
  })

  const size = new Vector3().subVectors(max, min)
  const minBudY = min.y + size.y * 0.28
  const maxSpan = Math.max(size.x, size.y, size.z)
  const meshSizeCap = maxSpan * 0.42
  const centerX = (min.x + max.x) * 0.5
  const centerZ = (min.z + max.z) * 0.5
  const clusterRadius = maxSpan * 0.14

  const primaryCandidates = samples
    .filter(sample => {
      const sampleSize = Math.max(sample.size.x, sample.size.y, sample.size.z)
      return sample.center.y >= minBudY && sampleSize <= meshSizeCap && sample.score >= 0.16
    })
    .map(sample => {
      const radial = Math.hypot(sample.center.x - centerX, sample.center.z - centerZ)
      const radialScore = radial / Math.max(0.001, maxSpan)
      const yScore = (sample.center.y - minBudY) / Math.max(0.001, size.y)
      return {
        sample,
        rank: sample.score * 2.6 + radialScore * 0.85 + yScore * 0.65,
      }
    })
    .sort((a, b) => b.rank - a.rank)

  const fallbackCandidates = samples
    .filter(sample => {
      const sampleSize = Math.max(sample.size.x, sample.size.y, sample.size.z)
      return sample.center.y >= minBudY && sampleSize <= maxSpan * 0.55
    })
    .map(sample => {
      const radial = Math.hypot(sample.center.x - centerX, sample.center.z - centerZ)
      const yScore = (sample.center.y - minBudY) / Math.max(0.001, size.y)
      const sizePenalty = Math.max(sample.size.x, sample.size.y, sample.size.z) / Math.max(0.001, maxSpan)
      return {
        sample,
        rank: sample.score * 2.1 + radial * 0.28 + yScore * 0.75 - sizePenalty * 0.6,
      }
    })
    .sort((a, b) => b.rank - a.rank)

  const ranked = primaryCandidates.length >= 5 ? primaryCandidates : [...primaryCandidates, ...fallbackCandidates]

  const clusters: Array<{ pos: Vector3; weight: number; score: number }> = []
  ranked.forEach(({ sample, rank }) => {
    const nearest = clusters.find(cluster => cluster.pos.distanceTo(sample.center) < clusterRadius)
    const weight = Math.max(0.2, rank)

    if (nearest) {
      nearest.pos.multiplyScalar(nearest.weight).add(sample.center.clone().multiplyScalar(weight))
      nearest.weight += weight
      nearest.pos.multiplyScalar(1 / nearest.weight)
      nearest.score += rank
      return
    }

    clusters.push({
      pos: sample.center.clone(),
      weight,
      score: rank,
    })
  })

  const picked: Vector3[] = clusters
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(cluster => cluster.pos.clone())

  if (picked.length < 5) {
    ranked.forEach(({ sample }) => {
      if (picked.length >= 5) return
      const farEnough = picked.every(existing => existing.distanceTo(sample.center) >= clusterRadius * 0.78)
      if (farEnough) picked.push(sample.center.clone())
    })
  }

  if (picked.length < 5) {
    const fallback: Anchor[] = [
      [centerX - size.x * 0.33, max.y - size.y * 0.16, size.z * 0.12],
      [centerX - size.x * 0.17, max.y - size.y * 0.08, -size.z * 0.08],
      [centerX, max.y - size.y * 0.04, 0],
      [centerX + size.x * 0.17, max.y - size.y * 0.08, -size.z * 0.08],
      [centerX + size.x * 0.33, max.y - size.y * 0.16, size.z * 0.12],
    ]
    return { anchors: fallback, topY: max.y, baseY: min.y }
  }

  picked.sort((a, b) => a.x - b.x)
  return {
    anchors: picked.slice(0, 5).map(v => [v.x, v.y, v.z]),
    topY: max.y,
    baseY: min.y,
  }
}

function layoutCardAnchors(anchors: Anchor[], hangDistance: number): Anchor[] {
  if (anchors.length === 0) return []

  const entries = anchors.map(([x, y, z], idx) => ({
    idx,
    x,
    y: y - hangDistance - 0.52,
    z: z + CARD_FORWARD_BIAS,
    baseX: x,
    baseY: y,
  }))

  const sorted = [...entries].sort((a, b) => a.x - b.x)
  const minSpacingX = 0.58
  const nearXThreshold = 0.66
  const minSpacingY = 0.38

  for (let pass = 0; pass < 6; pass += 1) {
    for (let i = 1; i < sorted.length; i += 1) {
      const prev = sorted[i - 1]
      const curr = sorted[i]

      const xGap = curr.x - prev.x
      if (xGap < minSpacingX) {
        const push = (minSpacingX - xGap) * 0.5
        prev.x = clamp(prev.x - push, prev.baseX - 0.18, prev.baseX + 0.18)
        curr.x = clamp(curr.x + push, curr.baseX - 0.18, curr.baseX + 0.18)
      }

      const currentXGap = Math.abs(curr.x - prev.x)
      const yGap = Math.abs(curr.y - prev.y)
      if (currentXGap < nearXThreshold && yGap < minSpacingY) {
        const drop = minSpacingY - yGap + 0.06
        if (curr.baseY <= prev.baseY) {
          curr.y -= drop
        } else {
          prev.y -= drop
        }
      }
    }
  }

  return sorted
    .sort((a, b) => a.idx - b.idx)
    .map(entry => [entry.x, entry.y, entry.z] as Anchor)
}

function CameraRig({
  anchorsLocal,
  activeIndex,
  topY,
  rotationRef,
  isMobile,
}: {
  anchorsLocal: Anchor[]
  activeIndex: number | null
  topY: number
  rotationRef: React.RefObject<number>
  isMobile: boolean
}) {
  const { camera } = useThree()
  const baseLookY = topY * PLANT_SCALE * 0.24 + PLANT_Y + DEFAULT_LOOK_Y_OFFSET
  const lookAtRef = useRef(new Vector3(PLANT_X, baseLookY, 0))
  const targetPos = useRef(new Vector3(PLANT_X, baseLookY + 0.45, CAMERA_DEFAULT_Z))
  const targetLook = useRef(new Vector3(PLANT_X, baseLookY, 0))

  useFrame((_, delta) => {
    const rotY = rotationRef.current ?? 0

    if (activeIndex != null && anchorsLocal[activeIndex]) {
      const world = anchorToWorld(anchorsLocal[activeIndex], rotY)
      targetLook.current.set(world.x, world.y + 0.1, world.z)
      if (isMobile) {
        targetPos.current.set(world.x, world.y + 0.32, world.z + 7.6)
      } else {
        const side = world.x >= 0 ? 1 : -1
        targetPos.current.set(world.x + side * 2.2, world.y + 0.4, world.z + 4.8)
      }
    } else {
      targetLook.current.set(PLANT_X, baseLookY, 0)
      targetPos.current.set(PLANT_X, baseLookY + 0.45, CAMERA_DEFAULT_Z)
    }

    const smooth = 1 - Math.exp(-delta * 3.8)
    camera.position.lerp(targetPos.current, smooth)
    lookAtRef.current.lerp(targetLook.current, smooth)
    camera.lookAt(lookAtRef.current)
  })

  return null
}

function Plant({
  cards,
  activeIndex,
  onActiveIndexChange,
  isMobile,
}: {
  cards: AboutBudCard[]
  activeIndex: number | null
  onActiveIndexChange: (index: number | null) => void
  isMobile: boolean
}) {
  const { gl } = useThree()
  const { scene } = useGLTF(alienPlantUrl)
  const plantGroupRef = useRef<Group>(null)
  const cardGroupRef = useRef<Group>(null)
  const rotationRef = useRef(PLANT_ROT_Y)
  const targetRotationRef = useRef(PLANT_ROT_Y)
  const velocityRef = useRef(0)
  const dragStateRef = useRef({
    active: false,
    lastX: 0,
    lastTime: 0,
    pointerType: 'mouse' as 'mouse' | 'touch' | 'pen',
  })

  useEffect(() => {
    const canvasEl = gl.domElement
    canvasEl.style.cursor = 'grab'
    canvasEl.style.touchAction = 'none'

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== 'touch' && event.button !== 0) return
      dragStateRef.current.active = true
      dragStateRef.current.lastX = event.clientX
      dragStateRef.current.lastTime = performance.now()
      dragStateRef.current.pointerType = (event.pointerType as 'mouse' | 'touch' | 'pen') ?? 'mouse'
      velocityRef.current = 0
      canvasEl.style.cursor = 'grabbing'
    }

    const onPointerMove = (event: PointerEvent) => {
      if (!dragStateRef.current.active) return
      const now = performance.now()
      const dx = event.clientX - dragStateRef.current.lastX
      const dt = Math.max(1, now - dragStateRef.current.lastTime)

      const sensitivity =
        dragStateRef.current.pointerType === 'touch'
          ? ROTATE_DRAG_SENSITIVITY_TOUCH
          : ROTATE_DRAG_SENSITIVITY_MOUSE
      const deltaRotation = dx * sensitivity
      targetRotationRef.current += deltaRotation
      velocityRef.current = (deltaRotation / dt) * 16

      dragStateRef.current.lastX = event.clientX
      dragStateRef.current.lastTime = now
      event.preventDefault()
    }

    const onPointerUp = () => {
      if (!dragStateRef.current.active) return
      dragStateRef.current.active = false
      canvasEl.style.cursor = 'grab'
    }

    canvasEl.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove, { passive: false })
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)

    return () => {
      canvasEl.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
      canvasEl.style.cursor = ''
      canvasEl.style.touchAction = ''
    }
  }, [gl])

  useFrame((_, delta) => {
    if (!dragStateRef.current.active) {
      if (Math.abs(velocityRef.current) > 0.0002) {
        targetRotationRef.current += velocityRef.current * delta
      }
      velocityRef.current *= Math.exp(-delta * ROTATE_INERTIA_DAMPING)
    }

    const smooth = 1 - Math.exp(-delta * 10)
    rotationRef.current += (targetRotationRef.current - rotationRef.current) * smooth

    if (plantGroupRef.current) plantGroupRef.current.rotation.y = rotationRef.current
    if (cardGroupRef.current) cardGroupRef.current.rotation.y = rotationRef.current
  })

  const { anchors, topY, baseY } = useMemo(() => computeBudAnchors(scene), [scene])

  const hangDistance = Math.max((topY - baseY) * 0.17, 0.72)
  const hangingAnchors = useMemo(() => layoutCardAnchors(anchors, hangDistance), [anchors, hangDistance])
  const shownCards = cards.slice(0, hangingAnchors.length)

  return (
    <>
      <group ref={plantGroupRef} position={[PLANT_X, PLANT_Y, 0]} rotation={[0, PLANT_ROT_Y, 0]} scale={PLANT_SCALE}>
        <primitive object={scene} />
      </group>

      <group ref={cardGroupRef} position={[PLANT_X, PLANT_Y, 0]} rotation={[0, PLANT_ROT_Y, 0]} scale={PLANT_SCALE}>
        {hangingAnchors.map((cardPos, idx) => {
          const [x, y, z] = cardPos
          const isActive = activeIndex === idx
          const isHiddenByFocus = activeIndex != null && !isActive
          const card = shownCards[idx]
          if (!card) return null

          return (
            <group key={card.title} position={[x, y, z]}>
              {!isHiddenByFocus && !(isMobile && isActive) && (
                <Html transform sprite distanceFactor={8.8} center style={{ pointerEvents: 'auto' }}>
                  <motion.div
                    animate={{
                      width: isActive ? 294 : 154,
                      minHeight: isActive ? 184 : 82,
                      borderColor: isActive ? 'rgba(144,224,239,0.55)' : 'rgba(144,224,239,0.20)',
                      boxShadow: isActive
                        ? '0 20px 50px rgba(0,0,0,0.55), 0 0 26px rgba(72,202,228,0.32)'
                        : '0 10px 28px rgba(0,0,0,0.42), 0 0 12px rgba(72,202,228,0.18)',
                      y: isActive ? -8 : 0,
                    }}
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    style={{
                      background: 'rgba(2,18,34,0.90)',
                      border: '1px solid rgba(144,224,239,0.20)',
                      borderRadius: '12px',
                      padding: isActive ? '12px 12px 10px' : '8px 9px',
                      color: '#fff',
                      backdropFilter: 'blur(10px)',
                      WebkitBackdropFilter: 'blur(10px)',
                      cursor: 'pointer',
                      overflow: 'hidden',
                      backfaceVisibility: 'visible',
                      transformStyle: 'preserve-3d',
                    }}
                    onClick={event => {
                      event.stopPropagation()
                      onActiveIndexChange(isActive ? null : idx)
                    }}
                  >
                    <div
                      style={{
                        color: 'rgba(144,224,239,0.62)',
                        fontSize: '0.50rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.11em',
                        marginBottom: isActive ? '8px' : '4px',
                        fontWeight: 700,
                      }}
                    >
                      {card.tag}
                    </div>
                    <div
                      style={{
                        fontSize: isActive ? '0.95rem' : '0.67rem',
                        fontWeight: 700,
                        letterSpacing: '-0.01em',
                        lineHeight: 1.25,
                        marginBottom: isActive ? '8px' : 0,
                      }}
                    >
                      {card.title}
                    </div>
                    {isActive && (
                      <motion.p
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.22 }}
                        style={{
                          margin: 0,
                          fontSize: '0.78rem',
                          lineHeight: 1.55,
                          color: 'rgba(255,255,255,0.78)',
                        }}
                      >
                        {card.body}
                      </motion.p>
                    )}
                  </motion.div>
                </Html>
              )}

              {/* Invisible click target in 3D space so non-HTML area can still focus. */}
              {!isHiddenByFocus && !(isMobile && isActive) && (
                <mesh
                  position={[0, 0, 0]}
                  onClick={event => {
                    event.stopPropagation()
                    onActiveIndexChange(isActive ? null : idx)
                  }}
                >
                  <planeGeometry args={[0.64, 0.38]} />
                  <meshBasicMaterial transparent opacity={0} />
                </mesh>
              )}

              {!isHiddenByFocus && !(isMobile && isActive) && (
                <mesh position={[0, hangDistance - 0.05, 0]}>
                  <sphereGeometry args={[0.03, 12, 12]} />
                  <meshBasicMaterial color={isActive ? '#90e0ef' : '#5eaec8'} />
                </mesh>
              )}
            </group>
          )
        })}
      </group>

      <CameraRig anchorsLocal={hangingAnchors} activeIndex={activeIndex} topY={topY} rotationRef={rotationRef} isMobile={isMobile} />
    </>
  )
}

export default function AboutPlantScene({ cards, activeIndex, onActiveIndexChange, isMobile = false }: AboutPlantSceneProps) {
  return (
    <Canvas
      camera={{ position: [0, 1.15, CAMERA_DEFAULT_Z], fov: 50 }}
      gl={{ antialias: true, alpha: true }}
      style={{ background: 'transparent' }}
      onPointerMissed={() => onActiveIndexChange(null)}
    >
      <ambientLight intensity={0.7} color="#cde7ff" />
      <directionalLight position={[4, 5, 5]} intensity={1.8} color="#d8f5ff" />
      <directionalLight position={[-5, 2.5, -4]} intensity={0.65} color="#6db0ff" />
      <pointLight position={[0, 2.8, 4]} intensity={1.2} color="#7ad7ff" distance={16} />

      <Suspense fallback={null}>
        <Plant cards={cards} activeIndex={activeIndex} onActiveIndexChange={onActiveIndexChange} isMobile={isMobile} />
      </Suspense>
    </Canvas>
  )
}

useGLTF.preload(alienPlantUrl)
