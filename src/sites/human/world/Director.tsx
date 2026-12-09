'use client'
/**
 * The director: one camera, one shot per scene, cut on the scene change.
 * Each shot is a function of the scene's progress, so scrolling is scrubbing
 * the take. Inside a scene the camera glides; across scenes it cuts, hard,
 * the way an episode does.
 */
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { ease, film, SCENES, span, type SceneId } from '../film'
import { world } from './look'
import { P } from './Landmarks'

type Shot = (u: number, t: number, out: { pos: THREE.Vector3; look: THREE.Vector3 }) => number
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const lerpV = (o: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, t: number) => o.lerpVectors(a, b, t)

/** each shot writes pos and look, and returns the lens (vertical fov) */
/** where the overlay panels sit, so the subject is framed on the other side: + pushes it left */
const SIDE: Partial<Record<SceneId, number>> = { tower: 0.13, observatory: -0.13, exchange: 0.1, bridge: -0.1 }

const SHOTS: Record<SceneId, Shot> = {
  // inside the cloud bank, drifting toward the sun
  cold: (u, t, o) => {
    const e = ease.inOut(u)
    lerpV(o.pos, V(10, 9, 320), V(0, 14, 168), e)
    o.pos.y += Math.sin(t * 0.5) * 0.4
    o.look.copy(o.pos).add(V(-22, 8 + e * 2, -100))
    return 52
  },
  // out of the bank: the world revealed, then the camera rises over it
  op: (u, _t, o) => {
    const e = ease.inOut(u)
    lerpV(o.pos, V(0, 15, 168), V(26, 56, 186), e)
    lerpV(o.look, V(-6, 20, 0), V(-4, 6, -50), e)
    return 46 - e * 6
  },
  // an orbit around the tower while it assembles, rising with it
  tower: (u, _t, o) => {
    const e = ease.inOut(u)
    const a = 0.95 - e * 1.25
    const R = 86 - e * 26
    const c = P.tower
    o.pos.set(c.x + Math.cos(a) * R, c.y + 6 + e * 34, c.z + Math.sin(a) * R)
    o.look.set(c.x, c.y + 18 + e * 30, c.z)
    return 42
  },
  // straight through the ring, then up to the sun
  observatory: (u, _t, o) => {
    const e = ease.inOut(u)
    const r = P.ring
    // the path threads the ring between its rim and the lens
    const gate = V(r.x - 12, r.y - 6, r.z + 12)
    if (e < 0.55) {
      const k = e / 0.55
      lerpV(o.pos, V(r.x - 34, r.y - 8, r.z + 110), gate, ease.inOut(k))
      lerpV(o.look, r, V(r.x - 10, r.y - 3, r.z), ease.inOut(k))
    } else {
      const k = (e - 0.55) / 0.45
      lerpV(o.pos, gate, V(r.x - 14, r.y - 1, r.z - 46), ease.out(k))
      lerpV(o.look, V(r.x - 10, r.y - 3, r.z), V(r.x - 70, r.y + 16, r.z - 230), ease.inOut(k))
    }
    return 50
  },
  eyecatch: (u, _t, o) => {
    o.pos.set(-30 + u * 10, 70, 190)
    o.look.set(0, 0, -50)
    return 44
  },
  // a flight down the canyon of the order book, under the price
  exchange: (u, t, o) => {
    const e = ease.inOut(u)
    const x = P.exch.x - 72 + e * 92
    o.pos.set(x, 7 + Math.sin(t * 0.6) * 0.5, P.exch.z - 3 + Math.sin(e * 3) * 1.5)
    o.look.set(x + 40, 15, P.exch.z + 2)
    return 54
  },
  // walking the bridge as it is built ahead of you, into the low sun
  bridge: (u, _t, o) => {
    const e = ease.inOut(u)
    const z = THREE.MathUtils.lerp(P.home.z + 26, P.hub.z + 52, e)
    const f = span(z, P.home.z - 14, P.hub.z + 14)
    o.pos.set(-3 + Math.sin(e * 2) * 2, 12 + Math.sin((1 - f) * Math.PI) * 6, z)
    o.look.set(-6, 16, P.hub.z - 60)
    return 48
  },
  // the crane shot: up and back until the four become one, and night falls
  finale: (u, _t, o) => {
    const e = ease.inOut(u)
    lerpV(o.pos, V(6, 20, 50), V(10, 190, 240), e)
    lerpV(o.look, V(-4, 16, -40), V(-6, 0, -70), e)
    return 48
  },
  ed: (_u, t, o) => {
    const a = t * 0.02
    o.pos.set(Math.sin(a) * 40 + 10, 190, 240 + Math.cos(a) * 10)
    o.look.set(-6, 0, -70)
    return 48
  },
}

export default function Director() {
  const target = useRef({ pos: new THREE.Vector3(), look: new THREE.Vector3() })
  const look = useRef(new THREE.Vector3())
  const last = useRef(-1)
  const cut = useRef(-1)
  const shift = useRef({ x: 0, y: 0 })

  useFrame((state, dt) => {
    const cam = state.camera as THREE.PerspectiveCamera
    const t = (world.uTime.value += Math.min(dt, 0.05))
    const id = SCENES[film.scene].id
    const fov = SHOTS[id](film.u, t, target.current)
    // night falls in the finale and stays
    world.uNight.value = id === 'ed' ? 1 : span(film.at.finale, 0.15, 0.7)
    const snap = film.scene !== last.current || film.cut !== cut.current
    last.current = film.scene
    cut.current = film.cut
    const k = snap ? 1 : 1 - Math.pow(0.0008, Math.min(dt, 0.05))
    cam.position.lerp(target.current.pos, k)
    look.current.lerp(target.current.look, k)
    cam.lookAt(look.current)
    // reframe once the panels come in; never on narrow screens, where the panels sit below
    const { width: w, height: h } = state.size
    const panels = id in SIDE ? Math.min(1, Math.max(0, (film.u - 0.36) / 0.12)) : 0
    const wide = w / h > 1.2
    // wide: the subject moves aside; narrow: it moves up, above the panels
    const wantX = wide ? (SIDE[id] ?? 0) * panels : 0
    const wantY = wide ? 0 : 0.3 * panels
    const s = shift.current
    s.x += (wantX - s.x) * (snap ? 1 : 0.08)
    s.y += (wantY - s.y) * (snap ? 1 : 0.08)
    if (Math.abs(s.x) > 0.001 || Math.abs(s.y) > 0.001) cam.setViewOffset(w, h, s.x * w, s.y * h, w, h)
    else if (cam.view?.enabled) cam.clearViewOffset()
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov += (fov - cam.fov) * (snap ? 1 : k)
      cam.updateProjectionMatrix()
    }
  })
  return null
}
