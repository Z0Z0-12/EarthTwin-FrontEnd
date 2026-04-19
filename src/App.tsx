import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform, animate } from 'framer-motion'
import Navbar from '@/components/layout/Navbar'
import EarthScene from '@/components/scene/EarthScene'
import Stars from '@/components/ui/Stars'
import SpaceAtmosphere from '@/components/ui/SpaceAtmosphere'
import SectionTimeline from '@/components/ui/SectionTimeline'
import SectionPage from '@/pages/SectionPage'
import { useViewport } from '@/hooks/useViewport'

type Phase = 'scene' | 'transitioning' | 'page'

// ── Geographic target rotations (radians) ────────────────────────────────────
const REGION_ROTATIONS: Record<string, number> = {
  about:    2.6,    // Americas
  demo:     -1.7,   // Europe / Africa
  contact:  -3.0,   // Middle East / Atlantic
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const nearestTarget = (base: number, current: number): number => {
  let diff = base - current
  diff = diff - Math.round(diff / (Math.PI * 2)) * (Math.PI * 2)
  return current + diff
}

const normDiff = (d: number) => d - Math.round(d / (Math.PI * 2)) * (Math.PI * 2)

const waitForRotation = (
  rotRef: React.RefObject<number>,
  target: number,
  maxMs = 1400,
): Promise<void> =>
  new Promise(resolve => {
    const deadline = Date.now() + maxMs
    const tick = () => {
      const remaining = Math.abs(normDiff(target - (rotRef.current ?? 0)))
      if (remaining < 0.05 || Date.now() > deadline) resolve()
      else requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })

// ─────────────────────────────────────────────────────────────────────────────

export default function App() {
  const navigate = useNavigate()
  const { width, isMobile } = useViewport()

  // ── Scroll-driven Earth position ──────────────────────────────────────────
  const scrollProg = useMotionValue(0)
  const spring     = useSpring(scrollProg, { stiffness: 55, damping: 22, mass: 1 })
  const earthX     = useTransform(spring, v => (isMobile ? 0 : -v * width * 0.25))

  // ── Camera zoom + CSS scale ────────────────────────────────────────────────
  const cameraZ  = useMotionValue(3.8)
  const zoomVal  = useMotionValue(1)

  // ── Earth fade + bloom — hide pixel blowup during zoom ────────────────────
  const earthOpacity = useMotionValue(1)
  const bloomOpacity = useMotionValue(0)

  // Vignette softly darkens as camera dives (reduced ceiling — bloom takes over)
  const overlayOpacity = useTransform(cameraZ, [3.8, 1.8, 0.8], [0, 0.22, 0.45])

  // ── Earth rotation targeting ───────────────────────────────────────────────
  const earthRotRef                         = useRef<number>(0)
  const [earthTargetRot, setEarthTargetRot] = useState<number | null>(null)

  // ── Navigation state ──────────────────────────────────────────────────────
  const [phase, setPhase]             = useState<Phase>('scene')
  const [destination, setDestination] = useState('')
  const phaseRef                      = useRef<Phase>('scene')
  useEffect(() => { phaseRef.current = phase }, [phase])
  const [isEarthHovered, setIsEarthHovered] = useState(false)

  // ── Page-ready gate — blocks navigation until intro animation finishes ────
  const [isReady, setIsReady] = useState(false)

  // ── Wheel handler — disabled during transitions ───────────────────────────
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      if (phaseRef.current !== 'scene') return
      if (e.deltaY <= 0) return
      scrollProg.set(Math.min(1, scrollProg.get() + e.deltaY / 600))
    }
    window.addEventListener('wheel', onWheel, { passive: false })
    return () => window.removeEventListener('wheel', onWheel)
  }, [scrollProg])

  // ── Auto-scroll on mount: slide Earth left + reveal timeline ────────────
  useEffect(() => {
    const t = setTimeout(() => {
      animate(scrollProg, 1, { duration: 2.8, ease: [0.25, 0.46, 0.45, 0.94] })
        .then(() => setIsReady(true))
    }, 900)
    return () => clearTimeout(t)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Dashboard: single-click globe → zoom in → dashboard ─────────────────
  const handleDashboard = async () => {
    if (!isReady || phaseRef.current !== 'scene') return
    setDestination('dashboard')
    setPhase('transitioning')

    animate(scrollProg, 0, { duration: 0.25, ease: [0.25, 0.46, 0.45, 0.94] })

    await Promise.all([
      animate(zoomVal,  3.8, { duration: 1.70, ease: [0.10, 0, 0.58, 1] }),
      animate(cameraZ,  0.8, { duration: 1.70, ease: [0.10, 0, 0.58, 1] }),
      (async () => {
        await new Promise<void>(r => setTimeout(r, 450))
        await Promise.all([
          animate(earthOpacity, 0, { duration: 0.95, ease: [0.4, 0, 1, 1] }),
          animate(bloomOpacity, 1, { duration: 0.95, ease: [0.4, 0, 1, 1] }),
        ])
      })(),
    ])

    // Navigate to /dashboard URL — bloom is at full opacity so the route change is hidden
    navigate('/dashboard')
    setPhase('scene')
    animate(bloomOpacity, 0, { duration: 0 })
    animate(earthOpacity, 1, { duration: 0 })
    animate(zoomVal, 1, { duration: 0 })
    animate(cameraZ, 3.8, { duration: 0 })
  }

  // ── Navigate: zoom in + bloom fade → page ────────────────────────────────
  const handleNavigate = async (dest: string) => {
    if (!isReady || phaseRef.current !== 'scene') return
    setDestination(dest)
    setPhase('transitioning')

    const target = nearestTarget(REGION_ROTATIONS[dest] ?? 0, earthRotRef.current ?? 0)
    setEarthTargetRot(target)

    // Fast re-center fires without blocking — zero extra delay on the zoom
    animate(scrollProg, 0, { duration: 0.25, ease: [0.25, 0.46, 0.45, 0.94] })

    // Zoom + rotation + fade-out / bloom-in all race in parallel.
    // After 750 ms (midpoint) the Earth fades out while the bloom washes in,
    // completely hiding any pixel blowup before it can register.
    await Promise.all([
      waitForRotation(earthRotRef, target, 1400),
      animate(zoomVal,  3.8, { duration: 1.70, ease: [0.10, 0, 0.58, 1] }),
      animate(cameraZ,  0.8, { duration: 1.70, ease: [0.10, 0, 0.58, 1] }),
      (async () => {
        await new Promise<void>(r => setTimeout(r, 450))
        await Promise.all([
          animate(earthOpacity, 0, { duration: 0.95, ease: [0.4, 0, 1, 1] }),
          animate(bloomOpacity, 1, { duration: 0.95, ease: [0.4, 0, 1, 1] }),
        ])
      })(),
    ])

    // Earth hidden behind bloom — switch to page, then dissolve bloom to reveal it
    setPhase('page')
    animate(bloomOpacity, 0, { duration: 0.60, ease: 'easeOut' })
  }

  // ── Back: bloom in → zoom out → bloom out → scene ────────────────────────
  const handleBack = async () => {
    if (phaseRef.current !== 'page') return
    setPhase('transitioning')

    // Bloom in quickly to mask SectionPage exit and Earth re-appearing
    await animate(bloomOpacity, 1, { duration: 0.35, ease: 'easeIn' })

    // Zoom out and restore Earth opacity simultaneously under the bloom
    await Promise.all([
      animate(zoomVal,      1,   { duration: 1.10, ease: [0.40, 0, 0.20, 1] }),
      animate(cameraZ,      3.8, { duration: 1.10, ease: [0.40, 0, 0.20, 1] }),
      animate(earthOpacity, 1,   { duration: 1.10, ease: 'easeOut' }),
    ])

    scrollProg.set(0)
    setEarthTargetRot(null)

    // Dissolve bloom to reveal the restored scene
    await animate(bloomOpacity, 0, { duration: 0.55, ease: 'easeOut' })

    setPhase('scene')
    setDestination('')
  }

  const inScene = phase === 'scene'
  const earthHoverActive = isReady && inScene && isEarthHovered
  const earthSize = isMobile ? Math.max(320, Math.min(width * 0.9, 520)) : 700
  const navHeight = isMobile ? 56 : 64
  const handleTimelineNavigate = (dest: string) => {
    if (dest === 'about') {
      navigate('/about')
      return
    }
    if (dest === 'demo') {
      navigate('/demo')
      return
    }
    if (dest === 'contact') {
      navigate('/contact')
      return
    }
    void handleNavigate(dest)
  }

  return (
    <div
      className="relative w-full h-screen overflow-hidden"
      style={{
        background: '#000',
      }}
    >
      <Stars />
      <Navbar />

      {/* Earth container — always absolute */}
      <div
        className="absolute flex items-center justify-center"
        style={{
          top: `${navHeight}px`, left: 0, right: 0, bottom: 0,
          zIndex: inScene ? 6 : 25,
        }}
      >
        <motion.div
          onHoverStart={() => {
            if (!isReady || !inScene) return
            setIsEarthHovered(true)
          }}
          onHoverEnd={() => setIsEarthHovered(false)}
          style={{
            width:   `${earthSize}px`,
            height:  `${earthSize}px`,
            position: 'relative',
            cursor:  isReady && inScene ? 'grab' : 'default',
            pointerEvents: isReady ? 'auto' : 'none',
            x:       earthX,
            scale:   zoomVal,
            opacity: earthOpacity,
            filter: earthHoverActive
              ? 'brightness(1.10) saturate(1.08) drop-shadow(0 0 22px rgba(72,202,228,0.40)) drop-shadow(0 0 44px rgba(72,202,228,0.20))'
              : 'brightness(1) saturate(1) drop-shadow(0 0 0 rgba(72,202,228,0))',
          }}
          animate={{ y: earthHoverActive ? -12 : 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          {isMobile && isReady && inScene && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: '-24px',
                zIndex: 2,
                pointerEvents: 'none',
                textAlign: 'center',
                color: 'rgba(255,255,255,0.88)',
                fontSize: '0.82rem',
                fontWeight: 800,
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                textShadow: '0 0 10px rgba(72,202,228,0.30)',
              }}
            >
              Click Me
            </motion.div>
          )}
          <motion.div
            style={{ width: '100%', height: '100%' }}
            animate={{ scale: earthHoverActive ? 1.06 : 1 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <EarthScene
              rotRef={earthRotRef}
              targetRotation={earthTargetRot}
              cameraZ={cameraZ}
              controlsEnabled={inScene}
              onSingleClick={handleDashboard}
            />
          </motion.div>
        </motion.div>
      </div>

      <SpaceAtmosphere />

      {/* Timeline — only in scene phase */}
      {inScene && !isMobile && <SectionTimeline progress={spring} onNavigate={handleTimelineNavigate} />}
      {inScene && isMobile && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          style={{
            position: 'absolute',
            left: '12px',
            right: '12px',
            bottom: '14px',
            zIndex: 12,
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: '8px',
            pointerEvents: 'auto',
          }}
        >
          {[
            { key: 'about', label: 'About' },
            { key: 'demo', label: 'Demo' },
            { key: 'contact', label: 'Contact' },
          ].map(item => (
            <button
              key={item.key}
              onClick={() => handleTimelineNavigate(item.key)}
              style={{
                borderRadius: '12px',
                border: '1px solid rgba(144,224,239,0.26)',
                background: 'rgba(4,24,40,0.74)',
                color: 'rgba(255,255,255,0.88)',
                fontSize: '0.70rem',
                letterSpacing: '0.10em',
                textTransform: 'uppercase',
                fontWeight: 700,
                padding: '11px 8px',
              }}
            >
              {item.label}
            </button>
          ))}
        </motion.div>
      )}

      {/* Cinematic vignette — softly deepens as camera dives in */}
      <motion.div
        style={{
          position: 'fixed', inset: 0, zIndex: 20,
          background: 'radial-gradient(ellipse 55% 50% at 50% 54%, rgba(4,60,95,0.22) 0%, rgba(1,8,16,1) 68%)',
          opacity: overlayOpacity,
          pointerEvents: 'none',
        }}
      />

      {/* Bloom overlay — washes out the pixelated zoom; bridges Earth → page.
          z:31 sits above everything so it cleanly masks both transitions.     */}
      <motion.div
        style={{
          position: 'fixed', inset: 0, zIndex: 31,
          background: 'linear-gradient(160deg, #cceeff 0%, #e8f8ff 30%, #ffffff 50%, #e8f8ff 70%, #cceeff 100%)',
          opacity: bloomOpacity,
          pointerEvents: 'none',
        }}
      />

      {/* Destination page — z:30, revealed as bloom dissolves */}
      <AnimatePresence>
        {phase === 'page' && (
          <SectionPage key={destination} section={destination} onBack={handleBack} />
        )}
      </AnimatePresence>
    </div>
  )
}
