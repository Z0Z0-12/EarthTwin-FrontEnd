import { motion } from 'framer-motion'
import { ArrowUpRight, Mail, MapPin, Globe, Code2, Rss } from 'lucide-react'
import GradientOrb from '@/components/ui/GradientOrb'
import { AnimatedWords } from '@/components/ui/AnimatedText'
import MagneticButton from '@/components/ui/MagneticButton'

export default function Contact() {
  return (
    <section id="contact" className="relative py-32 px-6 overflow-hidden">
      <GradientOrb color="purple" size={600} blur={160} opacity={0.12} className="-bottom-40 -left-20" />
      <GradientOrb color="pink" size={400} blur={120} opacity={0.1} className="-top-20 right-0" />

      <div className="max-w-4xl mx-auto relative z-10">
        {/* Header */}
        <div className="text-center mb-16">
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-xs text-[var(--accent)] tracking-[0.3em] uppercase mb-4"
          >
            Let's connect
          </motion.p>
          <h2 className="text-4xl md:text-6xl font-bold tracking-tight">
            <AnimatedWords text="Ready to build" className="text-[var(--text)] block" delay={0.1} />
            <AnimatedWords text="something great?" className="text-gradient block" delay={0.3} />
          </h2>
        </div>

        {/* Contact card */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="glass-strong rounded-3xl p-8 md:p-12 relative overflow-hidden"
        >
          <GradientOrb color="purple" size={300} blur={100} opacity={0.1} className="-top-10 -right-10" animate={false} />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-10 relative z-10">
            <div>
              <h3 className="text-xl font-semibold text-[var(--text)] mb-2">Start a project</h3>
              <p className="text-[var(--text-muted)] text-sm mb-8 leading-relaxed">
                Tell us about your vision and we'll get back to you within 24 hours with a tailored proposal.
              </p>
              <div className="flex flex-col gap-4">
                <a
                  href="mailto:hello@forge.studio"
                  className="flex items-center gap-3 text-sm text-[var(--text-muted)] hover:text-[var(--text)] transition-colors group"
                >
                  <div className="w-8 h-8 rounded-lg glass flex items-center justify-center border border-[var(--border)] group-hover:border-[var(--accent)] transition-colors">
                    <Mail size={14} />
                  </div>
                  hello@forge.studio
                </a>
                <div className="flex items-center gap-3 text-sm text-[var(--text-muted)]">
                  <div className="w-8 h-8 rounded-lg glass flex items-center justify-center border border-[var(--border)]">
                    <MapPin size={14} />
                  </div>
                  San Francisco, CA
                </div>
              </div>

              {/* Social links */}
              <div className="flex items-center gap-3 mt-8">
                {[
                  { Icon: Globe, href: '#' },
                  { Icon: Code2, href: '#' },
                  { Icon: Rss, href: '#' },
                ].map(({ Icon, href }, i) => (
                  <motion.a
                    key={i}
                    href={href}
                    whileHover={{ y: -3, scale: 1.1 }}
                    whileTap={{ scale: 0.95 }}
                    className="w-9 h-9 rounded-xl glass border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[rgba(108,99,255,0.4)] transition-all duration-200"
                  >
                    <Icon size={15} />
                  </motion.a>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <label className="text-xs text-[var(--text-muted)] tracking-wide">Name</label>
                <input
                  type="text"
                  placeholder="Your name"
                  className="w-full bg-[rgba(255,255,255,0.04)] border border-[var(--border)] rounded-xl px-4 py-3 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[rgba(108,99,255,0.5)] transition-colors"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-[var(--text-muted)] tracking-wide">Email</label>
                <input
                  type="email"
                  placeholder="you@company.com"
                  className="w-full bg-[rgba(255,255,255,0.04)] border border-[var(--border)] rounded-xl px-4 py-3 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[rgba(108,99,255,0.5)] transition-colors"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-[var(--text-muted)] tracking-wide">Message</label>
                <textarea
                  placeholder="Tell us about your project..."
                  rows={4}
                  className="w-full bg-[rgba(255,255,255,0.04)] border border-[var(--border)] rounded-xl px-4 py-3 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[rgba(108,99,255,0.5)] transition-colors resize-none"
                />
              </div>
              <MagneticButton className="w-full py-3.5 rounded-xl bg-[var(--accent)] text-white font-medium text-sm flex items-center justify-center gap-2 hover:shadow-xl hover:shadow-[var(--glow-purple)] transition-shadow duration-300 mt-1">
                Send message
                <ArrowUpRight size={16} />
              </MagneticButton>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
