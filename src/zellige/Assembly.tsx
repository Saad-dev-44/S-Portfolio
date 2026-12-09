'use client'
/**
 * Fig. 1 — a zellige panel, built as an object.
 *
 * Every piece is real geometry: Hankin outline → grout joint → chamfered glaze
 * → body, cut to a pointed arch, bedded in lime and held by a brass frame.
 * One draw call for all tiles; the vertex shader flies each piece in from its
 * own seed and lifts the layers apart for the exploded (axonometric) view.
 */
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Canvas, useFrame, useThree, type RootState } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import { archPolygon, buildSolid, offsetConvex, type Arch, type SolidStats } from './solid'
import { TILINGS, type Palette } from './geometry'
import { num } from '../lib/format'
import { unlock } from '../lib/achievements'

const NIGHT: Palette = {
  id: 'night',
  name: 'Nuit',
  ground: '#0e0e10',
  c1: '#8f2116',
  c2: '#ddd5c4',
  c3: '#b8913f',
  strip: '#050506',
  grout: '#1d1b18',
}

const ARCH: Arch = { hw: 4.6, spring: 4.4, rise: 5.9, y0: -6.2 }
const GAP = 4.4 // layer separation in the exploded view
const FRAME_W = 0.95
const MID_Y = (ARCH.y0 + ARCH.spring + ARCH.rise) / 2

export type AssemblyMode = 'assembled' | 'exploded'

type Shared = {
  /** the boot gate has gone: the visitor can actually see the panel */
  started: boolean
  epoch: number
  intro: { value: number }
  split: { value: number }
  mode: AssemblyMode
  auto: boolean
  pointer: { x: number; y: number; inside: boolean; active: boolean }
  reduce: boolean
}

const LAYERS = [
  { id: 'L4', name: 'Frame', note: 'brass · cast, one piece' },
  { id: 'L3', name: 'Stars', note: 'khatam · oxblood & bone glaze' },
  { id: 'L2', name: 'Squares', note: 'brass glaze' },
  { id: 'L1', name: 'Ground', note: 'black glaze · kites & cut pieces' },
  { id: 'L0', name: 'Bed', note: 'lime mortar · 18 mm' },
] as const
const LAYER_Z = [4, 3, 2, 1, 0]

/* ── tiles ────────────────────────────────────────────────────────────────── */

function useTiles(S: RefObject<Shared>, onStats: (s: SolidStats) => void) {
  const solid = useMemo(() => buildSolid({ tiling: '488', palette: NIGHT, arch: ARCH }), [])
  useEffect(() => onStats(solid.stats), [solid, onStats])

  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(solid.position, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(solid.normal, 3))
    g.setAttribute('color', new THREE.BufferAttribute(solid.color, 3))
    g.setAttribute('aCenter', new THREE.BufferAttribute(solid.center, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(solid.seed, 2))
    // bounds must cover the exploded state or the panel gets culled mid-flight
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, MID_Y, 6), 40)
    return g
  }, [solid])

  const mat = useMemo(() => {
    const m = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.3,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      ior: 1.52,
      specularIntensity: 0.6,
    })
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uIntro = S.current.intro
      sh.uniforms.uSplit = S.current.split
      sh.uniforms.uGap = { value: GAP }
      sh.vertexShader = sh.vertexShader
        .replace(
          '#include <common>',
          /* glsl */ `#include <common>
          attribute vec3 aCenter;
          attribute vec2 aSeed;
          uniform float uIntro;
          uniform float uSplit;
          uniform float uGap;
          mat3 rotAxis(vec3 a, float t) {
            float s = sin(t), c = cos(t), o = 1.0 - c;
            return mat3(
              o*a.x*a.x + c,     o*a.x*a.y + a.z*s, o*a.z*a.x - a.y*s,
              o*a.x*a.y - a.z*s, o*a.y*a.y + c,     o*a.y*a.z + a.x*s,
              o*a.z*a.x + a.y*s, o*a.y*a.z - a.x*s, o*a.z*a.z + c);
          }`,
        )
        .replace(
          '#include <beginnormal_vertex>',
          /* glsl */ `
          float tl = clamp(uIntro * 1.7 - aSeed.y * 0.7, 0.0, 1.0);
          float settle = 1.0 - pow(1.0 - tl, 4.0);
          float e = 1.0 - settle;
          vec3 axis = normalize(vec3(sin(aSeed.x * 71.0), cos(aSeed.x * 37.0), 0.5 * sin(aSeed.x * 13.0) + 0.001));
          mat3 R = rotAxis(axis, e * (2.5 + aSeed.x * 4.0));
          vec3 objectNormal = R * vec3(normal);`,
        )
        .replace(
          '#include <begin_vertex>',
          /* glsl */ `
          vec3 c0 = vec3(aCenter.xy, 0.0);
          vec3 transformed = R * (position - c0) + c0;
          vec2 away = aCenter.xy - vec2(0.0, ${MID_Y.toFixed(3)});
          transformed.xy += away * e * (0.35 + aSeed.x * 0.5);
          transformed.z += e * (7.0 + aSeed.x * 11.0);
          transformed.z += uSplit * aCenter.z * uGap;`,
        )
    }
    return m
  }, [S])

  useEffect(
    () => () => {
      geo.dispose()
      mat.dispose()
    },
    [geo, mat],
  )
  return { geo, mat, solid }
}

