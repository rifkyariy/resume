import { useEffect, useRef, type MutableRefObject } from 'react'
import { useThree, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import STICKER_LIST from '../data/stickers.json'
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js'

// Stickers projected onto the character as decals. x/y are fractions of the model's bounding box
// (0 = centre, ±0.5 = edge) seen from the front; size is a fraction of the model height; rot in degrees.
// Shared with scripts/build_me_glb.mjs, which aims each résumé camera stop at one sticker.
type Sticker = { src: string; x: number; y: number; size: number; rot: number; aspect?: number; stop?: number }
const STICKERS = STICKER_LIST as Sticker[]

// Cut out only the triangles near p (world space) so DecalGeometry doesn't walk the whole 1M-triangle mesh.
function nearbyPatch(mesh: any, p: THREE.Vector3, radius: number) {
  const g = mesh.geometry
  const pos = g.attributes.position
  const idx = g.index
  const local = mesh.worldToLocal(p.clone())
  const r = radius / mesh.matrixWorld.getMaxScaleOnAxis()
  const r2 = r * r
  const out: number[] = []
  const nrm: number[] = []
  const n = idx ? idx.count : pos.count
  const v = new THREE.Vector3()
  const tri = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  for (let i = 0; i < n; i += 3) {
    let near = false
    for (let k = 0; k < 3; k++) {
      const vi = idx ? idx.getX(i + k) : i + k
      tri[k].fromBufferAttribute(pos, vi)
      if (!near && v.copy(tri[k]).sub(local).lengthSq() < r2) near = true
    }
    if (!near) continue
    for (let k = 0; k < 3; k++) out.push(tri[k].x, tri[k].y, tri[k].z)
    const fn = new THREE.Vector3().subVectors(tri[2], tri[1]).cross(new THREE.Vector3().subVectors(tri[0], tri[1])).normalize()
    for (let k = 0; k < 3; k++) nrm.push(fn.x, fn.y, fn.z)
  }
  const patch = new THREE.BufferGeometry()
  patch.setAttribute('position', new THREE.Float32BufferAttribute(out, 3))
  patch.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3))
  const m = new THREE.Mesh(patch)
  m.matrixWorld.copy(mesh.matrixWorld)
  return m
}

// Out-of-focus stickers are blurred at the very end of the frame (after the comic shader), not on their textures.
// Each sticker has a twin on MASK_LAYER drawn as "how blurred" in a small mask target; FocusBlur (SpiderVerse.tsx)
// then blurs the finished image only where that mask is lit.
export const MASK_LAYER = 2
export const focusMask = new THREE.WebGLRenderTarget(512, 512)

