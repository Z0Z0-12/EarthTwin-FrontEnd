import { useEffect, useRef } from 'react'

interface Bubble {
  x: number
  y: number
  radius: number
  speed: number
  wobbleSpeed: number
  wobbleOffset: number
  wobbleAmount: number
  opacity: number
}

function makeBubble(canvasWidth: number, canvasHeight: number, randomY = false): Bubble {
  const radius = Math.random() * 14 + 3
  return {
    x: Math.random() * canvasWidth,
    y: randomY ? Math.random() * canvasHeight : canvasHeight + radius,
    radius,
    speed: Math.random() * 0.6 + 0.3,
    wobbleSpeed: Math.random() * 0.02 + 0.008,
    wobbleOffset: Math.random() * Math.PI * 2,
    wobbleAmount: Math.random() * 18 + 6,
    opacity: Math.random() * 0.35 + 0.1,
  }
}

export default function Bubbles() {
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

    const BUBBLE_COUNT = 38
    const bubbles: Bubble[] = Array.from({ length: BUBBLE_COUNT }, () =>
      makeBubble(canvas.width, canvas.height, true)
    )

    let t = 0

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      t += 1

      for (const b of bubbles) {
        // Wobble horizontally as it rises
        const wobbleX = b.x + Math.sin(t * b.wobbleSpeed + b.wobbleOffset) * b.wobbleAmount
        b.y -= b.speed

        // Respawn at bottom when off screen
        if (b.y + b.radius < 0) {
          b.x = Math.random() * canvas.width
          b.y = canvas.height + b.radius
        }

        // Glassy bubble: ring + inner highlight
        ctx.save()

        // Outer ring
        ctx.beginPath()
        ctx.arc(wobbleX, b.y, b.radius, 0, Math.PI * 2)
        ctx.strokeStyle = `rgba(255, 255, 255, ${b.opacity + 0.15})`
        ctx.lineWidth = 1.2
        ctx.stroke()

        // Translucent fill
        ctx.beginPath()
        ctx.arc(wobbleX, b.y, b.radius, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(255, 255, 255, ${b.opacity * 0.25})`
        ctx.fill()

        // Specular highlight (top-left gleam)
        const hlX = wobbleX - b.radius * 0.32
        const hlY = b.y - b.radius * 0.32
        const hl = ctx.createRadialGradient(hlX, hlY, 0, hlX, hlY, b.radius * 0.55)
        hl.addColorStop(0, `rgba(255,255,255,${b.opacity * 1.4})`)
        hl.addColorStop(1, 'rgba(255,255,255,0)')
        ctx.beginPath()
        ctx.arc(wobbleX, b.y, b.radius, 0, Math.PI * 2)
        ctx.fillStyle = hl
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