/* ── frame + bed ──────────────────────────────────────────────────────────── */

function shapeOf(pts: [number, number][]) {
  const s = new THREE.Shape()
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
  s.closePath()
  return s
}

function useFrameGeo() {
  return useMemo(() => {
    const outline = archPolygon(ARCH, 40)
    const outer = shapeOf(offsetConvex(outline, FRAME_W))
    outer.holes.push(new THREE.Path(offsetConvex(outline, -0.1).map(([x, y]) => new THREE.Vector2(x, y))))
    const frame = new THREE.ExtrudeGeometry(outer, {
      depth: 0.5,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.09,
      bevelSegments: 3,
    })
    const bed = new THREE.ExtrudeGeometry(shapeOf(offsetConvex(outline, FRAME_W * 0.7)), {
      depth: 0.45,
      bevelEnabled: false,
    })
    bed.translate(0, 0, -0.45)
    const loop = new THREE.BufferGeometry().setFromPoints(
      offsetConvex(outline, 0.02).map(([x, y]) => new THREE.Vector3(x, y, 0.02)),
    )
    const draftMat = new THREE.LineBasicMaterial({ color: '#f0452e', transparent: true, opacity: 0, depthWrite: false })
    return { frame, bed, loop, draftMat }
  }, [])
}

/* ── scene ────────────────────────────────────────────────────────────────── */

const ease = (x: number) => x * x * (3 - 2 * x)

type Refs = {
  shared: Shared
  tmp: { v: THREE.Vector3; lp: THREE.Vector3; t0: number; epoch: number; tagW: number[] }
  rig: THREE.Group | null
  frame: THREE.Mesh | null
  drafts: THREE.Group | null
  lamp: THREE.PointLight | null
  bulb: THREE.Mesh | null
  labels: HTMLDivElement | null
}

function fitCamera(cam: THREE.PerspectiveCamera, aspect: number) {
  const needH = ARCH.spring + ARCH.rise - ARCH.y0 + FRAME_W * 2 + 1.4
  const needW = (ARCH.hw + FRAME_W) * 2 + 1.4
  const t = Math.tan(((cam.fov / 2) * Math.PI) / 180)
  const d = Math.max(needH / (2 * t), needW / (2 * t * aspect))
  cam.position.set(0, 0, d)
  cam.near = d * 0.05
  cam.far = d * 4
  cam.updateProjectionMatrix()
}

