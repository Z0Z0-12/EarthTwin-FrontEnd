import { useEffect, useRef } from 'react'

interface Star {
  x: number
  y: number
  radius: number
  opacity: number
  twinkleSpeed: number
  twinkleOffset: number
  twinkles: boolean
}

export default function Starfield() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animId: number

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    }
    resize()
    window.addEventListener('resize', resize)

    // Generate stars
    const STAR_COUNT = 320
    const stars: Star[] = Array.from({ length: STAR_COUNT }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      // Mix of tiny distant stars and slightly larger close ones
      radius: Math.random() < 0.75
        ? Math.random() * 0.6 + 0.2          // small/distant: 0.2–0.8px
        : Math.random() * 1.2 + 0.8,         // larger/closer: 0.8–2px
      opacity: Math.random() * 0.6 + 0.2,    // 0.2–0.8
      twinkleSpeed: Math.random() * 0.015 + 0.005,
      twinkleOffset: Math.random() * Math.PI * 2,
      twinkles: Math.random() < 0.4,         // only 40% twinkle
    }))

    let t = 0
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      t += 1

      for (const s of stars) {
        const opacity = s.twinkles
          ? s.opacity * (0.55 + 0.45 * Math.sin(t * s.twinkleSpeed + s.twinkleOffset))
          : s.opacity

        // Soft glow for the larger stars
        if (s.radius > 1) {
          const glow = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.radius * 4)
          glow.addColorStop(0, `rgba(144, 224, 239, ${opacity * 0.6})`)
          glow.addColorStop(1, 'rgba(144,224,239,0)')
          ctx.beginPath()
          ctx.arc(s.x, s.y, s.radius * 4, 0, Math.PI * 2)
          ctx.fillStyle = glow
          ctx.fill()
        }

        // Core dot
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(190, 240, 255, ${opacity})`
        ctx.fill()
      }

      animId = requestAnimationFrame(draw)
    }

    draw()

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 pointer-events-none"
      style={{ zIndex: 1 }}
    />
  )
}
