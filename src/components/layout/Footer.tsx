import { motion } from 'framer-motion'

export default function Footer() {
  return (
    <footer className="border-t border-[var(--border)] py-10 px-6">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-gradient-to-br from-[#6c63ff] to-[#ff6584] flex items-center justify-center text-white font-bold text-xs">
            F
          </div>
          <span className="text-sm font-medium text-[var(--text)]">FORGE</span>
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          © {new Date().getFullYear()} Forge Studio. All rights reserved.
        </p>
        <motion.div
          className="w-20 h-[2px] rounded-full"
          style={{ background: 'linear-gradient(90deg, #6c63ff, #ff6584)' }}
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
      </div>
    </footer>
  )
}
