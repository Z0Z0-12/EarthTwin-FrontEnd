# FrontEndDesign — Project Documentation

> A React + TypeScript + Vite underwater-themed frontend, featuring a live 3D Earth, layered water surface effects, animated bubbles, god rays, and glassmorphism UI.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Folder Structure](#2-folder-structure)
3. [Tech Stack & Dependencies](#3-tech-stack--dependencies)
4. [Color System](#4-color-system)
5. [Z-Index Stack](#5-z-index-stack)
6. [Component Reference](#6-component-reference)
   - 6.1 [App.tsx](#61-apptsx)
   - 6.2 [Navbar](#62-navbar)
   - 6.3 [EarthScene](#63-earthscene)
   - 6.4 [WaterSurface](#64-watersurface)
   - 6.5 [WaterTexture](#65-watertexture)
   - 6.6 [Bubbles](#66-bubbles)
   - 6.7 [Starfield](#67-starfield)
   - 6.8 [AnimatedText](#68-animatedtext)
   - 6.9 [GradientOrb](#69-gradientorb)
   - 6.10 [MagneticButton](#610-magneticbutton)
   - 6.11 [GridBackground](#611-gridbackground)
7. [Hooks](#7-hooks)
8. [Animation Techniques](#8-animation-techniques)
9. [Build & Config](#9-build--config)
10. [Design Decisions & Evolution](#10-design-decisions--evolution)

---

## 1. Project Overview

This is a single-page frontend built for immersive visual design. The current state of the page is a full-viewport underwater scene:

- A **3D Earth globe** (GLB model) rendered with Three.js sits at the centre of the viewport
- A **water surface dome** (concentric expanding elliptical rings, god rays, caustic bloom) occupies the upper portion — giving the impression that the viewer is submerged underwater looking up
- **Animated bubbles** float from bottom to top, passing in front of the globe
- **Layered SVG water texture** (turbulence + caustics) scrolls in one direction continuously across the entire page
- A **frosted glass navbar** floats at the top, almost invisible against the underwater scene

The page is the foundation for a larger website — sections, body copy, and additional pages will be built on top of this environment.

---

## 2. Folder Structure

```
FrontEndDesign/
├── src/
│   ├── assets/                   # Static assets & 3D models
│   │   ├── earth.glb             # ← Active: 3D Earth model
│   │   ├── tree.glb              # Available (unused currently)
│   │   ├── alien_plant.glb       # Available
│   │   ├── drop_of_water.glb     # Available
│   │   ├── everest.glb           # Available
│   │   └── hero.png
│   │
│   ├── components/
│   │   ├── layout/
│   │   │   ├── Navbar.tsx        # Fixed top navigation
│   │   │   └── Footer.tsx        # Page footer
│   │   │
│   │   ├── scene/
│   │   │   ├── EarthScene.tsx    # Three.js Earth canvas
│   │   │   └── TreeScene.tsx     # Three.js Tree canvas (unused)
│   │   │
│   │   ├── sections/             # Page body sections (ready to use)
│   │   │   ├── Hero.tsx
│   │   │   ├── About.tsx
│   │   │   ├── Services.tsx
│   │   │   ├── Work.tsx
│   │   │   └── Contact.tsx
│   │   │
│   │   └── ui/                   # Reusable UI primitives
│   │       ├── AnimatedText.tsx
│   │       ├── Bubbles.tsx
│   │       ├── GradientOrb.tsx
│   │       ├── GridBackground.tsx
│   │       ├── MagneticButton.tsx
│   │       ├── Starfield.tsx     # Built but not in current scene
│   │       ├── WaterSurface.tsx
│   │       └── WaterTexture.tsx
│   │
│   ├── hooks/
│   │   ├── useMousePosition.ts
│   │   └── useScrollProgress.ts
│   │
│   ├── lib/
│   │   └── utils.ts              # cn() helper
│   │
│   ├── App.tsx                   # Root layout — the underwater scene
│   ├── index.css                 # CSS variables + global base styles
│   └── main.tsx                  # React entry point
│
├── vite.config.ts
├── tsconfig.app.json
├── tsconfig.json
├── package.json
└── DOCUMENTATION.md
```

---

## 3. Tech Stack & Dependencies

### Core

| Package | Version | Role |
|---|---|---|
| `react` + `react-dom` | ^19.2.4 | UI framework |
| `typescript` | ~5.9.3 | Type safety |
| `vite` | ^8.0.1 | Build tool + dev server |
| `@vitejs/plugin-react` | ^6.0.1 | JSX transform |
| `tailwindcss` + `@tailwindcss/vite` | ^4.2.2 | Utility CSS |

### Animation

| Package | Version | Role |
|---|---|---|
| `framer-motion` | ^12.38.0 | React component animations |
| `gsap` + `@gsap/react` | ^3.14.2 | Complex timeline animations (available) |

### 3D

| Package | Version | Role |
|---|---|---|
| `three` | ^0.183.2 | 3D engine |
| `@react-three/fiber` | ^9.5.0 | React renderer for Three.js |
| `@react-three/drei` | ^10.7.7 | Three.js helpers (OrbitControls, Bounds, etc.) |

### Utilities

| Package | Version | Role |
|---|---|---|
| `lucide-react` | ^1.7.0 | Icon library |
| `clsx` | ^2.1.1 | Conditional class names |
| `tailwind-merge` | ^3.5.0 | Tailwind conflict resolution |

---

## 4. Color System

### CSS Variables (`src/index.css`)

```css
:root {
  /* Aqua / Underwater Palette */
  --deep:        #010d18;   /* Deep ocean — page background */
  --ocean:       #0077b6;   /* Primary ocean blue */
  --mid-water:   #00b4d8;   /* Mid-tone teal */
  --aqua:        #48cae4;   /* Bright aqua */
  --bright-aqua: #00d4ff;   /* Cyan highlight / accent */
  --shimmer:     #90e0ef;   /* Surface shimmer */

  /* Neutrals */
  --white:       #FFFFFF;
  --white-muted: rgba(255,255,255,0.55);
  --border:      rgba(255,255,255,0.1);

  /* Semantic */
  --bg:          var(--deep);
  --text:        var(--white);
  --text-muted:  var(--white-muted);
  --accent:      var(--bright-aqua);
}
```

### Page Background Gradient (`App.tsx`)

A 7-stop gradient that flows from the deepest teal at the top (matching the water surface dome) to bright aqua at the bottom — one continuous underwater environment with no seam:

```css
linear-gradient(
  180deg,
  #063d58 0%,    /* matches dome top — no seam */
  #085e7a 18%,
  #0a7490 32%,
  #0e8eab 52%,
  #1aa8c8 72%,
  #28bcd6 88%,
  #38c8e0 100%   /* bright aqua bottom */
)
```

### Water Surface Dome Colors

All teal family — no navy or black anywhere:

| Stop | Color | Opacity | Description |
|---|---|---|---|
| 0% | `rgb(6, 80, 125)` | 0.35 | Near light source — lighter |
| 14% | `rgb(5, 65, 105)` | 0.82 | Richest deep teal |
| 38% | `rgb(4, 58, 95)` | 0.88 | Peak darkness |
| 58% | `rgb(6, 70, 108)` | 0.70 | |
| 74% | `rgb(10, 90, 130)` | 0.38 | Beginning to fade |
| 87% | `rgb(16, 115, 158)` | 0.14 | Nearly transparent |
| 100% | `rgb(25, 148, 188)` | 0.00 | Fully transparent → background |

---

## 5. Z-Index Stack

The page renders many overlapping layers. Here is the complete hierarchy from back to front:

```
z-index    Layer
────────   ──────────────────────────────────────────────
  0        Page background gradient (App.tsx div)
  1        WaterTexture — background pass (SVG turbulence)
  2        (reserved)
  3        WaterTexture — overlay pass (in front of earth)
  4        (reserved)
  5        WaterSurface canvas (god rays, rings, bloom, darkening)
  6        EarthScene canvas (3D globe)
  7        Bubbles canvas (floating particles)
 50        Navbar (fixed, always on top)
```

**Why this order matters:**
- The WaterTexture overlay (z:3) passes in front of the earth — giving the water-over-globe effect
- WaterSurface (z:5) is the dome/ceiling — it sits in front of the texture but behind the globe
- The Earth (z:6) renders in front of the dome so it looks like it's submerged below the water surface
- Bubbles (z:7) float in front of everything for full 3D depth

---

## 6. Component Reference

### 6.1 `App.tsx`

The root layout. Currently renders only the underwater scene (no body sections yet).

```tsx
<div style={{ background: 'linear-gradient(...)' }}>
  <WaterTexture />            {/* z:1 — base water ripple */}
  <Navbar />                  {/* z:50 */}
  <div style={{ zIndex: 6 }}> {/* Earth container */}
    <EarthScene />
  </div>
  <WaterTexture overlay />    {/* z:3 — front water ripple */}
  <WaterSurface />            {/* z:5 — dome, rays, rings */}
  <div style={{ zIndex: 7 }}> {/* Bubbles container */}
    <Bubbles />
  </div>
</div>
```

---

### 6.2 `Navbar`

**File:** `src/components/layout/Navbar.tsx`

A fixed top navigation bar designed to feel like it's part of the underwater scene rather than a separate UI element.

**Styling:**
```css
background-color: rgba(6, 50, 78, 0.08)   /* 8% opacity — almost invisible */
backdrop-filter: blur(18px)               /* frosted glass effect */
border-bottom: 1px solid rgba(144, 224, 239, 0.08)  /* aqua tint, barely visible */
```

**Contents:**
- **Logo**: "FORGE" in white with `text-shadow: 0 0 20px rgba(144,224,239,0.5)` glow
- **Nav links**: About / Services / Work / Contact — white at 70% opacity, full white on hover
- **Sign in**: Ghost button, aqua-tinted border
- **Log in**: Semi-transparent teal glass button (`rgba(10,120,160,0.55)`) with aqua border and glow

**Design intent:** The navbar has only 8% background opacity so the water surface waves and rings bleed through it. The blur softens those elements just enough for text to remain readable. It feels like the water itself is slightly frosted where the nav lives.

---

### 6.3 `EarthScene`

**File:** `src/components/scene/EarthScene.tsx`

Renders the interactive 3D Earth using React Three Fiber.

**Camera:** `position=[0, 0, 3.8]`, `fov=45`
The camera was pulled back to `z=3.8` (from an original `z=2.8`) after the canvas container was increased to `700×700px`. This maintains the same visual size while giving enough canvas margin that the sphere's edges are never clipped.

**Lighting:**
| Light | Position | Intensity | Colour | Purpose |
|---|---|---|---|---|
| Ambient | — | 0.15 | white | Soft global fill |
| Directional (main) | [5, 3, 4] | 2.5 | white | Simulates sunlight |
| Directional (fill) | [-4, -1, -2] | 0.3 | `#4488ff` | Blue atmospheric rim |

**Animation:**
```ts
useFrame((_, delta) => {
  ref.current.rotation.y += delta * 0.08  // slow passive spin
})
```

**Controls:** `OrbitControls` — user can click-drag to rotate manually. Zoom and pan are disabled. `dampingFactor: 0.06` gives a smooth deceleration after releasing the drag.

**Container size:** `700×700px` centred in the viewport below the navbar (`top: 64px`).

---

### 6.4 `WaterSurface`

**File:** `src/components/ui/WaterSurface.tsx`

The most complex component. A full-viewport canvas that renders 4 layered effects to simulate looking up at a water surface from below.

**Key geometry constants:**
```ts
const DOME_CY = NAV_H          // 64px — top reference of dome
const DOME_RX = W * 1.1        // 110% of viewport width — sides go off-screen
const DOME_RY = H * 0.33       // 33% of viewport height — dome depth
const LIGHT_Y = NAV_H + 12     // 76px — caustic bloom position
```

`DOME_RX > viewport width` is intentional — it ensures the ellipse clipping edges (if any) always fall outside the visible area, eliminating hard side borders.

**Layer 1 — God Rays (14 rays)**

Trapezoid shapes fanning out from the light source downward. Each ray has independent sway and pulse:

```ts
sway  = sin(t * 0.45 + i * 0.8) * 18    // horizontal drift
pulse = 0.55 + 0.45 * sin(t * 0.5 + i * 0.65)  // opacity breath
```

Gradient: `white → #90e0ef → #48cae4 → transparent`

**Layer 2 — Surface Darkening (pure radial gradient, no hard clip)**

A radial gradient centred on the light source that darkens the dome region. Critically, it fades to `rgba(25,148,188, 0.00)` at its outer edge — the same approximate colour as the background at that depth. This means the boundary between dome and background is invisible by design.

**Layer 3 — Concentric Wave Rings (30 rings)**

The signature visual. Each ring is a perturbed ellipse that expands outward from the light source continuously:

```ts
phase  = (r/RING_N + t * 0.042) % 1   // cycling 0→1
ease   = Math.pow(phase, 0.60)         // fast expansion, slow fade
ringRX = ease * DOME_RX               // horizontal radius
ringRY = ease * DOME_RY * 0.76        // vertical — 24% foreshortened
```

**Foreshortening** (ringRY = 76% of ringRX) is the key to the 3D perspective. Looking up at a water surface from below, the rings appear as flattened ellipses — taller rings in the distance (wider phase, lower ease) are more compressed vertically.

Each ring is perturbed by 3 layered sine waves to look organic:
```ts
noise = sin(a*3  + t*1.2  + r*0.45) * (1-ease) * 13   // low freq
      + sin(a*6  + t*0.75 + r*0.7)  * (1-ease) * 7    // mid freq
      + sin(a*11 + t*1.95 + r*0.2)  * (1-ease) * 3.5  // high freq
```

Perturbation amplitude is `(1-ease)` — inner rings are heavily distorted, outer ones are smoother (matching real water physics).

Ring colour transitions from deep teal (outer) to bright cyan-white (inner):
```ts
R = 40  + (1-ease) * 185
G = 175 + (1-ease) * 72
B = 218 + (1-ease) * 37
```

**Layer 4 — Caustic Bloom**

Two nested radial gradients at the light source:
- **Spot** (70px): `white → #dcf8ff → #90e0ef → transparent`
- **Halo** (52% of DOME_RX): `white (0.25) → #90e0ef → #48cae4 → transparent`

**Animation increment:** `t += 0.007` per frame (~60fps = 0.42 units/sec)

---

### 6.5 `WaterTexture`

**File:** `src/components/ui/WaterTexture.tsx`

An SVG-based water ripple + caustics overlay. Rendered twice — once behind the earth (z:1) and once in front (z:3, 32% opacity).

**Key technique — seamless one-directional scroll:**

The SVG is `200%` wide, containing two identical 50%-width tiles. A CSS animation translates the SVG from `translateX(0)` to `translateX(-50%)` linearly and infinitely. When tile 1 exits left, tile 2 seamlessly takes its place:

```css
@keyframes waterFlowbg {
  from { transform: translateX(0%); }
  to   { transform: translateX(-50%); }
}
duration: 24s (background), 18s (overlay)
```

`stitchTiles="stitch"` on the `feTurbulence` element ensures the pattern tiles seamlessly at the 50% boundary — no visible seam.

**Why two separate instances:** The overlay uses `seed={11}` (vs background `seed={3}`) so the two passes look slightly different. At 32% opacity the overlay doesn't look identical to the background layer, giving natural depth.

**Filter 1 — Water turbulence:**
```xml
<feTurbulence type="turbulence"
  baseFrequency="0.018 0.010"
  numOctaves="4"
  stitchTiles="stitch"
/>
<feColorMatrix values="
  0 0 0 0 0.25    ← R (teal)
  0 0 0 0 0.70    ← G
  0 0 0 0 0.85    ← B
  0 0 0 0.16 0    ← Alpha: 16% opacity
"/>
<feBlend mode="screen" />
```

**Filter 2 — Caustics (upper half only, fade-masked):**
```xml
<feTurbulence type="fractalNoise"
  baseFrequency="0.045 0.030"
  numOctaves="3"
  stitchTiles="stitch"
/>
<feColorMatrix values="
  0 0 0 0 0.40
  0 0 0 0 0.80
  0 0 0 0 0.95
  0 0 0 0.24 0    ← 24% opacity
"/>
```

A vertical linear gradient mask (`100% → 50% → 0%` from top to bottom) fades the caustics out before they reach the bottom half, preventing a hard edge.

---

### 6.6 `Bubbles`

**File:** `src/components/ui/Bubbles.tsx`

A canvas particle system (38 bubbles) running at 60fps via `requestAnimationFrame`.

**Per-bubble properties:**
| Property | Range | Description |
|---|---|---|
| `radius` | 3–17px | Visual size |
| `speed` | 0.3–0.9 | px/frame upward drift |
| `wobbleAmount` | 6–24px | Horizontal swing amplitude |
| `wobbleSpeed` | 0.008–0.028 | Sine frequency of wobble |
| `wobbleOffset` | 0–2π | Phase offset (randomises timing) |
| `opacity` | 0.10–0.45 | Base translucency |

**Each bubble renders 3 layers:**
1. **Outer ring** — `strokeStyle rgba(255,255,255, opacity+0.15)`, lineWidth 1.2
2. **Fill** — `rgba(255,255,255, opacity*0.25)` — very translucent interior
3. **Specular highlight** — Radial gradient from top-left quadrant, simulating a glass-like light reflection

**Horizontal wobble:**
```ts
const wobbleX = b.x + Math.sin(t * b.wobbleSpeed + b.wobbleOffset) * b.wobbleAmount
```
The bubble's rendered X position is `wobbleX` but its stored `b.x` is fixed — only the visual drifts, the base trajectory stays vertical.

**Respawn:** When `b.y + b.radius < 0` (exits top of canvas), the bubble resets to a random X at the bottom.

**Initialisation:** All 38 bubbles are created at random Y positions (`randomY=true`) so the canvas fills with bubbles immediately on load rather than waiting for them to rise from the bottom.

---

### 6.7 `Starfield`

**File:** `src/components/ui/Starfield.tsx`

Canvas-based star field — 320 stars. Built during the space-theme phase. Not currently used in `App.tsx` but retained for potential future use.

**Star mix:** 75% small (0.2–0.8px radius), 25% larger (0.8–2px radius)

**Twinkling:** 40% of stars twinkle:
```ts
opacity = baseOpacity * (0.55 + 0.45 * Math.sin(t * twinkleSpeed + twinkleOffset))
```

**Glow:** Larger stars (radius > 1px) render a soft radial gradient halo at 4× radius.

---

### 6.8 `AnimatedText`

**File:** `src/components/ui/AnimatedText.tsx`

Two exported components using Framer Motion for entrance animations triggered on scroll into view.

**`AnimatedWords`** — splits text by spaces, staggers per word:
```ts
initial:   { opacity: 0, y: 24 }
animate:   { opacity: 1, y: 0 }
delay:     props.delay + wordIndex * 0.08
duration:  0.6
ease:      [0.22, 1, 0.36, 1]   // custom ease-out
```

**`AnimatedChars`** — splits text by character, staggers per char with a 3D flip:
```ts
initial:  { opacity: 0, y: 40, rotateX: -90 }
animate:  { opacity: 1, y: 0,  rotateX: 0 }
delay:    props.delay + charIndex * 0.04
```
`transformOrigin: 'bottom'` makes each character flip up from its baseline.

Both components use `whileInView` + `viewport={{ once: true }}` so they animate once when the section scrolls into view and don't replay on scroll back.

---

### 6.9 `GradientOrb`

**File:** `src/components/ui/GradientOrb.tsx`

A blurred coloured circle used as ambient background light. Rendered with `position: absolute` and controlled entirely via props.

**Props:**
| Prop | Type | Default | Description |
|---|---|---|---|
| `color` | `'purple'|'pink'|'green'|'blue'` | `'purple'` | Colour from map |
| `size` | `number` | 600 | Width & height in px |
| `blur` | `number` | 120 | CSS filter blur in px |
| `opacity` | `number` | 0.15 | Base opacity |
| `animate` | `boolean` | true | Enable pulse animation |
| `className` | `string` | — | Position utilities |

**Pulse animation:**
```ts
animate: {
  scale:   [1, 1.15, 1],
  opacity: [opacity, opacity * 1.4, opacity]
}
duration: 6–10s (random per instance)
```

---

### 6.10 `MagneticButton`

**File:** `src/components/ui/MagneticButton.tsx`

A button/link that physically follows the cursor when hovered, creating a magnetic attraction effect.

**How it works:**
```ts
// On mouse move over the container:
const cx = rect.left + rect.width / 2
const cy = rect.top  + rect.height / 2
setPosition({
  x: (e.clientX - cx) * 0.35,   // 35% of cursor offset
  y: (e.clientY - cy) * 0.35,
})

// Framer Motion spring follows that position:
animate={{ x: position.x, y: position.y }}
transition={{ type: 'spring', stiffness: 200, damping: 18 }}
```

The `0.35` multiplier keeps the movement subtle — strong enough to feel magnetic, not so strong it flies off-centre. On mouse leave, position resets to `{x:0, y:0}` and the spring returns it home.

Renders as `<a>` if `href` is provided, otherwise `<button>`.

---

### 6.11 `GridBackground`

**File:** `src/components/ui/GridBackground.tsx`

A subtle CSS grid pattern used in some sections (Hero). Uses `backgroundImage` with two linear gradients to create horizontal and vertical lines at 64px intervals:

```css
backgroundImage: `
  linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px),
  linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)
`
backgroundSize: '64px 64px'
```

A radial mask (`ellipse 80% 80% at 50% 50%`) fades the grid toward the edges so it only appears strongly in the centre.

---

## 7. Hooks

### `useMousePosition`

**File:** `src/hooks/useMousePosition.ts`

```ts
function useMousePosition(): { x: number; y: number }
```

Tracks real-time cursor position globally. Passive event listener for performance. Currently used in the Hero section parallax glow.

### `useScrollProgress`

**File:** `src/hooks/useScrollProgress.ts`

```ts
function useScrollProgress(): number   // 0.0 → 1.0
```

Calculates how far down the page the user has scrolled as a fraction. Used in the Navbar to drive a scroll-progress bar (available when sections are added).

---

## 8. Animation Techniques

### Canvas `requestAnimationFrame` loop pattern

All canvas components follow the same pattern:
```ts
useEffect(() => {
  const canvas = canvasRef.current as HTMLCanvasElement
  const ctx = canvas.getContext('2d')!
  let animId: number
  let t = 0

  const draw = () => {
    ctx.clearRect(0, 0, W, H)
    t += INCREMENT           // advance time
    // ... draw everything
    animId = requestAnimationFrame(draw)
  }

  draw()
  return () => cancelAnimationFrame(animId)  // cleanup
}, [])
```

`t` is a continuous float that drives all sine-based animations. Increment values:
- `WaterSurface`: `t += 0.007`
- `Bubbles`: `t += 1` (integer, directly used as frame count)
- `Starfield`: `t += 1`

### SVG `feTurbulence` + `feColorMatrix` + `feBlend`

Used in `WaterTexture` for the water ripple and caustic light effects. The pipeline:
1. `feTurbulence` — generates procedural noise
2. `feColorMatrix` — tints the noise to teal/aqua colours with controlled opacity
3. `feBlend mode="screen"` — additively composites over the page content (screen blend lightens, never darkens)

`stitchTiles="stitch"` enables seamless tiling at the SVG width boundary.

### Framer Motion `whileInView`

Used for all section content entrance animations:
```tsx
<motion.div
  initial={{ opacity: 0, y: 30 }}
  whileInView={{ opacity: 1, y: 0 }}
  viewport={{ once: true }}
  transition={{ duration: 0.6, delay: 0.2 }}
/>
```

`once: true` means the animation fires once when the element enters the viewport and doesn't replay on scroll-back.

### Spring physics

Magnetic button and hero parallax glow use spring physics:
```ts
// Magnetic button — snappy
{ type: 'spring', stiffness: 200, damping: 18 }

// Parallax glow — slow and floaty
{ type: 'spring', stiffness: 40, damping: 20 }
```

Higher stiffness = faster snap, lower damping = more bounce.

---

## 9. Build & Config

### Vite (`vite.config.ts`)

```ts
defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
})
```

The `@/` alias means all imports can be written as `@/components/...` rather than relative paths.

### TypeScript (`tsconfig.app.json`)

- **Target**: ES2023
- **Strict**: true — catches null errors, unused vars, etc.
- **Path alias**: `"@/*": ["src/*"]` (mirrors Vite alias)
- **JSX**: react-jsx (automatic runtime, no `import React` needed)

### Tailwind CSS v4

Loaded via the `@tailwindcss/vite` plugin — no `tailwind.config.js` file needed. CSS is imported via:
```css
@import "tailwindcss";
```
All Tailwind utilities are available globally.

### `lib/utils.ts`

```ts
import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
```

Standard pattern for merging Tailwind classes conditionally without conflicts.

---

## 10. Design Decisions & Evolution

This section documents the key decisions made during the design process and the reasoning behind them.

### Theme evolution

The project went through two distinct visual phases:

**Phase 1 — Space / Dark purple (abandoned)**
- Background: `#050508` near-black
- Accents: `#6c63ff` purple, `#ff6584` pink
- Glassmorphism with dark surfaces
- Starfield background
- Discarded: the theme didn't match the GLB assets available (earth, tree, water drop)

**Phase 2 — Underwater (current)**
- Background: deep ocean teal gradient
- Accents: cyan, aqua, `#90e0ef` shimmer
- Water surface dome, god rays, bubbles
- Matches the earth GLB perfectly — the globe sits underwater

### Color unification problem

One of the major challenges was the dome and background existing as two separate color systems:
- **Symptom**: Visible horizontal line where the dark navy dome met the bright aqua background
- **Root cause**: The dome used navy/black tones (`rgba(4,22,48)`) while the background used bright aqua (`#caf0f8`)
- **Solution**: Rebuilt the background gradient to start at `#063d58` (same family as the dome's deep teal) and the dome to fade from teal to transparent rather than from black to transparent. Both sides of the boundary now have the same colour — the seam disappears mathematically.

### Hard edge elimination

The water surface dome originally used `ctx.ellipse()` with `ctx.clip()` to contain the wave rings. This produced:
- Sharp left/right side edges where the ellipse intersected the viewport
- A hard bottom boundary line

**Solution:**
1. Removed `ctx.clip()` entirely — all effects now dissolve through gradients
2. Set `DOME_RX = W * 1.1` so any residual ellipse geometry is always off-screen
3. The dome darkening gradient fades to transparent well before its mathematical edge
4. The wave rings have an additional `depthFade` multiplier that softens them before they reach the dome boundary

### Water texture one-directional flow

Originally the `feTurbulence` `baseFrequency` was animated: `values="0.018; 0.022; 0.018"`. This caused the texture to pulse in and out (expand → contract → expand) which was visually disturbing.

**Solution:**
1. Removed all `<animate>` from `baseFrequency` — pattern is now static
2. Made the SVG `200%` wide with two tiled copies
3. Used a CSS `translateX(0 → -50%)` linear animation for true one-directional scrolling
4. Added `stitchTiles="stitch"` to ensure the tiles join seamlessly at the loop point

### Earth clipping

Early attempts to display the earth GLB resulted in the sphere being clipped at the canvas edges (the globe looked flat-sided). This happened because the canvas container was `520×520px` — smaller than the sphere's apparent size.

**Solution:** Increased container to `700×700px` and pushed the camera from `z=2.8` to `z=3.8`. The larger canvas provides enough margin; the camera pullback maintains the same visual size.

### Navbar integration

The navbar went through several iterations:
1. **Beige glass** (light theme phase) — wrong when background turned dark
2. **Dark opaque** (`rgba(6,13,36, 0.85)`) — too separate from the scene
3. **Transparent with high blur** (`transparent`, `blur(32px)`) — better but still felt like a band
4. **Current: 8% opacity teal** (`rgba(6,50,78, 0.08)`, `blur(18px)`) — nearly invisible; the water rings and god rays bleed through, making the navbar feel like part of the water rather than a separate UI element. Text remains legible due to the blur softening the background noise.

---

*Documentation current as of the completion of the underwater scene foundation. Body sections (Hero, About, Services, Work, Contact) are built and ready in `src/components/sections/` — they will be integrated into `App.tsx` as the project progresses.*