/** One frame of the panel. Lives outside React: it only touches three.js objects and two DOM nodes. */
function step(state: RootState, dt: number, r: Refs) {
  const { shared, tmp, rig: g, frame, drafts, lamp, bulb, labels: el } = r
  if (!g) return
  const k = Math.min(dt, 0.1)
  const now = state.clock.elapsedTime

  // intro: pieces fly in and seat themselves (again, on every re-lay)
  if (tmp.epoch !== shared.epoch || !shared.started) {
    tmp.epoch = shared.epoch
    tmp.t0 = now
  }
  shared.intro.value = shared.reduce ? 1 : Math.min(1, (now - tmp.t0) / 3.2)

  // exploded view, damped
  const target = shared.mode === 'exploded' ? 1 : 0
  const sv = shared.split.value
  shared.split.value = shared.reduce ? target : sv + (target - sv) * (1 - Math.exp(-k * 3.2))
  const s = ease(shared.split.value)

  // axonometric tilt + the visitor's parallax
  const p = shared.pointer
  const px = p.active ? p.x : Math.sin(now * 0.23) * 0.35
  const py = p.active ? p.y : Math.cos(now * 0.19) * 0.25
  const rx = -1.16 * s - py * 0.07 * (1 - s * 0.5)
  const ry = 0.26 * s + px * 0.11
  const rz = 0.16 * s
  const kr = shared.reduce ? 1 : 1 - Math.exp(-k * 4)
  g.rotation.x += (rx - g.rotation.x) * kr
  g.rotation.y += (ry - g.rotation.y) * kr
  g.rotation.z += (rz - g.rotation.z) * kr
  g.position.y = -MID_Y * (1 - s) - s * 5.0
  g.position.x = -s * 0.9
  g.scale.setScalar(1 - s * 0.42)
  if (frame) frame.position.z = shared.split.value * 4 * GAP
  if (drafts) {
    const kids = drafts.children
    for (let i = 0; i < kids.length; i++) kids[i].position.z = shared.split.value * i * GAP
    const m = (kids[0] as THREE.LineLoop | undefined)?.material as THREE.LineBasicMaterial | undefined
    if (m) m.opacity = s * 0.55
    drafts.visible = s > 0.01
  }

  // the lantern: carried by the pointer, drifting when idle
  if (lamp && bulb) {
    const lx = p.active ? p.x * (ARCH.hw + 1) : Math.sin(now * 0.31) * ARCH.hw * 0.6
    const ly = p.active ? MID_Y + p.y * (ARCH.rise + 3) : MID_Y + 1.5 + Math.sin(now * 0.47 + 1) * 3.2
    tmp.lp.x += (lx - tmp.lp.x) * (1 - Math.exp(-k * 5))
    tmp.lp.y += (ly - tmp.lp.y) * (1 - Math.exp(-k * 5))
    tmp.lp.z = 2.1 + s * 4 * GAP + Math.sin(now * 1.7) * 0.08
    lamp.position.copy(tmp.lp)
    bulb.position.copy(tmp.lp)
    lamp.intensity = 26 * (0.94 + Math.sin(now * 9.1) * 0.03 + Math.sin(now * 13.7) * 0.03)
  }

  // callouts: project each layer's anchor, then draw a leader to a fixed left column
  if (el) {
    el.style.opacity = String(Math.max(0, (shared.split.value - 0.5) / 0.4))
    el.style.visibility = shared.split.value > 0.05 ? 'visible' : 'hidden'
    if (shared.split.value > 0.05) {
      const kids = el.children
      g.updateMatrixWorld()
      for (let i = 0; i < LAYERS.length; i++) {
        const li = LAYER_Z[i]
        const node = kids[i] as HTMLElement | undefined
        if (!node) continue
        const xEdge = -ARCH.hw - (li === 4 ? FRAME_W * 0.6 : li === 0 ? FRAME_W * 0.4 : -0.3)
        tmp.v.set(xEdge, ARCH.y0 + 2.4, shared.split.value * li * GAP + 0.3)
        tmp.v.applyMatrix4(g.matrixWorld).project(state.camera)
        const x = (tmp.v.x * 0.5 + 0.5) * state.size.width
        const y = (-tmp.v.y * 0.5 + 0.5) * state.size.height
        const tag = node.firstElementChild as HTMLElement
        if (!tmp.tagW[i]) tmp.tagW[i] = tag.offsetWidth
        const col = 18
        node.style.transform = `translate3d(${col}px, ${y.toFixed(1)}px, 0)`
        const lead = tag.nextElementSibling as HTMLElement
        lead.style.width = `${Math.max(10, x - col - tmp.tagW[i]).toFixed(1)}px`
      }
    }
  }
}

