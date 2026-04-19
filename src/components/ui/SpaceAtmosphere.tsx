import { useEffect, useRef } from 'react'

interface ShootingStar {
  x: number; y: number
  vx: number; vy: number
  life: number; maxLife: number
  length: number
}

export default function SpaceAtmosphere() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!

    let animId: number

    const resize = () => {
      canvas.width  = window.innerWidth
      canvas.height = window.innerHeight
    }
    resize()
    window.addEventListener('resize', resize)

    const shooters: ShootingStar[] = []
    let nextShooter = 160 + Math.floor(Math.random() * 200)

    const spawnShooter = (W: number) => {
      const speed = 3.5 + Math.random() * 4
      const angle = (Math.PI / 6) + Math.random() * (Math.PI / 8)
      shooters.push({
        x: Math.random() * W,
        y: Math.random() * (canvas.height * 0.45),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: 35 + Math.random() * 25,
        length: 70 + Math.random() * 110,
      })
    }

    let t = 0

    const draw = () => {
      const W  = canvas.width
      const H  = canvas.height
      const cx = W / 2

      ctx.clearRect(0, 0, W, H)
      t += 0.005

      // ── Nebula cloud left ────────────────────────────────────────────────
      const neb1 = ctx.createRadialGradient(cx * 0.35, H * 0.28, 0, cx * 0.35, H * 0.28, W * 0.52)
      neb1.addColorStop(0, `rgba(55,25,90,${0.055 + 0.025 * Math.sin(t * 0.28)})`)
      neb1.addColorStop(0.5, `rgba(20,8,50,0.03)`)
      neb1.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = neb1
      ctx.fillRect(0, 0, W, H)

      // ── Nebula cloud right ───────────────────────────────────────────────
      const neb2 = ctx.createRadialGradient(cx * 1.65, H * 0.48, 0, cx * 1.65, H * 0.48, W * 0.46)
      neb2.addColorStop(0, `rgba(8,35,80,${0.065 + 0.028 * Math.sin(t * 0.36 + 1.2)})`)
      neb2.addColorStop(0.5, `rgba(4,15,45,0.025)`)
      neb2.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = neb2
      ctx.fillRect(0, 0, W, H)

      // ── Galaxy arm — faint diagonal band ────────────────────────────────
      const gOp = 0.022 + 0.008 * Math.sin(t * 0.18)
      const galaxy = ctx.createLinearGradient(0, H * 0.75, W, H * 0.15)
      galaxy.addColorStop(0,   'rgba(0,0,0,0)')
      galaxy.addColorStop(0.3, `rgba(70,55,115,${gOp})`)
      galaxy.addColorStop(0.5, `rgba(90,70,145,${gOp * 1.5})`)
      galaxy.addColorStop(0.7, `rgba(70,55,115,${gOp})`)
      galaxy.addColorStop(1,   'rgba(0,0,0,0)')
      ctx.fillStyle = galaxy
      ctx.fillRect(0, 0, W, H)

      // ── Top-center starlight glow — illuminates the Earth from above ─────
      const glow = ctx.createRadialGradient(cx, 60, 0, cx, 60, W * 0.58)
      const gp = 0.09 + 0.035 * Math.sin(t * 0.42)
      glow.addColorStop(0,   `rgba(140,185,255,${gp})`)
      glow.addColorStop(0.25,`rgba(70,110,220,${gp * 0.55})`)
      glow.addColorStop(0.65,`rgba(18,35,90,0.025)`)
      glow.addColorStop(1,   'rgba(0,0,0,0)')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, W, H)

      // ── Shooting stars ───────────────────────────────────────────────────
      nextShooter--
      if (nextShooter <= 0) {
        spawnShooter(W)
        nextShooter = 200 + Math.floor(Math.random() * 280)
      }

      for (let i = shooters.length - 1; i >= 0; i--) {
        const s = shooters[i]
        s.x += s.vx; s.y += s.vy; s.life++
        if (s.life > s.maxLife || s.y > H) { shooters.splice(i, 1); continue }
        const progress = s.life / s.maxLife
        const op = Math.sin(progress * Math.PI) * 0.80
        const mag = Math.hypot(s.vx, s.vy)
        const tx = s.x - (s.vx / mag) * s.length
        const ty = s.y - (s.vy / mag) * s.length
        const trail = ctx.createLinearGradient(tx, ty, s.x, s.y)
        trail.addColorStop(0, 'rgba(255,255,255,0)')
        trail.addColorStop(0.7, `rgba(210,228,255,${op * 0.5})`)
        trail.addColorStop(1,   `rgba(255,255,255,${op})`)
        ctx.save()
        ctx.beginPath()
        ctx.moveTo(tx, ty)
        ctx.lineTo(s.x, s.y)
        ctx.strokeStyle = trail
        ctx.lineWidth = 1.4
        ctx.stroke()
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
      style={{ zIndex: 5 }}
    />
  )
}