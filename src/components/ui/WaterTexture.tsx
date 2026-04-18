interface WaterTextureProps {
  overlay?: boolean
}

export default function WaterTexture({ overlay = false }: WaterTextureProps) {
  const prefix   = overlay ? 'ov' : 'bg'
  const duration = overlay ? '18s' : '24s'

  return (
    <div
      className="absolute inset-0 pointer-events-none overflow-hidden"
      style={{ zIndex: overlay ? 3 : 1, opacity: overlay ? 0.32 : 1 }}
    >
      {/* SVG is 200% wide so we can scroll it –50% seamlessly */}
      <svg
        width="200%"
        height="100%"
        xmlns="http://www.w3.org/2000/svg"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          animation: `waterFlow${prefix} ${duration} linear infinite`,
        }}
      >
        <defs>
          {/* Fade mask */}
          <linearGradient id={`${prefix}CausticFade`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor="white" stopOpacity="1" />
            <stop offset="65%"  stopColor="white" stopOpacity="0.5" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </linearGradient>
          <mask id={`${prefix}CausticMask`}>
            <rect width="100%" height="100%" fill={`url(#${prefix}CausticFade)`} />
          </mask>

          {/* Ripple — stitchTiles makes it tile seamlessly horizontally */}
          <filter id={`${prefix}Water`} x="0%" y="0%" width="100%" height="100%"
            colorInterpolationFilters="sRGB">
            <feTurbulence
              type="turbulence"
              baseFrequency="0.018 0.010"
              numOctaves="4"
              seed={overlay ? 11 : 3}
              stitchTiles="stitch"
              result="noise"
            />
            <feColorMatrix
              type="matrix"
              values="0 0 0 0 0.25
                      0 0 0 0 0.70
                      0 0 0 0 0.85
                      0 0 0 0.16 0"
              result="coloredNoise"
            />
            <feBlend in="SourceGraphic" in2="coloredNoise" mode="screen" />
          </filter>

          {/* Caustics */}
          <filter id={`${prefix}Caustics`} x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.045 0.030"
              numOctaves="3"
              seed={overlay ? 14 : 7}
              stitchTiles="stitch"
              result="cNoise"
            />
            <feColorMatrix
              type="matrix"
              values="0 0 0 0 0.40
                      0 0 0 0 0.80
                      0 0 0 0 0.95
                      0 0 0 0.24 0"
              result="causticColor"
            />
            <feBlend in="SourceGraphic" in2="causticColor" mode="screen" />
          </filter>
        </defs>

        {/* Two side-by-side tiles — the CSS scroll loops them seamlessly */}
        <rect x="0"   width="50%" height="100%" fill="transparent" filter={`url(#${prefix}Water)`} />
        <rect x="50%" width="50%" height="100%" fill="transparent" filter={`url(#${prefix}Water)`} />

        {/* Caustics on upper half, both tiles */}
        <rect x="0"   width="50%" height="100%" fill="transparent"
          filter={`url(#${prefix}Caustics)`} opacity="0.85" mask={`url(#${prefix}CausticMask)`} />
        <rect x="50%" width="50%" height="100%" fill="transparent"
          filter={`url(#${prefix}Caustics)`} opacity="0.85" mask={`url(#${prefix}CausticMask)`} />
      </svg>

      <style>{`
        @keyframes waterFlow${prefix} {
          from { transform: translateX(0); }
          to   { transform: translateX(-50%); }
        }
      `}</style>
    </div>
  )
}
