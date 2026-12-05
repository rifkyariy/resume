import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

// Spray-painted tag behind the character on the hero shot (glb space; camera 0 looks at [0, 0.22, 0.2]).
// Tag-style webfont with a soft spray mist, fine overspray dots and paint drips.
// Animates on load: sprayed left→right, then the drips run down.
// const TEXT = 'Rifky Ari' // gap so the head sits between the words
const TEXT = 'Resume' // gap so the head sits between the words

const FONT = '"Sedgwick Ave Display"' // OFL graffiti handstyle (Google Fonts)
const PAINT = '#7dff2a' // Stabilo Boss green
const W = 2400, H = 900
const SPACING = '-20px' // letter spacing of the tag
const INK = 12 // comic drop-shadow offset (canvas px)
// Spray pattern seed: fixed so the tag looks the same every visit. Try others with ?seed=N in the URL, then set the one you like here.
const SEED = +(new URLSearchParams(location.search).get('seed') || 444)
const DELAY = 0.9 // let the loading screen fade first
const SPRAY = 1.4 // seconds to spray the tag
const RUN = 1.6 // seconds for the drips to run

type Drip = { x: number; y: number; len: number; w: number }

function rand(seed: number) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647) }

export default function GraffitiTitle() {
  const canvas = useMemo(() => Object.assign(document.createElement('canvas'), { width: W, height: H }), [])
  const tex = useMemo(() => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }, [canvas])
  const art = useRef<{ base: HTMLCanvasElement; drips: Drip[] } | null>(null)
  const layers = useMemo(() => {
    const mk = () => Object.assign(document.createElement('canvas'), { width: W, height: H })
    const paint = mk(), ink = mk(), dots = mk()
    // comic halftone: rotated dot grid, dots grow toward the bottom of the letters (shadow side)
    const d = dots.getContext('2d')!; d.fillStyle = '#2b7d0a'
    const step = 20, top = H * 0.4 - 40
    for (let gy = -H; gy < 2 * H; gy += step) for (let gx = -W; gx < 2 * W; gx += step) {
      const x = (gx - gy) * 0.7071 + W / 2, y = (gx + gy) * 0.7071
      if (x < 0 || y < 0 || x > W || y > H) continue
      const rad = y > H * 0.4 + 150 ? 0 : Math.min(1, Math.max(0, (y - top) / 260)) * step * 0.42 // letters only, not the thin drips
      if (rad > 0.6) { d.beginPath(); d.arc(x, y, rad, 0, 7); d.fill() }
    }
    return { paint, ink, dots }
  }, [])
  const start = useRef(-1)
  const done = useRef(false)

  // build the static layers once the font is in
  useEffect(() => {
    document.fonts.load(`300px ${FONT}`).then(() => {
      const r = rand(SEED)
      const base = Object.assign(document.createElement('canvas'), { width: W, height: H })
      const g = base.getContext('2d')!
      const text = (ctx: CanvasRenderingContext2D) => {
        ctx.font = `330px ${FONT}`; (ctx as any).letterSpacing = SPACING; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        ctx.save(); ctx.translate(W / 2, H * 0.4); ctx.rotate(-0.05); ctx.fillText(TEXT, 0, 0)
        ctx.restore()
      }
      // Spray look kept clean: smooth mist halo, a softened solid stroke, and a light sprinkle of fine dots.
      g.fillStyle = PAINT
      g.filter = 'blur(12px)'; g.globalAlpha = 0.12; text(g) // light spray mist
      g.filter = 'blur(0.6px)'; g.globalAlpha = 1; text(g) // crisp stroke, like the reference tags
      g.filter = 'none'
      const mask = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d')!
      mask.fillStyle = '#fff'; text(mask)
      const a = mask.getImageData(0, 0, W, H).data
      const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && a[(y * W + x) * 4 + 3] > 128
      const touches = (x: number, y: number, d: number) => solid(x + d, y) || solid(x - d, y) || solid(x, y + d) || solid(x, y - d)
      // big blobs: centre just outside the outline, radius reaching back into the stroke, so they bulge off the letter
      for (let i = 0; i < 2000; i++) { // most samples miss the thin outline; this yields ~1 in 3 of before // sizes are canvas px; the canvas shows ~5x smaller on screen
        const x = (r() * W) | 0, y = (r() * H) | 0, rad = 6 + r() ** 2 * 18
        if (solid(x, y) && !(solid(x + 3, y) && solid(x - 3, y) && solid(x, y + 3) && solid(x, y - 3))) { g.globalAlpha = 0.85 + r() * 0.15; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill() }
      }
      // fine specks: smaller and fainter the further they land from the letters
      for (let i = 0; i < 16000; i++) {
        const x = (r() * W) | 0, y = (r() * H) | 0, d = 3 + ((r() ** 2 * 26) | 0)
        if (!solid(x, y) && touches(x, y, d)) { g.globalAlpha = 0.35 + r() * 0.45; g.beginPath(); g.arc(x, y, 1.2 + r() ** 2 * 3 * (1 - d / 30), 0, 7); g.fill() }
      }
      g.globalAlpha = 1
      // drips: from the bottom edge of strokes in random columns
      const drips: Drip[] = []
      for (let x = 40; x < W - 40; x += 6) {
        if (r() > 0.13) continue
        for (let y = H - 1; y > 0; y--) if (solid(x, y)) { if (!solid(x, y - 24)) break; if (drips.some((d) => Math.abs(d.x - x) < 22)) break; drips.push({ x, y: y - 22, len: 30 + r() * 330, w: 4 + r() * 10 }); break }
      }
      // always drip from the bottom of the last letter (the closing "o"), whatever the seed picked
      g.font = `330px ${FONT}`; (g as any).letterSpacing = SPACING
      const right = W / 2 + g.measureText(TEXT).width / 2, lastW = g.measureText(TEXT.slice(-1)).width
      const lx = Math.round(right - lastW * 0.55)
      if (!drips.some((d) => Math.abs(d.x - lx) < 30))
        for (let y = H - 1; y > 0; y--) if (solid(lx, y)) { drips.push({ x: lx, y: y - 22, len: 140 + r() * 160, w: 7 + r() * 4 }); break }
      art.current = { base, drips }
    })
  }, [])

  useFrame(({ clock }) => {
    if (done.current || !art.current) return
    if (start.current < 0) start.current = clock.elapsedTime + DELAY
    const t = clock.elapsedTime - start.current
    const spray = THREE.MathUtils.clamp(t / SPRAY, 0, 1)
    const run = THREE.MathUtils.clamp((t - SPRAY * 0.6) / RUN, 0, 1)
    // 1) paint layer: tag + drips
    const p = layers.paint.getContext('2d')!
    p.clearRect(0, 0, W, H)
    p.drawImage(art.current.base, 0, 0)
    p.fillStyle = PAINT
    for (const d of art.current.drips) {
      const k = 1 - Math.pow(1 - run, 2 + d.w / 4)
      const len = 22 + d.len * k // starts at the stroke edge (22px is inside the letter)
      // real drip: a rounded blob of paint at the letter's edge, tapering into a thin run that ends in a bead
      const neck = Math.min(34, len)
      p.beginPath(); p.ellipse(d.x, d.y + 22, d.w * 1.35, d.w * 1.5, 0, 0, 7); p.fill()
      p.beginPath()
      p.moveTo(d.x - d.w * 1.2, d.y + 22); p.quadraticCurveTo(d.x - d.w * 0.5, d.y + 22 + neck * 0.5, d.x - d.w * 0.45, d.y + 22 + neck)
      p.lineTo(d.x - d.w * 0.45, d.y + len); p.lineTo(d.x + d.w * 0.45, d.y + len); p.lineTo(d.x + d.w * 0.45, d.y + 22 + neck)
      p.quadraticCurveTo(d.x + d.w * 0.5, d.y + 22 + neck * 0.5, d.x + d.w * 1.2, d.y + 22); p.closePath(); p.fill()
      p.beginPath(); p.ellipse(d.x, d.y + len, d.w * 0.85, d.w * 1.1, 0, 0, 7); p.fill()
    }
    // 2) comic shading: halftone dots only where there is paint
    p.globalCompositeOperation = 'source-atop'; p.drawImage(layers.dots, 0, 0); p.globalCompositeOperation = 'source-over'
    // 3) silhouette of the paint in the shadow colour
    const k = layers.ink.getContext('2d')!
    k.clearRect(0, 0, W, H); k.drawImage(layers.paint, 0, 0)
    k.globalCompositeOperation = 'source-in'; k.fillStyle = '#ff2bd6'; k.fillRect(0, 0, W, H); k.globalCompositeOperation = 'source-over'
    // 4) compose: offset comic shadow, then the paint, revealed left→right
    const g = canvas.getContext('2d')!
    g.clearRect(0, 0, W, H)
    g.save()
    g.beginPath(); g.rect(0, 0, W * (1 - Math.pow(1 - spray, 3)), H); g.clip()
    g.drawImage(layers.ink, INK * 1.4, INK * 1.4) // hard comic drop shadow, magenta (misprint-style)
    g.drawImage(layers.paint, 0, 0)
    g.restore()
    tex.needsUpdate = true
    if (spray >= 1 && run >= 1) done.current = true
  })

  return (
    <mesh position={[-.02, 0.45, -0.45]}>
      <planeGeometry args={[(1.6 * W) / 2048, (1.6 * H) / 2048]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  )
}
