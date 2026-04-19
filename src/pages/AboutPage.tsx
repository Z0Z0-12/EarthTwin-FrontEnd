import { useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import Navbar from '@/components/layout/Navbar'
import AboutPlantScene, { type AboutBudCard } from '@/components/scene/AboutPlantScene'
import Stars from '@/components/ui/Stars'
import SpaceAtmosphere from '@/components/ui/SpaceAtmosphere'
import { useViewport } from '@/hooks/useViewport'

const aboutBudCards: AboutBudCard[] = [
  {
    tag: 'Overview',
    title: 'What Earth Twin Is',
    body: 'Earth Twin is an interactive environmental simulation platform where users explore a living 3D planet, test infrastructure plans, and understand ecological impact before real-world decisions.',
  },
  {
    tag: 'Experience',
    title: 'Living Earth Interface',
    body: 'The product combines cinematic globe navigation with location search and zone-level interaction so environmental context is visual, immediate, and intuitive.',
  },
  {
    tag: 'Simulation',
    title: 'Scenario-Driven Decisions',
    body: 'Users can simulate roads, bridges, airports, industry, and renewables, then compare before-versus-after outcomes across sustainability, biodiversity, pollution, and temperature.',
  },
  {
    tag: 'Intelligence',
    title: 'AI Planning Workflows',
    body: 'Natural-language planning and goal-based prompts are converted into structured simulation actions, including confidence signals, missing-field guidance, and mitigation-aware recommendations.',
  },
  {
    tag: 'Outcome',
    title: 'Communication Ready',
    body: 'Simulation results are presented for fast understanding and team communication, with clean narrative output and report generation designed for decision review.',
  },
]

export default function AboutPage() {
  const navigate = useNavigate()
  const { isMobile } = useViewport()
  const [activeCardIndex, setActiveCardIndex] = useState<number | null>(null)
  const isReadingCard = activeCardIndex != null
  const activeCard = activeCardIndex != null ? aboutBudCards[activeCardIndex] : null

  return (
    <div className="relative h-screen overflow-hidden" style={{ background: '#000' }}>
      <Stars />
      <SpaceAtmosphere />
      {!isReadingCard && <Navbar />}

      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(ellipse 60% 42% at 50% 0%, rgba(20,70,125,0.28) 0%, rgba(3,20,34,0) 70%)',
          zIndex: 2,
          pointerEvents: 'none',
        }}
      />

      <main
        style={{
          position: 'relative',
          zIndex: 10,
          height: '100%',
          boxSizing: 'border-box',
          paddingTop: isReadingCard ? '0px' : isMobile ? '56px' : '64px',
        }}
      >
        {!isReadingCard && (
          <div
            style={{
              position: 'absolute',
              top: isMobile ? '66px' : '86px',
              left: isMobile ? '10px' : '24px',
              right: isMobile ? '10px' : 'auto',
              zIndex: 20,
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              width: isMobile ? 'auto' : 'min(440px, calc(100vw - 48px))',
              pointerEvents: 'none',
            }}
          >
            <div style={{ display: 'flex', gap: '8px', pointerEvents: 'auto' }}>
              <button
                onClick={() => navigate('/')}
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(144,224,239,0.24)',
                borderRadius: '999px',
                color: 'rgba(144,224,239,0.82)',
                fontSize: isMobile ? '0.66rem' : '0.70rem',
                letterSpacing: '0.10em',
                textTransform: 'uppercase',
                fontWeight: 700,
                padding: isMobile ? '8px 13px' : '10px 16px',
                cursor: 'pointer',
              }}
            >
              Home
              </button>
            </div>

            {!isMobile && (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
              style={{
                background: 'rgba(2,16,30,0.64)',
                border: '1px solid rgba(144,224,239,0.16)',
                borderRadius: '12px',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
                padding: '12px 14px',
                pointerEvents: 'auto',
              }}
            >
              <div
                style={{
                  color: 'rgba(144,224,239,0.68)',
                  fontSize: '0.60rem',
                  letterSpacing: '0.14em',
                  textTransform: 'uppercase',
                  fontWeight: 700,
                  marginBottom: '6px',
                }}
              >
                About Earth Twin
              </div>
              <p style={{ margin: 0, color: 'rgba(255,255,255,0.78)', fontSize: '0.80rem', lineHeight: 1.6 }}>
                Drag on the plant to rotate and reveal buds behind it. Five hanging cards stay pinned beneath their
                buds; click one to zoom in and open the full content.
              </p>
            </motion.div>
            )}
          </div>
        )}

        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 10,
          }}
        >
          <AboutPlantScene
            cards={aboutBudCards}
            activeIndex={activeCardIndex}
            onActiveIndexChange={setActiveCardIndex}
            isMobile={isMobile}
          />
        </div>

        {isMobile && activeCard && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
            style={{
              position: 'absolute',
              left: '10px',
              right: '10px',
              bottom: '12px',
              zIndex: 30,
              background: 'rgba(2,18,34,0.92)',
              border: '1px solid rgba(144,224,239,0.32)',
              borderRadius: '12px',
              padding: '10px 10px 11px',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
              boxShadow: '0 14px 38px rgba(0,0,0,0.55)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <div style={{ color: 'rgba(144,224,239,0.62)', fontSize: '0.52rem', textTransform: 'uppercase', letterSpacing: '0.11em', fontWeight: 700 }}>
                {activeCard.tag}
              </div>
              <button
                onClick={() => setActiveCardIndex(null)}
                style={{
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.14)',
                  borderRadius: '999px',
                  color: 'rgba(255,255,255,0.70)',
                  fontSize: '0.56rem',
                  padding: '3px 8px',
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
            </div>
            <div style={{ color: '#fff', fontSize: '0.88rem', fontWeight: 700, letterSpacing: '-0.01em', lineHeight: 1.26, marginBottom: '6px' }}>
              {activeCard.title}
            </div>
            <p style={{ margin: 0, color: 'rgba(255,255,255,0.80)', fontSize: '0.74rem', lineHeight: 1.55 }}>
              {activeCard.body}
            </p>
          </motion.div>
        )}
      </main>
    </div>
  )
}
