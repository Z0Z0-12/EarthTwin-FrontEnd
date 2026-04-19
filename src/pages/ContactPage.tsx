import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import Navbar from '@/components/layout/Navbar'
import Stars from '@/components/ui/Stars'
import SpaceAtmosphere from '@/components/ui/SpaceAtmosphere'
import { useViewport } from '@/hooks/useViewport'

const CONTACT_ITEMS = [
  { label: 'Email', value: 'hello@earthtwin.ai' },
  { label: 'Phone', value: '+1 (312) 555-0138' },
  { label: 'Partnerships', value: 'partners@earthtwin.ai' },
  { label: 'Location', value: 'Chicago, Illinois, United States' },
]

export default function ContactPage() {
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
            width: isMobile ? 'calc(100vw - 20px)' : 'min(900px, calc(100vw - 48px))',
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
              Contact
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
                /contact
              </span>
            </div>

            <div style={{ padding: isMobile ? '13px 12px 14px' : '16px 18px 18px' }}>
              <div style={{ color: 'rgba(144,224,239,0.62)', fontSize: '0.58rem', letterSpacing: '0.16em', textTransform: 'uppercase', marginBottom: '6px', fontWeight: 700 }}>
                Earth Twin Team
              </div>
              <h1 style={{ margin: '0 0 10px', color: '#fff', fontSize: isMobile ? '1.28rem' : '1.6rem', letterSpacing: '-0.02em' }}>
                Reach Out
              </h1>
              <p style={{ margin: '0 0 16px', color: 'rgba(255,255,255,0.64)', fontSize: isMobile ? '0.76rem' : '0.82rem', lineHeight: 1.65 }}>
                For pilot programs, product demos, partnerships, or research collaboration, contact the Earth Twin team and we&apos;ll respond quickly.
              </p>

              <div style={{ display: 'grid', gap: '8px' }}>
                {CONTACT_ITEMS.map(item => (
                  <div
                    key={item.label}
                    style={{
                      borderRadius: '10px',
                      border: '1px solid rgba(144,224,239,0.16)',
                      background: 'rgba(255,255,255,0.03)',
                      padding: '10px 12px',
                    }}
                  >
                    <div style={{ color: 'rgba(144,224,239,0.58)', fontSize: '0.56rem', textTransform: 'uppercase', letterSpacing: '0.10em', marginBottom: '3px' }}>
                      {item.label}
                    </div>
                    <div style={{ color: 'rgba(255,255,255,0.82)', fontSize: '0.74rem', fontWeight: 600 }}>
                      {item.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  )
}
