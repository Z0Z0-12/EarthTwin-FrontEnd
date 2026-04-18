import { motion } from 'framer-motion'

const content: Record<string, {
  headline: string
  tagline: string
  description: string
  cards: { title: string; body: string }[]
}> = {
  about: {
    headline: 'Who We Are',
    tagline: 'Built different.',
    description: 'A team of designers, engineers, and dreamers obsessed with crafting experiences that leave a lasting impression.',
    cards: [
      { title: 'Our Mission',  body: 'Push the boundaries of what\'s possible on the web — one project at a time.' },
      { title: 'Our Values',   body: 'Craft, clarity, and relentless attention to every detail.' },
      { title: 'Our Team',     body: 'A tight-knit crew of specialists across design and engineering.' },
    ],
  },
  services: {
    headline: 'What We Build',
    tagline: 'From idea to launch.',
    description: 'End-to-end digital product services — strategy, design, engineering, and everything in between.',
    cards: [
      { title: 'UI / UX Design',       body: 'Interfaces that are intuitive, beautiful, and purposeful.' },
      { title: 'Frontend Development', body: 'High-performance, pixel-perfect web experiences.' },
      { title: '3D & Motion',          body: 'Immersive visuals that set your product apart.' },
      { title: 'Brand & Identity',     body: 'Cohesive design systems built to scale.' },
    ],
  },
  work: {
    headline: 'Our Work',
    tagline: "Projects we're proud of.",
    description: 'A curated selection spanning brand identity, product design, and immersive web experiences.',
    cards: [
      { title: 'Project Abyss',  body: 'Immersive 3D product landing page. WebGL, GSAP, React.' },
      { title: 'Forge Platform', body: 'B2B SaaS dashboard redesign. React, TypeScript, Figma.' },
      { title: 'Atlas Branding', body: 'Full identity system for a global data intelligence company.' },
    ],
  },
  contact: {
    headline: "Let's Talk",
    tagline: 'Start something new.',
    description: "Whether you have a brief or just a spark of an idea — we'd love to hear from you.",
    cards: [
      { title: 'Email',         body: 'hello@forge.studio' },
      { title: 'Location',      body: 'Remote-first. Available worldwide.' },
      { title: 'Response Time', body: 'We reply to every message within 24 hours.' },
    ],
  },
}

const cardVariants = {
  hidden: { opacity: 0, y: 28 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: 0.38 + i * 0.10, duration: 0.65, ease: 'easeOut' as const },
  }),
}

interface Props {
  section: string
  onBack: () => void
}

