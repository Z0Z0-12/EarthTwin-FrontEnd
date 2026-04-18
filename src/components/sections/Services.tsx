import { motion } from 'framer-motion'
import { Layers, Zap, Palette, Code2, Globe, LineChart } from 'lucide-react'
import { AnimatedWords } from '@/components/ui/AnimatedText'
import GradientOrb from '@/components/ui/GradientOrb'

const services = [
  {
    icon: Palette,
    title: 'Brand Identity',
    description: 'Distinctive visual systems that make your brand unforgettable across every touchpoint.',
    accent: '#6c63ff',
  },
  {
    icon: Layers,
    title: 'UI/UX Design',
    description: 'Interfaces built on deep user research — intuitive, accessible, and delightful.',
    accent: '#ff6584',
  },
  {
    icon: Code2,
    title: 'Frontend Engineering',
    description: 'Production-grade React applications with buttery-smooth animations and peak performance.',
    accent: '#43e97b',
  },
  {
    icon: Zap,
    title: 'Motion & Animation',
    description: 'Physics-based motion design that breathes life into products and tells your story.',
    accent: '#38b2f8',
  },
  {
    icon: Globe,
    title: 'Web Experiences',
    description: 'Immersive digital experiences that push creative boundaries and earn awards.',
    accent: '#f59e0b',
  },
  {
    icon: LineChart,
    title: 'Growth Design',
    description: 'Conversion-focused design backed by analytics, A/B testing, and iterative refinement.',
    accent: '#ec4899',
  },
]

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.1,
    },
  },
}

const cardVariants = {
  hidden: { opacity: 0, y: 40 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: 'easeOut' as const },
  },
}

export default function Services() {
  return (
    <section id="services" className="relative py-32 px-6 overflow-hidden">
      <GradientOrb color="purple" size={500} blur={150} opacity={0.1} className="top-0 left-1/2 -translate-x-1/2" />

      <div className="max-w-6xl mx-auto relative z-10">
        {/* Header */}
        <div className="text-center mb-20">
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-xs text-[var(--accent)] tracking-[0.3em] uppercase mb-4"
          >
            What we do
          </motion.p>
          <h2 className="text-4xl md:text-6xl font-bold tracking-tight">
            <AnimatedWords text="Services built for" className="text-[var(--text)] block" delay={0.1} />
            <AnimatedWords text="impact" className="text-gradient block" delay={0.3} />
          </h2>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.5 }}
            className="text-[var(--text-muted)] max-w-xl mx-auto mt-4"
          >
            A full-spectrum creative studio — from strategy to shipping.
          </motion.p>
        </div>

        {/* Cards */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          {services.map((service) => {
            const Icon = service.icon
            return (
              <motion.div
                key={service.title}
                variants={cardVariants}
                whileHover={{ y: -6, transition: { duration: 0.3 } }}
                className="glass rounded-2xl p-6 group cursor-pointer relative overflow-hidden"
                style={{
                  background: `linear-gradient(135deg, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0.01) 100%)`,
                }}
              >
                {/* Hover glow */}
                <motion.div
                  className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                  style={{
                    background: `radial-gradient(circle at 30% 30%, ${service.accent}15 0%, transparent 60%)`,
                  }}
                />

                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center mb-5 relative z-10"
                  style={{ background: `${service.accent}18`, border: `1px solid ${service.accent}25` }}
                >
                  <Icon size={18} style={{ color: service.accent }} />
                </div>

                <h3 className="text-base font-semibold text-[var(--text)] mb-2 relative z-10">
                  {service.title}
                </h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed relative z-10">
                  {service.description}
                </p>

                {/* Bottom accent line */}
                <motion.div
                  className="absolute bottom-0 left-0 h-[2px] w-0 group-hover:w-full transition-all duration-500 rounded-b-2xl"
                  style={{ background: `linear-gradient(90deg, ${service.accent}, transparent)` }}
                />
              </motion.div>
            )
          })}
        </motion.div>
      </div>
    </section>
  )
}
