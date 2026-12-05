import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard, Line } from '@react-three/drei'
import * as THREE from 'three'

// "Spider-sense" tingle: white zigzag squiggles with a red offset shadow, in a ring around the head.
// Redrawn 12 times a second ("on twos"); the ring flares up in bursts.
const HEAD: [number, number, number] = [0, 0.27, 0.05] // glb space, same frame as the camera keys in build_me_glb.mjs
const COUNT = 7
const RADIUS = 0.3
const FPS = 12
const ZIG = Array.from({ length: 7 }, (_, i) => [(i / 6) * 0.09, i % 2 ? 0.011 : -0.011, 0] as [number, number, number])

export default function SpiderSense() {
  const group = useRef<THREE.Group>(null)
  const angles = useMemo(() => Array.from({ length: COUNT }, (_, i) => 0.1 + (i / (COUNT - 1)) * (Math.PI - 0.2)), []) // upper half only, ~6°..174°
  const last = useRef(-1)

  useFrame(({ clock }) => {
    const step = Math.floor(clock.elapsedTime * FPS)
    if (step === last.current || !group.current) return
    last.current = step
    const phase = clock.elapsedTime % 4 // ~1.4 s burst every 4 s
    group.current.visible = phase < 1.4
    group.current.children.forEach((s, i) => {
      const a = angles[i] + (Math.random() - 0.5) * 0.25
      const r = RADIUS * (0.9 + Math.random() * 0.2)
      s.position.set(Math.cos(a) * r, Math.sin(a) * r * 0.85, 0)
      s.rotation.z = a + (Math.random() - 0.5) * 0.4
      s.scale.set((i % 2 ? 0.75 : 1.5) * (0.9 + Math.random() * 0.2), 1, 1) // alternate long / short, stretched along the zigzag only
      s.visible = Math.random() > 0.15 // a few drop out each frame, so it flickers
    })
  })

  return (
    <Billboard position={HEAD}>
      <group ref={group}>
        {angles.map((_, i) => (
          <group key={i}>
            <Line points={ZIG} color="#e0203a" lineWidth={5} position={[0.004, -0.004, -0.001]} />
            <Line points={ZIG} color="#ffffff" lineWidth={4} />
          </group>
        ))}
      </group>
    </Billboard>
  )
}
