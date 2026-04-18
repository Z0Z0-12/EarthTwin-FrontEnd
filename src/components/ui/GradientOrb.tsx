import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'

interface GradientOrbProps {
  className?: string
  color?: 'purple' | 'pink' | 'green' | 'blue'
  size?: number
  blur?: number
  opacity?: number
  animate?: boolean
}

const colorMap = {
  purple: '#6c63ff',
  pink: '#ff6584',
  green: '#43e97b',
  blue: '#38b2f8',
}

export default function GradientOrb({
  className,
  color = 'purple',
  size = 600,
  blur = 120,
  opacity = 0.15,
  animate = true,
}: GradientOrbProps) {
  return (
    <motion.div
      className={cn('absolute rounded-full pointer-events-none', className)}
      style={{
        width: size,
        height: size,
        background: colorMap[color],
        filter: `blur(${blur}px)`,
        opacity,
      }}
      {...(animate && {
        animate: {
          scale: [1, 1.15, 1],
          opacity: [opacity, opacity * 1.4, opacity],
        },
        transition: {
          duration: 6 + Math.random() * 4,
          repeat: Infinity,
          ease: 'easeInOut',
        },
      })}
    />
  )
}