function Panel({
  S,
  onStats,
  labels,
}: {
  S: RefObject<Shared>
  onStats: (s: SolidStats) => void
  labels: RefObject<HTMLDivElement | null>
}) {
  const { geo, mat } = useTiles(S, onStats)
  const { frame, bed, loop, draftMat } = useFrameGeo()
  const rig = useRef<THREE.Group>(null)
  const frameMesh = useRef<THREE.Mesh>(null)
  const lamp = useRef<THREE.PointLight>(null)
  const bulb = useRef<THREE.Mesh>(null)
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const drafts = useRef<THREE.Group>(null)
  const scratch = useRef({
    tagW: [] as number[],
    v: new THREE.Vector3(),
    lp: new THREE.Vector3(-1.5, 1, 2.2),
    t0: -1,
    epoch: -1,
  })

  // fit the panel to the canvas, whatever its aspect
  useEffect(() => fitCamera(camera as THREE.PerspectiveCamera, size.width / size.height), [camera, size])

  useFrame((state, dt) =>
    step(state, dt, {
      shared: S.current,
      tmp: scratch.current,
      rig: rig.current,
      frame: frameMesh.current,
      drafts: drafts.current,
      lamp: lamp.current,
      bulb: bulb.current,
      labels: labels.current,
    }),
  )

  return (
    <>
      <group ref={rig}>
        <mesh geometry={bed}>
          <meshStandardMaterial color="#1a1815" roughness={0.96} />
        </mesh>
        <mesh geometry={geo} material={mat} />
        <mesh geometry={frame} ref={frameMesh}>
          <meshPhysicalMaterial
            color="#d4a653"
            metalness={1}
            roughness={0.26}
            clearcoat={0.5}
            clearcoatRoughness={0.2}
            envMapIntensity={1.8}
          />
        </mesh>
        <group ref={drafts} visible={false}>
          {[0, 1, 2, 3, 4].map((i) => (
            <lineLoop key={i} geometry={loop} material={draftMat} />
          ))}
        </group>
      </group>
      <pointLight ref={lamp} color="#ffb067" intensity={26} distance={16} decay={2} />
      <mesh ref={bulb}>
        <sphereGeometry args={[0.12, 16, 12]} />
        <meshBasicMaterial color="#ffd7a3" toneMapped={false} />
      </mesh>
    </>
  )
}

function Lights() {
  return (
    <>
      <ambientLight intensity={0.12} />
      <directionalLight position={[-8, 12, 14]} intensity={1.15} color="#f3eadb" />
      <directionalLight position={[10, -4, 6]} intensity={0.25} color="#ff5a3c" />
      <Environment resolution={128} frames={1}>
        <color attach="background" args={['#050506']} />
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#fff4e4"
          position={[-4, 6, 8]}
          scale={[10, 1.2, 1]}
          rotation-x={Math.PI / 3}
        />
        <Lightformer
          form="rect"
          intensity={1}
          color="#ffffff"
          position={[6, 0, 6]}
          scale={[1.2, 10, 1]}
          rotation-y={-Math.PI / 3}
        />
        <Lightformer
          form="rect"
          intensity={1.6}
          color="#ffe2b0"
          position={[0, 12, 0]}
          scale={[16, 4, 1]}
          rotation-x={Math.PI / 2}
        />
        <Lightformer
          form="rect"
          intensity={0.8}
          color="#ffd9a0"
          position={[-10, 0, 0]}
          scale={[4, 16, 1]}
          rotation-y={Math.PI / 2}
        />
        <Lightformer form="ring" intensity={1.4} color="#ff6a50" position={[0, -6, 4]} scale={3} />
      </Environment>
    </>
  )
}

/* ── public component ─────────────────────────────────────────────────────── */

export type AssemblyInfo = SolidStats

