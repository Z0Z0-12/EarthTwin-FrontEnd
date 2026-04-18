import { useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { AnimatedWords } from '@/components/ui/AnimatedText'

const projects = [
  {
    id: 1,
    title: 'Luminary',
    category: 'Brand & Web',
    year: '2025',
    description: 'Full brand identity and digital presence for a next-gen SaaS platform.',
    color: '#6c63ff',
    tags: ['Branding', 'UI/UX', 'Motion'],
  },
  {
    id: 2,
    title: 'Nova Commerce',
    category: 'E-Commerce',
    year: '2025',
    description: 'High-conversion storefront with immersive 3D product visualization.',
    color: '#ff6584',
    tags: ['3D', 'React', 'Commerce'],
  },
  {
    id: 3,
    title: 'Synthos',
    category: 'Dashboard',
    year: '2024',
    description: 'Real-time analytics dashboard with data-rich, beautiful visualizations.',
    color: '#43e97b',
    tags: ['Data Viz', 'Dashboard', 'Motion'],
  },
  {
    id: 4,
    title: 'Aether Studio',
    category: 'Portfolio',
    year: '2024',
    description: 'Award-winning creative portfolio pushing the limits of WebGL.',
    color: '#38b2f8',
    tags: ['WebGL', 'GSAP', 'Creative'],
  },
]

export default function Work() {
  const [hovered, setHovered] = useState<number | null>(null)

  return (
    <section id="work" className="relative py-32 px-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-end justify-between mb-16 flex-wrap gap-6">
          <div>
            <motion.p
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="text-xs text-[var(--accent)] tracking-[0.3em] uppercase mb-3"
            >
              Selected Work
            </motion.p>
            <h2 className="text-4xl md:text-6xl font-bold tracking-tight text-[var(--text)]">
              <AnimatedWords text="Projects that" delay={0.1} />
              <br />
              <AnimatedWords text="define us" className="text-gradient" delay={0.3} />
            </h2>
          </div>
          <motion.a
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            href="#"
            className="flex items-center gap-2 text-sm text-[var(--text-muted)] hover:text-[var(--text)] transition-colors group"
          >
            All projects
            <ArrowUpRight size={16} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
          </motion.a>
        </div>

        {/* Project list */}
        <div className="divide-y divide-[var(--border)]">
          {projects.map((project, i) => (
            <motion.div
              key={project.id}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: i * 0.1, ease: [0.22, 1, 0.36, 1] }}
              onMouseEnter={() => setHovered(project.id)}
              onMouseLeave={() => setHovered(null)}
              className="group flex items-center justify-between py-8 cursor-pointer relative overflow-hidden"
            >
              {/* Hover fill */}
              <motion.div
                className="absolute inset-0 rounded-xl"
                animate={{ opacity: hovered === project.id ? 1 : 0 }}
                style={{ background: `${project.color}08` }}
                transition={{ duration: 0.3 }}
              />

              <div className="relative flex items-center gap-6 flex-1">
                {/* Number */}
                <span className="text-xs text-[var(--text-muted)] tabular-nums w-6 shrink-0">
                  {String(i + 1).padStart(2, '0')}
                </span>

                {/* Color dot */}
                <motion.div
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ background: project.color }}
                  animate={{ scale: hovered === project.id ? 1.5 : 1 }}
                  transition={{ duration: 0.3 }}
                />

                {/* Title & desc */}
                <div className="flex-1">
                  <div className="flex items-center gap-4 mb-1">
                    <span className="text-xl md:text-2xl font-semibold text-[var(--text)] group-hover:text-gradient transition-all duration-300">
                      {project.title}
                    </span>
                    <span className="text-xs text-[var(--text-muted)] hidden sm:block">{project.category}</span>
                  </div>
                  <motion.p
                    animate={{ height: hovered === project.id ? 'auto' : 0, opacity: hovered === project.id ? 1 : 0 }}
                    className="text-sm text-[var(--text-muted)] overflow-hidden"
                  >
                    {project.description}
                  </motion.p>
                </div>
              </div>

              {/* Right side */}
              <div className="relative flex items-center gap-6 shrink-0">
                {/* Tags */}
                <div className="hidden md:flex gap-2">
                  {project.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-1 rounded-full text-[10px] glass border border-[var(--border)] text-[var(--text-muted)]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <span className="text-xs text-[var(--text-muted)]">{project.year}</span>
                <motion.div
                  animate={{
                    rotate: hovered === project.id ? 0 : -45,
                    color: hovered === project.id ? project.color : 'rgba(240,240,248,0.3)',
                  }}
                  transition={{ duration: 0.3 }}
                >
                  <ArrowUpRight size={20} />
                </motion.div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
