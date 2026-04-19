import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import Navbar from '@/components/layout/Navbar'
import Stars from '@/components/ui/Stars'
import SpaceAtmosphere from '@/components/ui/SpaceAtmosphere'
import { useViewport } from '@/hooks/useViewport'

const DEMO_EMBED_URL = 'https://www.youtube.com/embed/wQB1efMHG1c?rel=0'

export default function DemoPage() {
  const navigate = useNavigate()
  const { isMobile } = useViewport()

  return (
    <div className="relative min-h-screen overflow-hidden" style={{ background: '#000' }}>
      <Stars />
      <SpaceAtmosphere />
      <Navbar />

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
          minHeight: '100vh',
          paddingTop: isMobile ? '70px' : '84px',
          paddingBottom: isMobile ? '18px' : '28px',
          paddingLeft: isMobile ? '10px' : '24px',
          paddingRight: isMobile ? '10px' : '24px',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          style={{
            width: isMobile ? 'calc(100vw - 20px)' : 'min(1080px, calc(100vw - 48px))',
            pointerEvents: 'auto',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', gap: '12px', flexWrap: isMobile ? 'wrap' : 'nowrap' }}>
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

            <span style={{ color: 'rgba(144,224,239,0.55)', fontSize: '0.58rem', letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: 700 }}>
              Demo Ready
            </span>
          </div>

          <div
            style={{
              borderRadius: '14px',
              overflow: 'hidden',
              border: '1px solid rgba(144,224,239,0.18)',
              background: 'rgba(2,16,30,0.72)',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
              boxShadow: '0 24px 80px rgba(0,0,0,0.55), 0 0 44px rgba(72,202,228,0.15)',
            }}
          >
            <div
              style={{
                height: '24px',
                borderBottom: '1px solid rgba(144,224,239,0.13)',
                background: 'rgba(255,255,255,0.03)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0 10px',
              }}
            >
              <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'rgba(248,113,113,0.80)' }} />
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'rgba(251,191,36,0.80)' }} />
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'rgba(52,211,153,0.80)' }} />
              </div>
              <span style={{ color: 'rgba(144,224,239,0.70)', fontSize: '0.45rem', letterSpacing: '0.11em', textTransform: 'uppercase' }}>
                /demo
              </span>
            </div>

            <div
              style={{
                aspectRatio: isMobile ? '16 / 10' : '16 / 9',
                background: 'linear-gradient(145deg, rgba(5,28,46,0.95) 0%, rgba(2,12,22,0.95) 100%)',
                position: 'relative',
              }}
            >
              <iframe
                src={DEMO_EMBED_URL}
                title="Earth Twin Product Demo"
                style={{
                  width: '100%',
                  height: '100%',
                  display: 'block',
                  background: '#050b14',
                  border: 'none',
                }}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
          </div>

          <div
            style={{
              marginTop: '10px',
              padding: '10px 12px',
              borderRadius: '10px',
              background: 'rgba(2,16,30,0.58)',
              border: '1px solid rgba(144,224,239,0.14)',
              color: 'rgba(255,255,255,0.65)',
              fontSize: '0.68rem',
              lineHeight: 1.6,
            }}
          >
            Demo video is now embedded from YouTube for live showcase.
          </div>
        </motion.div>
      </main>
    </div>
  )
}