export default function ZelligeAssembly({ onInfo }: { onInfo?: (s: SolidStats) => void }) {
  const wrap = useRef<HTMLDivElement>(null)
  const labels = useRef<HTMLDivElement>(null)
  const fpsEl = useRef<HTMLSpanElement>(null)
  const [mode, setMode] = useState<AssemblyMode>('assembled')
  const [stats, setStats] = useState<SolidStats | null>(null)
  const [visible, setVisible] = useState(true)
  const [initial] = useState<Shared>(() => ({
    started: false,
    epoch: 0,
    intro: { value: 0 },
    split: { value: 0 },
    mode: 'assembled',
    auto: true,
    pointer: { x: 0, y: 0, inside: false, active: false },
    reduce: matchMedia('(prefers-reduced-motion: reduce)').matches,
  }))
  const S = useRef(initial)
  const [dpr] = useState<[number, number]>(() => (matchMedia('(pointer: coarse)').matches ? [1, 1.5] : [1, 2]))

  const onStats = useMemo(
    () => (s: SolidStats) => {
      setStats(s)
      onInfo?.(s)
    },
    [onInfo],
  )

  const choose = (m: AssemblyMode, byUser = true) => {
    if (byUser) S.current.auto = false
    S.current.mode = m
    setMode(m)
  }

  // render only while on screen
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), {
      rootMargin: '120px',
    })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // the pointer carries the lantern anywhere on the page, clamped to the panel
  useEffect(() => {
    const el = wrap.current
    if (!el || matchMedia('(pointer: coarse)').matches) return
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const x = ((e.clientX - r.left) / r.width) * 2 - 1
      const y = -(((e.clientY - r.top) / r.height) * 2 - 1)
      const p = S.current.pointer
      p.x = Math.max(-1.2, Math.min(1.2, x))
      p.y = Math.max(-1.2, Math.min(1.2, y))
      p.active = true
      // over the panel itself → the visitor is carrying the lantern
      if (Math.abs(x) < 1 && Math.abs(y) < 1) unlock('lantern')
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  // wait for the boot gate to lift, then seat the pieces, pull them apart once, put them back
  useEffect(() => {
    const sh = S.current
    const timers: number[] = []
    const go = (m: AssemblyMode) => {
      if (!sh.auto) return
      sh.mode = m
      setMode(m)
    }
    const start = () => {
      if (sh.started || document.documentElement.classList.contains('is-booting')) return
      sh.started = true
      if (sh.reduce) return
      timers.push(window.setTimeout(() => go('exploded'), 4300))
      timers.push(window.setTimeout(() => go('assembled'), 10500))
    }
    const mo = new MutationObserver(start)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    timers.push(window.setTimeout(start, 250))
    return () => {
      mo.disconnect()
      timers.forEach((t) => window.clearTimeout(t))
    }
  }, [])

  // keyboard: E toggles the exploded view while the panel is on screen
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (!visible || e.metaKey || e.ctrlKey || e.altKey) return
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (e.key === 'e' || e.key === 'E') {
        S.current.auto = false
        const m = S.current.mode === 'exploded' ? 'assembled' : 'exploded'
        S.current.mode = m
        setMode(m)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [visible])

  // frame-rate readout, written straight to the DOM (no re-render per frame)
  useEffect(() => {
    if (!visible) return
    let raf = 0
    let n = 0
    let t0 = performance.now()
    const tick = (t: number) => {
      n++
      if (t - t0 > 600) {
        if (fpsEl.current) fpsEl.current.textContent = String(Math.round((n * 1000) / (t - t0)))
        n = 0
        t0 = t
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [visible])

  const T = TILINGS['488']
  const counts = stats ? [1, stats.byLayer[3], stats.byLayer[2], stats.byLayer[1], 1] : [1, 0, 0, 0, 1]

  return (
    <div className={`asm ${mode === 'exploded' ? 'is-exploded' : ''}`} ref={wrap}>
      <div className="asm__stage">
        <Canvas
          dpr={dpr}
          frameloop={visible ? 'always' : 'never'}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
          }}
          camera={{ fov: 24, position: [0, 0, 60] }}
          aria-hidden="true"
        >
          <Lights />
          <Panel S={S} onStats={onStats} labels={labels} />
        </Canvas>

        <div className="asm__labels" ref={labels} aria-hidden="true">
          {LAYERS.map((l, i) => (
            <div className="asm__label" key={l.id}>
              <span className="asm__tag">
                <b>{l.id}</b> {l.name} <em>×{counts[i]}</em>
                <small>{l.note}</small>
              </span>
              <span className="asm__lead" />
              <span className="asm__dot" />
            </div>
          ))}
        </div>

        <span className="asm__corner asm__corner--tl" aria-hidden="true" />
        <span className="asm__corner asm__corner--tr" aria-hidden="true" />
        <span className="asm__corner asm__corner--bl" aria-hidden="true" />
        <span className="asm__corner asm__corner--br" aria-hidden="true" />
        <div className="asm__readout" aria-hidden="true">
          <span>
            {T.name} · {T.fold} · θ {T.theta}°
          </span>
          <span>
            <span ref={fpsEl}>—</span> fps
          </span>
        </div>
      </div>

      <div className="asm__bar">
        <div className="asm__seg" role="group" aria-label="View">
          <button
            className={mode === 'assembled' ? 'is-on' : ''}
            aria-pressed={mode === 'assembled'}
            onClick={() => choose('assembled')}
            data-cursor="assemble"
          >
            Assembled
          </button>
          <button
            className={mode === 'exploded' ? 'is-on' : ''}
            aria-pressed={mode === 'exploded'}
            onClick={() => choose('exploded')}
            data-cursor="explode"
          >
            Exploded <kbd>E</kbd>
          </button>
        </div>
        <button
          className="asm__relay"
          onClick={() => {
            const sh = S.current
            sh.epoch++
            sh.intro.value = 0
            sh.split.value = 0
            sh.mode = 'assembled'
            sh.auto = false
            setMode('assembled')
          }}
          data-cursor="re-lay"
        >
          ↻ Re-lay
        </button>
        <span className="asm__count">
          {stats ? (
            <>
              <b>{num(stats.pieces)}</b> pieces · {num(stats.cut)} cut to the arch · {num(stats.triangles)} facets
            </>
          ) : (
            'computing pieces…'
          )}
        </span>
      </div>
    </div>
  )
}