export default function Stickers({ target, frameRef }: { target: THREE.Object3D; frameRef: MutableRefObject<number> }) {
  const scene = useThree((s) => s.scene)
  const blurs = useRef<{ stop: number; u: { value: number } }[]>([])
  // Stop k sits at camera frame 50·k; on the hero (frame 0) and past the last stop everything stays sharp.
  // Priority 0 runs before the EffectComposer (priority 1), so the mask is ready for this frame's post pass.
  useFrame(({ gl, camera, size }) => {
    const f = frameRef.current / 50
    const last = Math.max(0, ...blurs.current.map((b) => b.stop))
    const inResume = f > 0.5 && f < last + 0.5
    for (const b of blurs.current) {
      const target = inResume ? Math.min(1, Math.abs(f - b.stop)) : 0
      b.u.value += (target - b.u.value) * 0.15
    }
    const w = Math.max(1, size.width >> 1), h = Math.max(1, size.height >> 1)
    if (focusMask.width !== w || focusMask.height !== h) focusMask.setSize(w, h)
    const prev = gl.getRenderTarget(), prevMask = camera.layers.mask, prevAuto = gl.autoClear
    const clear = gl.getClearColor(new THREE.Color()), alpha = gl.getClearAlpha()
    gl.setRenderTarget(focusMask); gl.setClearColor(0x000000, 1); gl.autoClear = true
    camera.layers.set(MASK_LAYER)
    gl.render(scene, camera)
    camera.layers.mask = prevMask
    gl.setRenderTarget(prev); gl.setClearColor(clear, alpha); gl.autoClear = prevAuto
  })
  const get = useThree((s) => s.get)
  useEffect(() => {
    let mesh: any = null
    target.traverse((o: any) => {
      if (o.isMesh && !mesh) mesh = o
    })
    if (!mesh) return
    target.updateWorldMatrix(true, true)
    const box = new THREE.Box3().setFromObject(mesh)
    const c = box.getCenter(new THREE.Vector3())
    const s = box.getSize(new THREE.Vector3())
    const ray = new THREE.Raycaster()
    const loader = new THREE.TextureLoader()
    const list: Sticker[] = STICKERS.map((st) => ({ ...st }))
    const built: ({ d: THREE.Mesh; twin: THREE.Mesh; tex: THREE.Texture } | null)[] = []
    const texCache = new Map<string, THREE.Texture>()

    // (re)build one sticker's decal + its blur-mask twin from list[i]
    const build = (i: number) => {
      const old = built[i]
      if (old) { scene.remove(old.d, old.twin); old.d.geometry.dispose(); (old.d.material as any).dispose(); (old.twin.material as any).dispose() }
      built[i] = null
      const st = list[i]
      const from = new THREE.Vector3(c.x + st.x * s.x, c.y + st.y * s.y, box.max.z + 1)
      ray.set(from, new THREE.Vector3(0, 0, -1))
      const hit = ray.intersectObject(mesh, false)[0]
      if (!hit || !hit.face) return
      const n = hit.face.normal.clone().transformDirection(mesh.matrixWorld)
      const orient = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n))
      orient.z += THREE.MathUtils.degToRad(st.rot)
      let tex = texCache.get(st.src)
      if (!tex) {
        tex = loader.load(`${import.meta.env.BASE_URL}${st.src}`)
        tex.colorSpace = THREE.SRGBColorSpace
        texCache.set(st.src, tex)
      }
      const aspect = st.aspect ?? 1
      const sz = st.size * s.y
      const patch = nearbyPatch(mesh, hit.point, sz * Math.max(1, aspect)) // wide badges need a wider patch
      const geo = new DecalGeometry(patch, hit.point, orient, new THREE.Vector3(sz * aspect, sz, sz * 0.6)) // aspect = width/height
      patch.geometry.dispose()
      // unlit, so the sticker art keeps its true colours instead of being shaded with the skin
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -4, depthWrite: false })
      const u = blurs.current[i]?.u ?? { value: 0 }
      blurs.current[i] = { stop: st.stop ?? 0, u }
      const maskMat = new THREE.ShaderMaterial({
        uniforms: { map: { value: tex }, amount: u },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform sampler2D map; uniform float amount; varying vec2 vUv; void main() { gl_FragColor = vec4(vec3(texture2D(map, vUv).a * amount), 1.0); }',
        transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false,
      })
      const twin = new THREE.Mesh(geo, maskMat)
      twin.layers.set(MASK_LAYER)
      const d = new THREE.Mesh(geo, mat)
      scene.add(twin, d)
      built[i] = { d, twin, tex }
    }
    list.forEach((_, i) => build(i))

    const stopEditor = EDIT ? startEditor({ list, built, build, mesh, box, c, s, get }) : null
    return () => {
      stopEditor?.()
      blurs.current = []
      built.forEach((b) => { if (!b) return; scene.remove(b.d, b.twin); b.d.geometry.dispose(); (b.d.material as any).dispose(); (b.twin.material as any).dispose() })
      texCache.forEach((t) => t.dispose())
    }
  }, [target, scene, get])
  return null
}

// ---------- Sticker editor: open the site with ?editSticker ----------
// Click a sticker to select it, drag it across the body, or use the keyboard:
//   arrows move (Shift = faster) · Q / E rotate · - / = resize · Tab next sticker · Esc deselect
// "Save" writes src/data/stickers.json through the dev server (vite.config.ts) and re-aims the camera stops.
const EDIT = new URLSearchParams(location.search).has('editSticker')

