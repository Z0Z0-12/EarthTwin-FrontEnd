import { motion } from 'framer-motion'
import { AnimatedWords } from '@/components/ui/AnimatedText'
import GradientOrb from '@/components/ui/GradientOrb'

const values = [
  { label: 'Precision', desc: 'Pixel-perfect execution on every single detail.' },
  { label: 'Velocity', desc: 'Fast iteration without sacrificing craft.' },
  { label: 'Depth', desc: 'Layers of meaning in every design decision.' },
]

export default function About() {
  return (
    <section id="about" className="relative py-32 px-6 overflow-hidden">
      <GradientOrb color="pink" size={600} blur={150} opacity={0.08} className="-right-60 top-20" />

      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          {/* Left – visual */}
          <motion.div
            initial={{ opacity: 0, x: -40 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="relative"
          >
            {/* Main card */}
            <div className="relative glass-strong rounded-3xl p-8 overflow-hidden aspect-square flex items-center justify-center">
              <GradientOrb color="purple" size={300} blur={80} opacity={0.25} className="top-0 left-0" />
              <GradientOrb color="pink" size={200} blur={60} opacity={0.2} className="bottom-0 right-0" />

              {/* Abstract composition */}
              <div className="relative z-10 flex flex-col items-center gap-4">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
                  className="w-40 h-40 rounded-full border border-[rgba(108,99,255,0.3)]"
                  style={{
                    background: 'conic-gradient(from 0deg, #6c63ff22, #ff658422, #43e97b22, #6c63ff22)',
                  }}
                />
                <motion.div
                  animate={{ rotate: -360 }}
                  transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
                  className="absolute w-24 h-24 rounded-full border border-[rgba(255,101,132,0.3)]"
                  style={{
                    background: 'conic-gradient(from 180deg, #ff658422, #43e97b22, #6c63ff22)',
                  }}
                />
                <div className="absolute w-10 h-10 rounded-full bg-gradient-to-br from-[#6c63ff] to-[#ff6584] glow-purple" />
              </div>
            </div>

            {/* Floating stat cards */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 }}
              className="absolute -bottom-6 -right-6 glass-strong rounded-2xl px-5 py-4"
            >
              <p className="text-2xl font-bold text-gradient">8+ yrs</p>
              <p className="text-xs text-[var(--text-muted)]">Crafting excellence</p>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.4 }}
              className="absolute -top-6 -left-6 glass-strong rounded-2xl px-5 py-4"
            >
              <p className="text-2xl font-bold text-gradient">40+</p>
              <p className="text-xs text-[var(--text-muted)]">Awards won</p>
            </motion.div>
          </motion.div>

          {/* Right – text */}
          <div>
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-xs text-[var(--accent)] tracking-[0.3em] uppercase mb-4"
            >
              About the studio
            </motion.p>
            <h2 className="text-4xl md:text-5xl font-bold tracking-tight mb-6">
              <AnimatedWords text="We are a" className="text-[var(--text)] block" delay={0.1} />
              <AnimatedWords text="creative force" className="text-gradient block" delay={0.25} />
            </h2>
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.4 }}
              className="text-[var(--text-muted)] leading-relaxed mb-10"
            >
              FORGE is a boutique design and engineering studio obsessed with the intersection of beauty and performance.
              We partner with visionary teams to build products that don't just work — they inspire.
            </motion.p>

            {/* Values */}
            <div className="flex flex-col gap-5">
              {values.map((v, i) => (
                <motion.div
                  key={v.label}
                  initial={{ opacity: 0, x: 20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.5 + i * 0.12, ease: [0.22, 1, 0.36, 1] }}
                  className="flex items-start gap-4 group"
                >
                  <div className="w-px h-12 bg-gradient-to-b from-[var(--accent)] to-transparent mt-1 shrink-0 group-hover:from-[var(--accent-2)] transition-all duration-300" />
                  <div>
                    <p className="text-sm font-semibold text-[var(--text)] mb-0.5">{v.label}</p>
                    <p className="text-sm text-[var(--text-muted)]">{v.desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
