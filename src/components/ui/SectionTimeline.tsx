import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence, MotionValue, useTransform } from 'framer-motion'

const sections = [
  {
    label: 'About',
    sub: 'Our story',
    num: '01',
    description: 'A team obsessed with crafting experiences that matter.',
    gradient: 'linear-gradient(135deg, #032840 0%, #085e7a 50%, #48cae4 100%)',
  },
  {
    label: 'Services',
    sub: 'What we build',
    num: '02',
    description: 'Design, development, and everything in between.',
    gradient: 'linear-gradient(135deg, #042d4a 0%, #0a7490 50%, #1aa8c8 100%)',
  },
  {
    label: 'Work',
    sub: 'Portfolio',
    num: '03',
    description: "Projects we're proud to ship.",
    gradient: 'linear-gradient(135deg, #052e50 0%, #0c8090 50%, #28bcd6 100%)',
  },
  {
    label: 'Contact',
    sub: 'Say hello',
    num: '04',
    description: "Let's build something exceptional together.",
    gradient: 'linear-gradient(135deg, #063d58 0%, #0e8eab 50%, #38c8e0 100%)',
  },
]

type Section = typeof sections[0]

function PreviewCard({ section, onEnter, onLeave, onClick }: { section: Section; onEnter: () => void; onLeave: () => void; onClick: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.88, x: 14 }}
      animate={{ opacity: 1, scale: 1,    x: 0  }}
      exit={{    opacity: 0, scale: 0.92, x: 10  }}
      whileHover={{
        scale: 1.06,
        boxShadow: '0 20px 60px rgba(0,0,0,0.55), 0 0 0 1px rgba(144,224,239,0.18), 0 0 48px rgba(72,202,228,0.40)',
        borderColor: 'rgba(144,224,239,0.55)',
      }}
      transition={{ duration: 0.20, ease: 'easeOut' }}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      onClick={onClick}
      style={{
        width: '248px',
        borderRadius: '18px',
        overflow: 'hidden',
        border: '1px solid rgba(144,224,239,0.22)',
        boxShadow: '0 16px 48px rgba(0,0,0,0.45), 0 0 0 1px rgba(144,224,239,0.06), 0 0 32px rgba(72,202,228,0.14)',
        pointerEvents: 'auto',
        cursor: 'pointer',
      }}
    >
      {/* Gradient thumbnail area */}
      <div style={{
        height: '140px',
        background: section.gradient,
        position: 'relative',
        overflow: 'hidden',
      }}>
        {/* Watermark number */}
        <div style={{
          position: 'absolute',
          right: '-8px',
          bottom: '-22px',
          fontSize: '8rem',
          fontWeight: 800,
          color: 'rgba(255,255,255,0.07)',
          letterSpacing: '-0.05em',
          lineHeight: 1,
          userSelect: 'none',
          pointerEvents: 'none',
        }}>
          {section.num}
        </div>

        {/* Decorative concentric rings — top-left */}
        <div style={{
          position: 'absolute', top: '-30px', left: '-30px',
          width: '120px', height: '120px', borderRadius: '50%',
          border: '1px solid rgba(144,224,239,0.14)',
        }} />
        <div style={{
          position: 'absolute', top: '-14px', left: '-14px',
          width: '86px', height: '86px', borderRadius: '50%',
          border: '1px solid rgba(144,224,239,0.09)',
        }} />

        {/* Sub-label pill */}
        <div style={{
          position: 'absolute', top: '14px', left: '14px',
          color: 'rgba(255,255,255,0.92)',
          fontSize: '0.60rem', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase',
          background: 'rgba(255,255,255,0.12)',
          backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
          padding: '4px 10px', borderRadius: '999px',
          border: '1px solid rgba(255,255,255,0.18)',
        }}>
          {section.sub}
        </div>

        {/* Bottom shimmer line */}
        <div style={{
          position: 'absolute', bottom: 0, left: 0, right: 0,
          height: '1px',
          background: 'linear-gradient(90deg, transparent 0%, rgba(144,224,239,0.35) 50%, transparent 100%)',
        }} />
      </div>

      {/* Info area */}
      <div style={{
        padding: '14px 16px 16px',
        background: 'rgba(3, 28, 50, 0.88)',
        backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
      }}>
        <div style={{
          color: '#ffffff',
          fontSize: '1.05rem', fontWeight: 700, letterSpacing: '-0.01em', marginBottom: '5px',
        }}>
          {section.label}
        </div>
        <div style={{
          color: 'rgba(144,224,239,0.60)',
          fontSize: '0.72rem', lineHeight: 1.55, fontWeight: 400,
        }}>
          {section.description}
        </div>

        {/* Explore row */}
        <div style={{
          marginTop: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: '5px',
            color: 'rgba(144,224,239,0.55)',
            fontSize: '0.60rem', letterSpacing: '0.12em', textTransform: 'uppercase',
          }}>
            <span>Explore</span>
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
              <path d="M1.5 5h7M5.5 2l3 3-3 3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <div style={{
            color: 'rgba(144,224,239,0.30)',
            fontSize: '0.60rem', letterSpacing: '0.08em',
          }}>
            {section.num}
          </div>
        </div>
      </div>
    </motion.div>
  )
}