function startEditor({ list, built, build, mesh, box, c, s, get }: {
  list: Sticker[]; built: ({ d: THREE.Mesh } | null)[]; build: (i: number) => void
  mesh: any; box: THREE.Box3; c: THREE.Vector3; s: THREE.Vector3; get: () => any
}) {
  // saving rewrites stickers.json, which hot-reloads this module: carry the selection and status message across
  let sel = +(sessionStorage.getItem('stk-sel') ?? -1)
  let dragging = false
  const ray = new THREE.Raycaster()
  const panel = document.createElement('div')
  panel.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:9999;width:280px;padding:14px 16px;border-radius:16px;' +
    'background:rgba(15,17,22,.82);backdrop-filter:blur(14px);color:#f4f1ea;font:12px/1.5 -apple-system,system-ui,sans-serif;' +
    'border:1px solid rgba(255,255,255,.18);box-shadow:0 12px 40px rgba(0,0,0,.4)'
  document.body.appendChild(panel)
  document.body.style.userSelect = 'none'
  const name = (i: number) => list[i].src.split('/').pop()!.replace('.png', '')
  const render = (msg = '') => {
    const st = list[sel]
    panel.innerHTML = `<div style="font-weight:700;font-size:13px;margin-bottom:6px">Sticker editor</div>` +
      (st ? `<div><b style="color:#7dff2a">${name(sel)}</b> · stop ${st.stop ?? '-'}</div>
        <div style="font-variant-numeric:tabular-nums;opacity:.85">x ${st.x.toFixed(3)} · y ${st.y.toFixed(3)} · size ${st.size.toFixed(3)} · rot ${st.rot}°</div>`
        : `<div style="opacity:.8">Click a sticker to select it.</div>`) +
      `<div style="opacity:.6;margin:8px 0">Drag to move · arrows move (Shift faster) · Q/E rotate · −/= size · Tab next</div>
      <button id="stk-save" style="width:100%;padding:8px;border:0;border-radius:10px;background:#7dff2a;color:#0b0b0b;font-weight:700;cursor:pointer">Save</button>
      <div id="stk-msg" style="margin-top:6px;min-height:1em;opacity:.8">${msg}</div>`
    panel.querySelector<HTMLButtonElement>('#stk-save')!.onclick = save
  }
  const highlight = () => built.forEach((b, i) => b && ((b.d.material as THREE.MeshBasicMaterial).color.set(i === sel ? '#c8ffa8' : '#ffffff')))
  const select = (i: number) => { sel = i; sessionStorage.setItem('stk-sel', String(i)); highlight(); render() }
  const update = () => { build(sel); highlight(); render() }

  const pointer = (e: PointerEvent) => {
    const { camera, gl } = get()
    const r = gl.domElement.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera)
    return ray
  }
  const onDown = (e: PointerEvent) => {
    if (panel.contains(e.target as Node)) return
    const decals = built.map((b) => b?.d).filter(Boolean) as THREE.Mesh[]
    const hit = pointer(e).intersectObjects(decals, false)[0]
    if (!hit) return
    select(built.findIndex((b) => b?.d === hit.object))
    dragging = true
    e.preventDefault()
  }
  const onMove = (e: PointerEvent) => {
    if (!dragging || sel < 0) return
    const hit = pointer(e).intersectObject(mesh, false)[0]
    if (!hit) return
    // store the inverse of the front-ray placement: bbox fractions of the hit point
    list[sel].x = +((hit.point.x - c.x) / s.x).toFixed(4)
    list[sel].y = +((hit.point.y - c.y) / s.y).toFixed(4)
    update()
  }
  const onUp = () => { dragging = false }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Tab') { e.preventDefault(); select((sel + 1) % list.length); return }
    if (sel < 0) return
    const st = list[sel], step = e.shiftKey ? 0.01 : 0.002
    const k = e.key
    if (k === 'Escape') { select(-1); return }
    if (k === 'ArrowLeft') st.x -= step
    else if (k === 'ArrowRight') st.x += step
    else if (k === 'ArrowUp') st.y += step
    else if (k === 'ArrowDown') st.y -= step
    else if (k === 'q' || k === 'Q') st.rot -= e.shiftKey ? 10 : 2
    else if (k === 'e' || k === 'E') st.rot += e.shiftKey ? 10 : 2
    else if (k === '-' || k === '_') st.size = Math.max(0.005, st.size * 0.95)
    else if (k === '=' || k === '+') st.size *= 1.05
    else return
    e.preventDefault() // arrows would otherwise scroll the page
    st.x = +st.x.toFixed(4); st.y = +st.y.toFixed(4); st.size = +st.size.toFixed(4)
    update()
  }
  async function save() {
    render('Saving…')
    try {
      const res = await fetch('/__save-stickers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(list, null, 2) })
      const msg = res.ok ? 'Saved. Camera stops are rebuilding (~30 s), then reload.' : `Save failed (${res.status}) — is this the dev server?`
      sessionStorage.setItem('stk-msg', msg)
      render(msg)
    } catch {
      render('Save failed: only works with npm run dev.')
    }
  }
  window.addEventListener('pointerdown', onDown, true)
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('keydown', onKey)
  void box
  highlight()
  render(sessionStorage.getItem('stk-msg') ?? '')
  sessionStorage.removeItem('stk-msg')
  return () => {
    window.removeEventListener('pointerdown', onDown, true)
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('keydown', onKey)
    panel.remove()
    document.body.style.userSelect = ''
  }
}
