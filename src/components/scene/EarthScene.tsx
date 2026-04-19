import { Suspense, useRef, useEffect } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import type { Group } from 'three'
import type { MotionValue } from 'framer-motion'

interface EarthProps {
  rotRef?:          React.RefObject<number>
  targetRotation?:  number | null
  controlsEnabled?: boolean
  onSingleClick?:   () => void
}

function Earth({ rotRef, targetRotation, controlsEnabled, onSingleClick }: EarthProps) {
  const { scene }    = useGLTF('/earth.glb')
  const ref          = useRef<Group>(null)
  const { gl }       = useThree()
  const isDragging   = useRef(false)
  const dragDistance = useRef(0)
  const lastX        = useRef(0)
  const spinVelocity = useRef(0)
  // Ref keeps the callback fresh without forcing the effect to re-run
  const onClickRef   = useRef(onSingleClick)
  useEffect(() => { onClickRef.current = onSingleClick }, [onSingleClick])

  useEffect(() => {
    if (!controlsEnabled) {
      isDragging.current   = false
      spinVelocity.current = 0
      return
    }
    const canvas = gl.domElement

    const onDown = (e: PointerEvent) => {
      isDragging.current   = true
      dragDistance.current = 0
      lastX.current        = e.clientX
      spinVelocity.current = 0
      canvas.setPointerCapture(e.pointerId)
    }
    const onMove = (e: PointerEvent) => {
      if (!isDragging.current || !ref.current) return
      const dx = e.clientX - lastX.current
      dragDistance.current  += Math.abs(dx)
      ref.current.rotation.y += dx * 0.006
      spinVelocity.current    = dx * 0.006
      lastX.current           = e.clientX
    }
    const onUp = (e: PointerEvent) => {
      const wasClick = dragDistance.current < 3
      isDragging.current = false
      canvas.releasePointerCapture(e.pointerId)
      if (wasClick) onClickRef.current?.()
    }

    canvas.addEventListener('pointerdown',   onDown)
    canvas.addEventListener('pointermove',   onMove)
    canvas.addEventListener('pointerup',     onUp)
    canvas.addEventListener('pointercancel', onUp)
    return () => {
      canvas.removeEventListener('pointerdown',   onDown)
      canvas.removeEventListener('pointermove',   onMove)
      canvas.removeEventListener('pointerup',     onUp)
      canvas.removeEventListener('pointercancel', onUp)
    }
  }, [controlsEnabled, gl.domElement])

  useFrame((_, delta) => {
    if (!ref.current) return

    if (targetRotation != null) {
      const current = ref.current.rotation.y
      let diff = targetRotation - current
      diff = diff - Math.round(diff / (Math.PI * 2)) * (Math.PI * 2)
      ref.current.rotation.y += diff * Math.min(delta * 3.5, 0.12)
    } else if (!isDragging.current) {
      spinVelocity.current   *= 0.94
      ref.current.rotation.y += spinVelocity.current + delta * 0.08
    }

    if (rotRef) rotRef.current = ref.current.rotation.y
  })

  return (
    <group ref={ref}>
      <primitive object={scene} />
    </group>
  )
}

// Reads the cameraZ MotionValue every frame — no re-renders, no conflicts.
function CameraRig({ cameraZ }: { cameraZ?: MotionValue<number> }) {
  useFrame(state => {
    if (!cameraZ) return
    state.camera.position.z = cameraZ.get()
    state.camera.updateProjectionMatrix()
  })
  return null
}

interface Props {
  rotRef?:          React.RefObject<number>
  targetRotation?:  number | null
  cameraZ?:         MotionValue<number>
  controlsEnabled?: boolean
  onSingleClick?:   () => void
}

export default function EarthScene({
  rotRef, targetRotation, cameraZ, controlsEnabled = true, onSingleClick,
}: Props) {
  return (
    <Canvas
      camera={{ position: [0, 0, 3.8], fov: 45 }}
      gl={{ antialias: true, alpha: true }}
      style={{ background: 'transparent' }}
    >
      <ambientLight intensity={0.15} />
      <directionalLight position={[5, 3, 4]} intensity={2.5} color="#ffffff" />
      <directionalLight position={[-4, -1, -2]} intensity={0.3} color="#4488ff" />

      <Suspense fallback={null}>
        <Earth
          rotRef={rotRef}
          targetRotation={targetRotation}
          controlsEnabled={controlsEnabled}
          onSingleClick={onSingleClick}
        />
      </Suspense>

      <CameraRig cameraZ={cameraZ} />
    </Canvas>
  )
}