function Item({ label, sub, progress, idx, onHover, onLeave }: {
  label: string; sub: string; progress: MotionValue<number>; idx: number;
  onHover: () => void; onLeave: () => void
}) {
  const s       = 0.30 + idx * 0.09
  const opacity = useTransform(progress, [s, s + 0.24], [0, 1])
  const x       = useTransform(progress, [s, s + 0.24], [22, 0])

  return (
    <motion.a
      href={`#${label.toLowerCase()}`}
      initial="idle"
      whileHover="hovered"
      onHoverStart={onHover}
      onHoverEnd={onLeave}
      style={{
        opacity, x,
        position: 'relative',
        textDecoration: 'none',
        pointerEvents: 'auto',
        display: 'block',
      }}
    >
      {/* Dot on line */}
      <motion.div
        variants={{
          idle:    { scale: 1,   boxShadow: '0 0 8px rgba(144,224,239,0.45)' },
          hovered: { scale: 1.9, boxShadow: '0 0 18px rgba(144,224,239,0.95)' },
        }}
        transition={{ duration: 0.18 }}
        style={{
          position: 'absolute', left: '-36px', top: '50%', y: '-50%',
          width: '7px', height: '7px', borderRadius: '50%',
          background: 'rgba(144,224,239,0.88)',
        }}
      />

      {/* Label */}
      <motion.div
        variants={{
          idle:    { scale: 1,    color: 'rgba(255,255,255,0.82)', textShadow: '0 0 0px transparent' },
          hovered: { scale: 1.12, color: '#ffffff',                textShadow: '0 0 22px rgba(144,224,239,0.55)' },
        }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        style={{ fontSize: '1.5rem', fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1, transformOrigin: 'left center' }}
      >
        {label.toUpperCase()}
      </motion.div>

      {/* Subtitle */}
      <motion.div
        variants={{
          idle:    { scale: 1,    color: 'rgba(144,224,239,0.50)' },
          hovered: { scale: 1.08, color: 'rgba(144,224,239,0.85)' },
        }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        style={{
          fontSize: '0.68rem', fontWeight: 500, letterSpacing: '0.12em',
          textTransform: 'uppercase', marginTop: '5px', transformOrigin: 'left center',
        }}
      >
        {sub}
      </motion.div>
    </motion.a>
  )
}

export default function SectionTimeline({ progress, onNavigate }: { progress: MotionValue<number>; onNavigate: (dest: string) => void }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const opacity    = useTransform(progress, [0.18, 0.50], [0, 1])
  const lineScaleY = useTransform(progress, [0.18, 0.88], [0, 1])

  const clearLeave = () => {
    if (leaveTimer.current) clearTimeout(leaveTimer.current)
  }
  const scheduleLeave = () => {
    clearLeave()
    leaveTimer.current = setTimeout(() => setHoveredIdx(null), 120)
  }

  useEffect(() => () => clearLeave(), [])

  return (
    <motion.div
      style={{
        position: 'absolute',
        right: '10%',
        top: 0,
        bottom: 0,
        display: 'flex',
        alignItems: 'center',
        zIndex: 6,
        opacity,
        pointerEvents: 'none',
      }}
    >
      {/* Preview card — floats to the left of the timeline, vertically centred */}
      <div style={{
        position: 'absolute',
        right: 'calc(100% + 32px)',
        top: 0,
        bottom: 0,
        display: 'flex',
        alignItems: 'center',
        pointerEvents: 'none',
      }}>
        <AnimatePresence>
          {hoveredIdx !== null && (
            <PreviewCard
              key={hoveredIdx}
              section={sections[hoveredIdx]}
              onEnter={clearLeave}
              onLeave={scheduleLeave}
              onClick={() => onNavigate(sections[hoveredIdx].label.toLowerCase())}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Timeline — line + items */}
      <div style={{ position: 'relative' }}>
        <motion.div
          style={{
            position: 'absolute',
            left: 0,
            top: '-40px',
            height: 'calc(100% + 80px)',
            width: '1px',
            background: 'linear-gradient(to bottom, transparent 0%, rgba(144,224,239,0.55) 12%, rgba(144,224,239,0.55) 88%, transparent 100%)',
            boxShadow: '0 0 6px rgba(72,202,228,0.20)',
            scaleY: lineScaleY,
            transformOrigin: 'top',
          }}
        />

        <div style={{ paddingLeft: '32px', display: 'flex', flexDirection: 'column', gap: '2.6rem' }}>
          {sections.map((s, i) => (
            <Item
              key={s.label} {...s} progress={progress} idx={i}
              onHover={() => { clearLeave(); setHoveredIdx(i) }}
              onLeave={scheduleLeave}
            />
          ))}
        </div>
      </div>
    </motion.div>
  )
}
