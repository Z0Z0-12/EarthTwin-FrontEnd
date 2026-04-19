import { useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import Navbar from '@/components/layout/Navbar'
import AboutPlantScene, { type AboutBudCard } from '@/components/scene/AboutPlantScene'
import Stars from '@/components/ui/Stars'
import SpaceAtmosphere from '@/components/ui/SpaceAtmosphere'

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
  const [activeCardIndex, setActiveCardIndex] = useState<number | null>(null)
  const isReadingCard = activeCardIndex != null

  return (
    <div className="relative min-h-screen overflow-hidden" style={{ background: '#000' }}>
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
          height: '100vh',
          paddingTop: isReadingCard ? '0px' : '64px',
        }}
      >
        {!isReadingCard && (
          <div
            style={{
              position: 'absolute',
              top: '86px',
              left: '24px',
              zIndex: 20,
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              width: 'min(440px, calc(100vw - 48px))',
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
                  fontSize: '0.70rem',
                  letterSpacing: '0.10em',
                  textTransform: 'uppercase',
                  fontWeight: 700,
                  padding: '10px 16px',
                  cursor: 'pointer',
                }}
              >
              Home
              </button>
            </div>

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
          />
        </div>
      </main>
    </div>
  )
}
