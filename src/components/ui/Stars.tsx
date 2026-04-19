import { useEffect, useRef } from 'react'

interface Star {
  x: number; y: number
  radius: number
  opacity: number
  twinkleSpeed: number
  twinkleOffset: number
  color: string
}

function makeStar(w: number, h: number): Star {
  const r = Math.random()
  const radius = r < 0.70 ? Math.random() * 0.7 + 0.2
               : r < 0.93 ? Math.random() * 1.1 + 0.7
               :             Math.random() * 1.6 + 1.4
  const c = Math.random()
  const color = c < 0.60 ? '255,255,255'
              : c < 0.78 ? '195,215,255'
              : c < 0.90 ? '255,240,210'
              :             '170,195,255'
  return {
    x: Math.random() * w,
    y: Math.random() * h,
    radius,
    opacity: Math.random() * 0.55 + 0.35,
    twinkleSpeed: Math.random() * 0.018 + 0.004,
    twinkleOffset: Math.random() * Math.PI * 2,
    color,
  }
}

export default function Stars() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animId: number

    const resize = () => {
      canvas.width  = window.innerWidth
      canvas.height = window.innerHeight
    }
    resize()
    window.addEventListener('resize', resize)

    const stars: Star[] = Array.from({ length: 320 }, () =>
      makeStar(canvas.width, canvas.height)
    )

    let t = 0

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      t += 1

      for (const s of stars) {
        const twinkle = 0.5 + 0.5 * Math.sin(t * s.twinkleSpeed + s.twinkleOffset)
        const op = s.opacity * (0.35 + 0.65 * twinkle)

        ctx.save()

        if (s.radius > 1.2) {
          const glow = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.radius * 3.5)
          glow.addColorStop(0, `rgba(${s.color},${op * 0.55})`)
          glow.addColorStop(1, `rgba(${s.color},0)`)
          ctx.beginPath()
          ctx.arc(s.x, s.y, s.radius * 3.5, 0, Math.PI * 2)
          ctx.fillStyle = glow
          ctx.fill()
        }

        ctx.beginPath()
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(${s.color},${op})`
        ctx.fill()

        ctx.restore()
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