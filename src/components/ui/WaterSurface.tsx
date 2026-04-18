import { useEffect, useRef } from 'react'

export default function WaterSurface() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current as HTMLCanvasElement
    if (!canvas) return
    const ctx = canvas.getContext('2d')!

    let animId: number
    const NAV_H = 64

    const resize = () => {
      const c = canvasRef.current
      if (!c) return
      c.width  = window.innerWidth
      c.height = window.innerHeight
    }
    resize()
    window.addEventListener('resize', resize)

    let t = 0

    const draw = () => {
      const W  = canvas.width
      const H  = canvas.height
      const cx = W / 2

      ctx.clearRect(0, 0, W, H)
      t += 0.007

      // Dome geometry — used only for proportions, NO hard clip
      const DOME_CY = NAV_H
      const DOME_RX = W  * 1.1
      const DOME_RY = H  * 0.33
      const LIGHT_Y = NAV_H + 12

      // ─── 1. God rays ─────────────────────────────────────────────────────
      const RAY_N = 14
      for (let i = 0; i < RAY_N; i++) {
        const spread = ((i / (RAY_N - 1)) - 0.5) * 1.4
        const sway   = Math.sin(t * 0.45 + i * 0.8) * 18
        const pulse  = 0.55 + 0.45 * Math.sin(t * 0.5 + i * 0.65)
        const op     = (i === Math.floor(RAY_N / 2) ? 0.12 : 0.048) * pulse
        const len    = H * (0.55 + (i % 3) * 0.07)
        const topW   = 12 + (i % 4) * 6
        const botW   = topW * 6
        const tx     = cx + sway
        const bx     = tx + Math.sin(spread) * len

        const rg = ctx.createLinearGradient(tx, LIGHT_Y, bx, LIGHT_Y + len)
        rg.addColorStop(0,    `rgba(255,255,255,${op})`)
        rg.addColorStop(0.35, `rgba(144,224,239,${op * 0.55})`)
        rg.addColorStop(0.70, `rgba(72,202,228,${op * 0.20})`)
        rg.addColorStop(1,    'rgba(55,185,215,0)')

        ctx.beginPath()
        ctx.moveTo(tx - topW / 2, LIGHT_Y)
        ctx.lineTo(tx + topW / 2, LIGHT_Y)
        ctx.lineTo(bx + botW / 2, LIGHT_Y + len)
        ctx.lineTo(bx - botW / 2, LIGHT_Y + len)
        ctx.closePath()
        ctx.fillStyle = rg
        ctx.fill()
      }

      // ─── 2. Surface darkening layer (no clip — pure radial gradient) ─────
      // This darkens the top portion naturally, matching the same teal family
      // as the background. The gradient fades to transparent so there is
      // zero hard boundary — it simply merges into the background.
      const dark = ctx.createRadialGradient(cx, LIGHT_Y, 0, cx, DOME_CY + DOME_RY * 0.52, DOME_RX)
      dark.addColorStop(0,    'rgba(6,  80, 125, 0.35)')   // lighter near bloom
      dark.addColorStop(0.14, 'rgba(5,  65, 105, 0.82)')   // richest depth teal
      dark.addColorStop(0.38, 'rgba(4,  58,  95, 0.88)')
      dark.addColorStop(0.58, 'rgba(6,  70, 108, 0.70)')
      dark.addColorStop(0.74, 'rgba(10, 90, 130, 0.38)')
      dark.addColorStop(0.87, 'rgba(16,115, 158, 0.14)')
      dark.addColorStop(1,    'rgba(25,148, 188, 0.00)')   // fully transparent → background takes over
      ctx.fillStyle = dark
      ctx.fillRect(0, 0, W, H)

      // ─── 3. Concentric wave rings ────────────────────────────────────────
      const RING_N = 30
      for (let r = 0; r < RING_N; r++) {
        const phase   = ((r / RING_N) + t * 0.042) % 1
        const ease    = Math.pow(phase, 0.60)
        const ringRX  = ease * DOME_RX * 1.0
        const ringRY  = ease * DOME_RY * 0.76   // foreshortened
        const fadeIn  = Math.min(phase * 7, 1)
        const fadeOut = 1 - Math.pow(phase, 2.2)
        // Extra fade for rings that have expanded below the dome zone
        const ringBottom = DOME_CY + ringRY
        const depthFade  = Math.max(0, 1 - Math.max(0, (ringBottom - (DOME_CY + DOME_RY * 0.75)) / (DOME_RY * 0.35)))
        const opacity = fadeIn * fadeOut * depthFade * 0.40
        if (opacity < 0.008) continue

        const SEGS = 120
        ctx.beginPath()
        let first = true
        for (let s = 0; s <= SEGS; s++) {
          const a = (s / SEGS) * Math.PI * 2
          const noise =
            Math.sin(a * 3  + t * 1.2 + r * 0.45) * (1 - ease) * 13 +
            Math.sin(a * 6  + t * 0.75 + r * 0.7) * (1 - ease) * 7  +
            Math.sin(a * 11 + t * 1.95 + r * 0.2) * (1 - ease) * 3.5

          const px = cx      + (ringRX + noise) * Math.cos(a)
          const py = DOME_CY + (ringRY + noise * 0.32) * Math.sin(a)

          if (first) { ctx.moveTo(px, py); first = false }
          else ctx.lineTo(px, py)
        }
        ctx.closePath()

        const li  = 1 - ease
        const rr  = Math.round(40  + li * 185)
        const gg  = Math.round(175 + li * 72)
        const bb  = Math.round(218 + li * 37)
        ctx.strokeStyle = `rgba(${rr},${gg},${bb},${opacity})`
        ctx.lineWidth   = (1 - ease) * 1.7 + 0.3
        ctx.stroke()
      }

      // ─── 4. Caustic bloom ────────────────────────────────────────────────
      const spot = ctx.createRadialGradient(cx, LIGHT_Y, 0, cx, LIGHT_Y, 70)
      spot.addColorStop(0,    'rgba(255,255,255,0.96)')
      spot.addColorStop(0.18, 'rgba(220,248,255,0.72)')
      spot.addColorStop(0.50, 'rgba(144,224,239,0.28)')
      spot.addColorStop(1,    'rgba(72,202,228,0)')
      ctx.fillStyle = spot
      ctx.beginPath()
      ctx.arc(cx, LIGHT_Y, 70, 0, Math.PI * 2)
      ctx.fill()

      const halo = ctx.createRadialGradient(cx, LIGHT_Y, 0, cx, DOME_CY + DOME_RY * 0.45, DOME_RX * 0.52)
      halo.addColorStop(0,    'rgba(255,255,255,0.25)')
      halo.addColorStop(0.22, 'rgba(144,224,239,0.13)')
      halo.addColorStop(0.60, 'rgba(72,202,228,0.04)')
      halo.addColorStop(1,    'rgba(55,190,220,0)')
      ctx.fillStyle = halo
      ctx.fillRect(0, 0, W, H)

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
