import { motion } from 'framer-motion'
import { ArrowRight, Sparkles } from 'lucide-react'
import GradientOrb from '@/components/ui/GradientOrb'
import GridBackground from '@/components/ui/GridBackground'
import MagneticButton from '@/components/ui/MagneticButton'
import { AnimatedWords } from '@/components/ui/AnimatedText'
import { useMousePosition } from '@/hooks/useMousePosition'

export default function Hero() {
  const mouse = useMousePosition()

  return (
    <section className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden px-6">
      {/* Background layers */}
      <GridBackground />
      <GradientOrb
        color="purple"
        size={700}
        blur={140}
        opacity={0.18}
        className="-top-40 -left-40"
      />
      <GradientOrb
        color="pink"
        size={500}
        blur={120}
        opacity={0.12}
        className="-bottom-20 -right-20"
      />
      <GradientOrb
        color="green"
        size={300}
        blur={100}
        opacity={0.08}
        className="top-1/3 right-1/4"
      />

      {/* Parallax glow that follows mouse */}
      <motion.div
        className="absolute w-[500px] h-[500px] rounded-full pointer-events-none"
        style={{
          background: 'radial-gradient(circle, rgba(108,99,255,0.12) 0%, transparent 70%)',
          left: mouse.x - 250,
          top: mouse.y - 250,
          filter: 'blur(40px)',
        }}
        animate={{ left: mouse.x - 250, top: mouse.y - 250 }}
        transition={{ type: 'spring', stiffness: 40, damping: 20 }}
      />

      {/* Content */}
      <div className="relative z-10 max-w-5xl mx-auto text-center">
        {/* Pill badge */}
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full glass-strong text-xs text-[var(--text-muted)] mb-8 border border-[rgba(108,99,255,0.25)]"
        >
          <Sparkles size={12} className="text-[var(--accent)]" />
          <span>Crafting digital experiences that matter</span>
        </motion.div>

        {/* Headline */}
        <h1 className="text-5xl md:text-7xl lg:text-8xl font-bold tracking-tight leading-[1.05] mb-6">
          <AnimatedWords
            text="Design that"
            className="block text-[var(--text)]"
            delay={0.2}
          />
          <span className="block">
            <AnimatedWords
              text="moves"
              className="text-gradient"
              delay={0.4}
            />
            {' '}
            <AnimatedWords
              text="people"
              className="text-[var(--text)]"
              delay={0.55}
            />
          </span>
        </h1>

        {/* Subtext */}
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="text-lg md:text-xl text-[var(--text-muted)] max-w-2xl mx-auto mb-12 leading-relaxed"
        >
          We build immersive interfaces that bridge the gap between{' '}
          <span className="text-[var(--text)]">bold vision</span> and{' '}
          <span className="text-[var(--text)]">flawless execution</span>.
        </motion.p>

        {/* CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.9 }}
          className="flex flex-col sm:flex-row items-center justify-center gap-4"
        >
          <MagneticButton
            href="#work"
            className="px-8 py-4 rounded-full bg-[var(--accent)] text-white font-semibold text-sm tracking-wide hover:shadow-2xl hover:shadow-[var(--glow-purple)] transition-shadow duration-300 flex items-center gap-2"
          >
            View our work
            <ArrowRight size={16} />
          </MagneticButton>
          <MagneticButton
            href="#about"
            className="px-8 py-4 rounded-full glass border border-[rgba(255,255,255,0.1)] text-[var(--text)] font-medium text-sm tracking-wide hover:border-[rgba(108,99,255,0.4)] transition-colors duration-300"
          >
            Learn more
          </MagneticButton>
        </motion.div>

        {/* Stats row */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 1.2 }}
          className="mt-20 flex flex-wrap items-center justify-center gap-12"
        >
          {[
            { value: '120+', label: 'Projects delivered' },
            { value: '98%', label: 'Client satisfaction' },
            { value: '5★', label: 'Average rating' },
          ].map((stat) => (
            <div key={stat.label} className="flex flex-col items-center gap-1">
              <span className="text-3xl font-bold text-gradient">{stat.value}</span>
              <span className="text-xs text-[var(--text-muted)] tracking-wide uppercase">{stat.label}</span>
            </div>
          ))}
        </motion.div>
      </div>

      {/* Scroll indicator */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.8 }}
        className="absolute bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2"
      >
        <span className="text-[10px] text-[var(--text-muted)] tracking-[0.2em] uppercase">Scroll</span>
        <motion.div
          animate={{ y: [0, 8, 0] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
          className="w-px h-10 bg-gradient-to-b from-[var(--accent)] to-transparent"
        />
      </motion.div>
    </section>
  )
}