export default function SectionPage({ section, onBack }: Props) {
  const data = content[section] ?? content.about

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.50, ease: 'easeInOut' }}
      style={{
        position: 'fixed', inset: 0, zIndex: 30,
        background: 'linear-gradient(180deg, #010c15 0%, #021828 42%, #032d45 100%)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Deep caustic bloom at top */}
      <div style={{
        position: 'absolute', top: 0, left: '50%', transform: 'translateX(-50%)',
        width: '900px', height: '420px',
        background: 'radial-gradient(ellipse at top, rgba(0,150,220,0.10) 0%, transparent 65%)',
        pointerEvents: 'none',
      }} />

      {/* Subtle concentric ring at top — echo of the main scene */}
      <div style={{
        position: 'absolute', top: '-180px', left: '50%', transform: 'translateX(-50%)',
        width: '700px', height: '700px', borderRadius: '50%',
        border: '1px solid rgba(144,224,239,0.06)',
        pointerEvents: 'none',
      }} />
      <div style={{
        position: 'absolute', top: '-120px', left: '50%', transform: 'translateX(-50%)',
        width: '500px', height: '500px', borderRadius: '50%',
        border: '1px solid rgba(144,224,239,0.05)',
        pointerEvents: 'none',
      }} />

      {/* Back button */}
      <motion.button
        initial={{ opacity: 0, x: -14 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.45, duration: 0.4, ease: 'easeOut' }}
        onClick={onBack}
        style={{
          position: 'absolute', top: '24px', left: '32px',
          background: 'rgba(255,255,255,0.03)',
          backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)',
          border: '1px solid rgba(144,224,239,0.14)',
          borderRadius: '999px',
          cursor: 'pointer',
          color: 'rgba(144,224,239,0.70)',
          fontSize: '0.78rem', fontWeight: 500, letterSpacing: '0.08em',
          textTransform: 'uppercase',
          display: 'flex', alignItems: 'center', gap: '8px',
          padding: '9px 18px',
          zIndex: 1,
          transition: 'color 0.18s, border-color 0.18s',
        }}
        onMouseEnter={e => {
          e.currentTarget.style.color = '#ffffff'
          e.currentTarget.style.borderColor = 'rgba(144,224,239,0.40)'
        }}
        onMouseLeave={e => {
          e.currentTarget.style.color = 'rgba(144,224,239,0.70)'
          e.currentTarget.style.borderColor = 'rgba(144,224,239,0.14)'
        }}
      >
        <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
          <path d="M8.5 2L4 6.5l4.5 4.5" stroke="currentColor" strokeWidth="1.4"
            strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Back
      </motion.button>

      {/* Main content */}
      <div style={{
        flex: 1, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        padding: '72px 48px 48px',
        gap: '52px',
      }}>

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 36 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.22, duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          style={{ textAlign: 'center' }}
        >
          <div style={{
            color: 'rgba(144,224,239,0.50)',
            fontSize: '0.68rem', fontWeight: 600,
            letterSpacing: '0.22em', textTransform: 'uppercase',
            marginBottom: '14px',
          }}>
            {data.tagline}
          </div>

          <h1 style={{
            color: '#ffffff',
            fontSize: 'clamp(2.8rem, 6vw, 5.2rem)',
            fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1,
            textShadow: '0 0 80px rgba(72,202,228,0.22)',
            margin: 0,
          }}>
            {data.headline}
          </h1>

          <p style={{
            color: 'rgba(255,255,255,0.45)',
            fontSize: '1rem', lineHeight: 1.75,
            maxWidth: '500px', margin: '22px auto 0',
            fontWeight: 400,
          }}>
            {data.description}
          </p>
        </motion.div>

        {/* Cards */}
        <div style={{
          display: 'flex', gap: '18px',
          flexWrap: 'wrap', justifyContent: 'center',
          maxWidth: '940px', width: '100%',
        }}>
          {data.cards.map((card, i) => (
            <motion.div
              key={card.title}
              custom={i}
              initial="hidden"
              animate="visible"
              variants={cardVariants}
              whileHover={{
                scale: 1.04,
                borderColor: 'rgba(144,224,239,0.30)',
                boxShadow: '0 12px 40px rgba(0,0,0,0.45), 0 0 24px rgba(72,202,228,0.12)',
              }}
              transition={{ duration: 0.18 }}
              style={{
                flex: '1 1 200px', maxWidth: '270px',
                padding: '26px 24px',
                background: 'rgba(255,255,255,0.035)',
                backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)',
                borderRadius: '16px',
                border: '1px solid rgba(144,224,239,0.10)',
                boxShadow: '0 8px 32px rgba(0,0,0,0.28)',
                cursor: 'default',
              }}
            >
              <div style={{
                color: 'rgba(144,224,239,0.65)',
                fontSize: '0.62rem', fontWeight: 600,
                letterSpacing: '0.16em', textTransform: 'uppercase',
                marginBottom: '10px',
              }}>
                {card.title}
              </div>
              <div style={{
                color: 'rgba(255,255,255,0.72)',
                fontSize: '0.90rem', lineHeight: 1.65,
              }}>
                {card.body}
              </div>
            </motion.div>
          ))}
        </div>

        {/* Placeholder marker */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.9 }}
          style={{
            color: 'rgba(144,224,239,0.18)',
            fontSize: '0.58rem', letterSpacing: '0.20em', textTransform: 'uppercase',
          }}
        >
          Placeholder — content coming soon
        </motion.div>
      </div>
    </motion.div>
  )
}
