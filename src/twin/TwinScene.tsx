'use client'
/**
 * THE TWIN — a live 3D model of a system's architecture. Layers stacked top to
 * bottom, one module per service, and packets that move at the rate the engine
 * behind it is actually running. Hover any module for what it does and what it
 * is built with. One scene, three skins: steel (the human), blood (the
 * psychopath), holo (the alien).
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, useState, type RefObject } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GRAPHS, edgeKey, type Graph, type GraphId, type NodeKind, type TNode } from './graphs'
import type { PulseTone, TwinState } from './state'
import { GLBoundary, hasWebGL } from '@/shell/GLGuard'
import { TwinFlat } from './TwinFlat'
import './twin.css'

export type Skin = 'steel' | 'blood' | 'holo'

interface SkinDef {
  bg: string
  fog: [number, number]
  body: string
  rough: number
  metal: number
  env: number
  ink: string
  dim: string
  accent: string
  good: string
  bad: string
  warn: string
  edge: string
  edgeOp: number
  plate: string
  plateOp: number
  plateLine: string
  plateLineOp: number
  outline: string | null
  outlineOp: number
  wire: boolean
  additive: boolean
  kinds: Record<NodeKind, string>
  font: string
}

const SANS = `'Geist Variable', system-ui, sans-serif`
const MONO = `'Geist Mono Variable', ui-monospace, monospace`
const WIDE = `'Unbounded Variable', 'Geist Variable', sans-serif`

export const SKINS: Record<Skin, SkinDef> = {
  steel: {
    bg: '#eef0f3',
    fog: [20, 40],
    body: '#ffffff',
    rough: 0.32,
    metal: 0.05,
    env: 0.9,
    ink: '#0f1218',
    dim: '#7d8494',
    accent: '#2a55ff',
    good: '#10a36a',
    bad: '#e5484d',
    warn: '#e39a0b',
    edge: '#3a4150',
    edgeOp: 0.28,
    plate: '#ffffff',
    plateOp: 0.42,
    plateLine: '#9aa2b4',
    plateLineOp: 0.55,
    outline: null,
    outlineOp: 0,
    wire: false,
    additive: false,
    kinds: {
      client: '#2a55ff',
      edge: '#6b46ff',
      service: '#0f1218',
      data: '#10a36a',
      chain: '#e39a0b',
      money: '#e5484d',
      external: '#9aa2b4',
    },
    font: SANS,
  },
  blood: {
    bg: '#030202',
    fog: [11, 26],
    body: '#0c0909',
    rough: 0.28,
    metal: 0.6,
    env: 0.35,
    ink: '#f3eded',
    dim: '#7a6666',
    accent: '#ff1f1f',
    good: '#f3eded',
    bad: '#ff1f1f',
    warn: '#ff7a1a',
    edge: '#ff1f1f',
    edgeOp: 0.22,
    plate: '#140808',
    plateOp: 0.55,
    plateLine: '#ff1f1f',
    plateLineOp: 0.16,
    outline: '#ff2b2b',
    outlineOp: 0.35,
    wire: false,
    additive: true,
    kinds: {
      client: '#ff1f1f',
      edge: '#ff1f1f',
      service: '#f3eded',
      data: '#ff1f1f',
      chain: '#ff7a1a',
      money: '#ff1f1f',
      external: '#7a6666',
    },
    font: WIDE,
  },
  holo: {
    bg: '#03040b',
    fog: [14, 34],
    body: '#0a1030',
    rough: 0.2,
    metal: 0.2,
    env: 0,
    ink: '#e6ecff',
    dim: '#7680b0',
    accent: '#7fe7ff',
    good: '#9ff5d8',
    bad: '#ff5c8a',
    warn: '#ffd48a',
    edge: '#9c8cff',
    edgeOp: 0.3,
    plate: '#0b1238',
    plateOp: 0.18,
    plateLine: '#7fe7ff',
    plateLineOp: 0.22,
    outline: '#7fe7ff',
    outlineOp: 0.85,
    wire: true,
    additive: true,
    kinds: {
      client: '#7fe7ff',
      edge: '#c49bff',
      service: '#e6ecff',
      data: '#9ff5d8',
      chain: '#ffd48a',
      money: '#ff9ccf',
      external: '#7680b0',
    },
    font: MONO,
  },
}

const GAP = 1.3
const BW = 1.18
const BH = 0.3
const BD = 0.62
const POOL = 700

const layerY = (g: Graph, i: number) => ((g.layers.length - 1) / 2) * GAP - i * GAP

/* ── labels ───────────────────────────────────────────────────────────────── */

function labelCanvas(sk: SkinDef, title: string, sub: string, big = false) {
  const cv = document.createElement('canvas')
  cv.width = 640
  cv.height = 150
  drawLabel(cv, sk, title, sub, big)
  return cv
}

function drawLabel(cv: HTMLCanvasElement, sk: SkinDef, title: string, sub: string, big: boolean) {
  const g = cv.getContext('2d')!
  g.clearRect(0, 0, cv.width, cv.height)
  g.textAlign = 'center'
  const cx = cv.width / 2
  if (sk === SKINS.holo) {
    g.shadowColor = sk.accent
    g.shadowBlur = 14
  }
  g.fillStyle = big ? sk.dim : sk.ink
  const upper = sk === SKINS.blood
  g.font = big ? `500 34px ${MONO}` : `${sk === SKINS.blood ? 700 : 600} ${sk === SKINS.blood ? 40 : 48}px ${sk.font}`
  const t = big || upper ? title.toUpperCase() : title
  g.fillText(t, cx, big ? 90 : 70)
  if (sub) {
    g.shadowBlur = 0
    g.font = `400 28px ${MONO}`
    g.fillStyle = sk.dim
    g.fillText(sub, cx, 118)
  }
  if (sk === SKINS.blood && !big) {
    const w = Math.min(cv.width - 40, g.measureText(t).width + 40)
    g.fillStyle = sk.accent
    g.fillRect(cx - w / 2, 136, 26, 6)
  }
}

/* ── one graph, built ─────────────────────────────────────────────────────── */

interface NodeObj {
  n: TNode
  group: THREE.Group
  body: THREE.Mesh
  mat: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial
  line: THREE.LineSegments | null
  ring: THREE.Mesh
  label: THREE.Sprite
  labelCv: HTMLCanvasElement
  labelTex: THREE.CanvasTexture
  base: THREE.Vector3
  bump: number
  glow: number
}

interface EdgeObj {
  key: string
  a: string
  b: string
  curve: THREE.CubicBezierCurve3
  mesh: THREE.Mesh
  acc: number
}

class Built {
  root = new THREE.Group()
  nodes = new Map<string, NodeObj>()
  list: NodeObj[] = []
  edges: EdgeObj[] = []
  edgeIndex = new Map<string, number>()
  plates: THREE.Object3D[] = []
  disposables: { dispose: () => void }[] = []
  appear = 0
  target = 0

  constructor(
    public g: Graph,
    public sk: SkinDef,
  ) {
    const geo = new RoundedBoxGeometry(BW, BH, BD, 3, 0.07)
    const edgesGeo = new THREE.EdgesGeometry(geo, 35)
    const ringGeo = new THREE.TorusGeometry(0.78, 0.012, 6, 64)
    const stripeGeo = new THREE.BoxGeometry(BW * 0.82, 0.016, 0.05)
    this.disposables.push(geo, edgesGeo, ringGeo, stripeGeo)

    // layer plates
    g.layers.forEach((name, i) => {
      const ns = g.nodes.filter((n) => n.layer === i)
      const xs = ns.map((n) => n.x)
      const minX = Math.min(...xs) - 1.15
      const maxX = Math.max(...xs) + 1.15
      const w = maxX - minX
      const cx = (minX + maxX) / 2
      const plateGeo = new THREE.BoxGeometry(w, 0.02, 1.9)
      const pm = new THREE.MeshBasicMaterial({
        color: sk.plate,
        transparent: true,
        opacity: sk.plateOp,
        depthWrite: false,
      })
      const plate = new THREE.Mesh(plateGeo, pm)
      plate.position.set(cx, layerY(g, i) - BH / 2 - 0.03, 0)
      plate.renderOrder = -1
      const lg = new THREE.EdgesGeometry(plateGeo)
      const lm = new THREE.LineBasicMaterial({
        color: sk.plateLine,
        transparent: true,
        opacity: sk.plateLineOp,
        depthWrite: false,
      })
      const outline = new THREE.LineSegments(lg, lm)
      outline.position.copy(plate.position)
      const cv = labelCanvas(sk, name, '', true)
      const tex = new THREE.CanvasTexture(cv)
      tex.colorSpace = THREE.SRGBColorSpace
      const sm = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })
      const sp = new THREE.Sprite(sm)
      sp.scale.set(1.5, 0.35, 1)
      sp.position.set(minX - 0.15, plate.position.y + 0.05, 0.95)
      sp.center.set(0, 0.5)
      sp.userData.cv = cv
      sp.userData.text = name
      this.root.add(plate, outline, sp)
      this.plates.push(plate, outline, sp)
      this.disposables.push(plateGeo, pm, lg, lm, tex, sm)
    })

    // modules
    g.nodes.forEach((n) => {
      const group = new THREE.Group()
      const base = new THREE.Vector3(n.x, layerY(g, n.layer), n.z)
      group.position.copy(base)
      let mat: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial
      if (sk.wire) {
        mat = new THREE.MeshBasicMaterial({
          color: sk.body,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        })
      } else {
        mat = new THREE.MeshPhysicalMaterial({
          color: sk.body,
          roughness: sk.rough,
          metalness: sk.metal,
          clearcoat: 0.6,
          clearcoatRoughness: 0.25,
          envMapIntensity: sk.env,
          emissive: new THREE.Color(sk.accent),
          emissiveIntensity: 0,
        })
      }
      const body = new THREE.Mesh(geo, mat)
      body.userData.id = n.id
      group.add(body)
      let line: THREE.LineSegments | null = null
      if (sk.outline) {
        const lm = new THREE.LineBasicMaterial({
          color: sk.outline,
          transparent: true,
          opacity: sk.outlineOp,
          blending: sk.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
          depthWrite: false,
        })
        line = new THREE.LineSegments(edgesGeo, lm)
        group.add(line)
        this.disposables.push(lm)
      }
      // a stripe in the colour of what kind of thing it is
      const stm = new THREE.MeshBasicMaterial({ color: sk.kinds[n.kind], toneMapped: false })
      const stripe = new THREE.Mesh(stripeGeo, stm)
      stripe.position.set(0, BH / 2 + 0.004, BD / 2 - 0.06)
      group.add(stripe)
      const rm = new THREE.MeshBasicMaterial({ color: sk.good, transparent: true, opacity: 0, toneMapped: false })
      const ring = new THREE.Mesh(ringGeo, rm)
      ring.rotation.x = Math.PI / 2
      ring.scale.set(1, 0.62, 1)
      group.add(ring)
      const cv = labelCanvas(sk, n.label, n.tech)
      const tex = new THREE.CanvasTexture(cv)
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = 4
      const sm = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })
      const label = new THREE.Sprite(sm)
      label.scale.set(1.55, 0.36, 1)
      label.position.set(0, BH / 2 + 0.3, 0)
      group.add(label)
      this.disposables.push(mat, stm, rm, tex, sm)
      const o: NodeObj = { n, group, body, mat, line, ring, label, labelCv: cv, labelTex: tex, base, bump: 0, glow: 0 }
      this.nodes.set(n.id, o)
      this.list.push(o)
      this.root.add(group)
    })

    // flows
    g.edges.forEach((ed) => {
      const A = this.nodes.get(ed.a)
      const B = this.nodes.get(ed.b)
      if (!A || !B) return
      const pa = A.base.clone()
      const pb = B.base.clone()
      let curve: THREE.CubicBezierCurve3
      if (B.n.layer > A.n.layer) {
        pa.y -= BH / 2
        pb.y += BH / 2
        const dy = pa.y - pb.y
        curve = new THREE.CubicBezierCurve3(
          pa,
          pa.clone().add(new THREE.Vector3(0, -dy * 0.5, 0.05)),
          pb.clone().add(new THREE.Vector3(0, dy * 0.5, 0.05)),
          pb,
        )
      } else {
        // sideways or upwards: loop out in front
        pa.z += BD / 2
        pb.z += BD / 2
        const lift = B.n.layer === A.n.layer ? 0.5 : 0
        curve = new THREE.CubicBezierCurve3(
          pa,
          pa.clone().add(new THREE.Vector3(0, lift, 1.1)),
          pb.clone().add(new THREE.Vector3(0, lift, 1.1)),
          pb,
        )
      }
      const tg = new THREE.TubeGeometry(curve, 40, sk.wire ? 0.006 : 0.008, 5, false)
      const tm = new THREE.MeshBasicMaterial({
        color: sk.edge,
        transparent: true,
        opacity: sk.edgeOp,
        depthWrite: false,
        blending: sk.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        toneMapped: false,
      })
      const mesh = new THREE.Mesh(tg, tm)
      this.root.add(mesh)
      this.disposables.push(tg, tm)
      const key = edgeKey(ed.a, ed.b)
      this.edgeIndex.set(key, this.edges.length)
      this.edges.push({ key, a: ed.a, b: ed.b, curve, mesh, acc: Math.random() })
    })
    this.root.visible = false
  }

  redrawLabels() {
    for (const o of this.list) {
      drawLabel(o.labelCv, this.sk, o.n.label, o.n.tech, false)
      o.labelTex.needsUpdate = true
    }
    for (const p of this.plates) {
      if (p instanceof THREE.Sprite) {
        drawLabel(p.userData.cv as HTMLCanvasElement, this.sk, p.userData.text as string, '', true)
        ;(p.material.map as THREE.Texture).needsUpdate = true
      }
    }
  }

  dispose() {
    this.disposables.forEach((d) => d.dispose())
  }
}

/* ── the world ────────────────────────────────────────────────────────────── */

class World {
  root = new THREE.Group()
  built = new Map<GraphId, Built>()
  active: Built | null = null
  // packets
  pEdge = new Int16Array(POOL).fill(-1)
  pT = new Float32Array(POOL)
  pSpeed = new Float32Array(POOL)
  pGraph: (Built | null)[] = new Array(POOL).fill(null)
  pHead = 0
  packets: THREE.InstancedMesh
  colors: Record<PulseTone, THREE.Color>
  tmp = new THREE.Object3D()
  vec = new THREE.Vector3()
  scan: THREE.Mesh | null = null
  stars: THREE.Points | null = null
  time = 0

  constructor(public sk: SkinDef) {
    const pg = sk.wire ? new THREE.OctahedronGeometry(0.045, 0) : new THREE.SphereGeometry(0.042, 10, 8)
    const pm = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      toneMapped: false,
      transparent: sk.additive,
      blending: sk.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: !sk.additive,
    })
    this.packets = new THREE.InstancedMesh(pg, pm, POOL)
    this.packets.frustumCulled = false
    this.colors = {
      accent: new THREE.Color(sk.accent),
      good: new THREE.Color(sk.good),
      bad: new THREE.Color(sk.bad),
      warn: new THREE.Color(sk.warn),
    }
    this.tmp.scale.setScalar(0)
    this.tmp.updateMatrix()
    for (let i = 0; i < POOL; i++) {
      this.packets.setMatrixAt(i, this.tmp.matrix)
      this.packets.setColorAt(i, this.colors.accent)
    }
    this.root.add(this.packets)

    if (sk === SKINS.blood) {
      // the scanner: a red sheet of light that passes through the system, looking for weakness
      const g = new THREE.PlaneGeometry(9, 3.2)
      const m = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: { uC: { value: new THREE.Color(sk.accent) } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `varying vec2 vUv; uniform vec3 uC; void main(){
          float e = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
          float l = smoothstep(0.0, 0.5, vUv.y) * smoothstep(1.0, 0.5, vUv.y);
          float line = smoothstep(0.47, 0.5, vUv.y) * smoothstep(0.53, 0.5, vUv.y);
          gl_FragColor = vec4(uC * (l * 0.08 + line * 0.9) * e, 1.0); }`,
      })
      this.scan = new THREE.Mesh(g, m)
      this.scan.rotation.x = -Math.PI / 2
      this.root.add(this.scan)
    }
    if (sk === SKINS.holo) {
      const N = 900
      const pos = new Float32Array(N * 3)
      for (let i = 0; i < N; i++) {
        const r = 9 + Math.random() * 14
        const a = Math.random() * Math.PI * 2
        const b = Math.acos(2 * Math.random() - 1)
        pos[i * 3] = r * Math.sin(b) * Math.cos(a)
        pos[i * 3 + 1] = r * Math.cos(b)
        pos[i * 3 + 2] = r * Math.sin(b) * Math.sin(a)
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
      const m = new THREE.PointsMaterial({
        color: '#9fb2ff',
        size: 0.04,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
      this.stars = new THREE.Points(g, m)
      this.root.add(this.stars)
    }
  }

  get(id: GraphId) {
    let b = this.built.get(id)
    if (!b) {
      b = new Built(GRAPHS[id], this.sk)
      this.built.set(id, b)
      this.root.add(b.root)
    }
    return b
  }

  show(id: GraphId) {
    const b = this.get(id)
    if (this.active === b) return
    if (this.active) this.active.target = 0
    b.target = 1
    this.active = b
    // packets of the old graph keep flying until it has faded: they belong to it
  }

  spawn(b: Built, ei: number, tone: PulseTone, delay = 0) {
    const i = this.pHead
    this.pHead = (this.pHead + 1) % POOL
    this.pEdge[i] = ei
    this.pGraph[i] = b
    this.pT[i] = -delay
    this.pSpeed[i] = 0.75 + Math.random() * 0.25
    this.packets.setColorAt(i, this.colors[tone])
    if (this.packets.instanceColor) this.packets.instanceColor.needsUpdate = true
  }

  update(S: TwinState, dt: number, hover: string | null) {
    this.time += dt
    const t = this.time
    if (!this.active || this.active.g.id !== S.graph) this.show(S.graph)
    const ease = (x: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3)

    for (const b of this.built.values()) {
      b.appear += (b.target - b.appear) * Math.min(1, dt * (b.target ? 2.6 : 4.5))
      if (b.target === 0 && b.appear < 0.003) b.appear = 0
      b.root.visible = b.appear > 0
      if (!b.root.visible) continue
      const out = b.target === 0
      const nn = b.list.length
      b.list.forEach((o, k) => {
        const delay = out ? 0 : (k / nn) * 0.45
        const e = ease((b.appear - delay) / (1 - delay))
        const st = S.tones[o.n.id] ?? 'ok'
        const heat = Math.max(0, Math.min(1, S.heat[o.n.id] ?? 0))
        const focus = S.focus === o.n.id || hover === o.n.id
        o.bump = Math.max(0, o.bump - dt * 3)
        o.glow += ((focus ? 1 : 0) - o.glow) * Math.min(1, dt * 6)
        const down = st === 'down' && b === this.active
        const jit = down ? (Math.random() - 0.5) * 0.03 : 0
        o.group.position.set(o.base.x + jit, o.base.y + (1 - e) * -0.6 + o.glow * 0.08 + o.bump * 0.04, o.base.z)
        o.group.scale.setScalar(Math.max(0.0001, e * (1 + o.bump * 0.06)))
        // colour: heat and state
        const c = this.colors
        const tint =
          st === 'down' || st === 'bad'
            ? c.bad
            : st === 'hot'
              ? c.warn
              : st === 'guard' || st === 'good'
                ? c.good
                : c.accent
        if (o.mat instanceof THREE.MeshStandardMaterial) {
          o.mat.emissive.copy(tint)
          const flick = down ? (Math.sin(t * 40) > 0 ? 1 : 0.2) : 1
          const base = st === 'ok' ? heat * 0.55 : st === 'down' || st === 'bad' ? 0.9 : 0.6
          o.mat.emissiveIntensity = (base + o.glow * 0.25 + o.bump * 0.3) * flick * (this.sk === SKINS.steel ? 0.55 : 1)
        } else {
          o.mat.color
            .set(this.sk.body)
            .lerp(tint, Math.min(1, heat * 0.6 + o.glow * 0.4 + o.bump * 0.5 + (st !== 'ok' ? 0.6 : 0)))
          o.mat.opacity = 0.45 + o.glow * 0.3
        }
        if (o.line) {
          const lm = o.line.material as THREE.LineBasicMaterial
          let op = this.sk.outlineOp + o.glow * 0.5 + o.bump * 0.4 + heat * 0.3
          if (this.scan) op += Math.max(0, 1 - Math.abs(o.base.y - this.scan.position.y) * 2.5) * 0.9
          lm.opacity = Math.min(1, op) * e
          lm.color.set(st === 'ok' ? this.sk.outline! : `#${tint.getHexString()}`)
        }
        const rm = o.ring.material as THREE.MeshBasicMaterial
        rm.opacity += ((st === 'guard' ? 0.9 : 0) - rm.opacity) * Math.min(1, dt * 5)
        rm.color.copy(c.good)
        o.ring.rotation.z = t * 1.4
        ;(o.label.material as THREE.SpriteMaterial).opacity = e * (0.82 + o.glow * 0.18)
      })
      for (const p of b.plates) {
        const m = (p as THREE.Mesh).material as THREE.Material & { opacity: number }
        m.opacity =
          (p instanceof THREE.Sprite ? 0.9 : p instanceof THREE.LineSegments ? this.sk.plateLineOp : this.sk.plateOp) *
          ease(b.appear)
      }
      b.edges.forEach((ed) => {
        const r = S.rates[ed.key] ?? S.ambient
        const m = ed.mesh.material as THREE.MeshBasicMaterial
        const live = Math.min(1, r / 6)
        m.opacity = this.sk.edgeOp * (0.55 + live * 1.2) * ease(b.appear * 1.4 - 0.3)
      })
    }

    // spawn on the active graph
    const A = this.active
    if (A && A.appear > 0.6 && !S.reduced) {
      A.edges.forEach((ed, ei) => {
        const r = Math.min(30, S.rates[ed.key] ?? S.ambient)
        ed.acc += r * dt
        while (ed.acc >= 1) {
          ed.acc -= 1
          this.spawn(A, ei, 'accent', Math.random() * 0.2)
        }
      })
      let budget = 40
      while (S.queue.length && budget > 0) {
        const p = S.queue.shift()!
        const ei = A.edgeIndex.get(p.edge)
        if (ei === undefined) continue
        for (let k = 0; k < Math.min(p.n, 24); k++) this.spawn(A, ei, p.tone, k * 0.09)
        budget--
      }
    } else S.queue.length = 0

    // move packets
    let dirty = false
    for (let i = 0; i < POOL; i++) {
      const ei = this.pEdge[i]!
      if (ei < 0) continue
      const b = this.pGraph[i]!
      this.pT[i]! += dt * this.pSpeed[i]! * 0.95
      const tt = this.pT[i]!
      const ed = b.edges[ei]!
      if (tt >= 1 || !b.root.visible) {
        this.pEdge[i] = -1
        this.tmp.scale.setScalar(0)
        this.tmp.position.set(0, -999, 0)
        if (tt >= 1) {
          const nb = b.nodes.get(ed.b)
          if (nb) nb.bump = 1
        }
      } else if (tt < 0) {
        this.tmp.scale.setScalar(0)
      } else {
        ed.curve.getPoint(tt, this.vec)
        this.tmp.position.copy(this.vec)
        const s = Math.sin(tt * Math.PI)
        this.tmp.scale.setScalar((0.6 + 0.6 * s) * b.appear)
      }
      this.tmp.updateMatrix()
      this.packets.setMatrixAt(i, this.tmp.matrix)
      dirty = true
    }
    if (dirty) this.packets.instanceMatrix.needsUpdate = true

    if (this.scan && A) {
      const top = layerY(A.g, 0) + 0.6
      const bot = layerY(A.g, A.g.layers.length - 1) - 0.6
      const k = (Math.sin(t * 0.55) + 1) / 2
      this.scan.position.y = bot + (top - bot) * k
    }
    if (this.stars) this.stars.rotation.y = t * 0.01
  }

  redraw() {
    for (const b of this.built.values()) b.redrawLabels()
  }

  dispose() {
    for (const b of this.built.values()) b.dispose()
    this.packets.geometry.dispose()
    ;(this.packets.material as THREE.Material).dispose()
    if (this.scan) {
      this.scan.geometry.dispose()
      ;(this.scan.material as THREE.Material).dispose()
    }
    if (this.stars) {
      this.stars.geometry.dispose()
      ;(this.stars.material as THREE.Material).dispose()
    }
  }
}

/* ── R3F glue ─────────────────────────────────────────────────────────────── */

/**
 * Everything the scene does per frame lives here, outside React: the world,
 * the camera, hover picking and the tooltip.
 */
class Driver {
  world: World
  env: THREE.Texture | null = null
  ray = new THREE.Raycaster()
  ptr = { x: 0, y: 0, in: false, moved: false }
  hover: string | null = null
  ctl: OrbitControls | null = null
  user = false
  look = new THREE.Vector3(0, -0.2, 0)
  frame = { x: 0, y: 0 }
  off: (() => void)[] = []

  constructor(
    private scene: THREE.Scene,
    gl: THREE.WebGLRenderer,
    private camera: THREE.Camera,
    private s: RefObject<TwinState>,
    private tip: RefObject<HTMLDivElement | null>,
    private wrap: RefObject<HTMLDivElement | null>,
    skin: Skin,
    orbit: boolean,
  ) {
    const sk = SKINS[skin]
    const w = new World(sk)
    this.world = w
    scene.add(w.root)
    if (sk.env > 0) {
      const pm = new THREE.PMREMGenerator(gl)
      const room = new RoomEnvironment()
      this.env = pm.fromScene(room, 0.04).texture
      scene.environment = this.env
      room.dispose()
      pm.dispose()
    }
    let alive = true
    void document.fonts?.ready.then(() => alive && w.redraw())
    this.off.push(() => (alive = false))

    if (orbit) {
      const c = new OrbitControls(camera, gl.domElement)
      c.enableDamping = true
      c.enablePan = false
      c.minDistance = 6
      c.maxDistance = 22
      c.minPolarAngle = 0.25
      c.maxPolarAngle = 1.45
      c.target.set(0, -0.2, 0)
      const start = () => (this.user = true)
      c.addEventListener('start', start)
      this.ctl = c
      this.off.push(() => {
        c.removeEventListener('start', start)
        c.dispose()
      })
    }

    const el = wrap.current
    if (el) {
      const onMove = (e: PointerEvent) => {
        const r = gl.domElement.getBoundingClientRect()
        const p = this.ptr
        p.x = ((e.clientX - r.left) / r.width) * 2 - 1
        p.y = -((e.clientY - r.top) / r.height) * 2 + 1
        p.in = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
        p.moved = true
        // only modules under a pointer that is actually over the canvas count
        const under = document.elementFromPoint(e.clientX, e.clientY)
        if (under && under !== gl.domElement && !el.contains(under)) p.in = false
      }
      const onClick = () => {
        const S = s.current
        if (!S) return
        S.focus = this.hover && S.focus !== this.hover ? this.hover : null
      }
      addEventListener('pointermove', onMove, { passive: true })
      el.addEventListener('click', onClick)
      this.off.push(() => {
        removeEventListener('pointermove', onMove)
        el.removeEventListener('click', onClick)
      })
    }
  }

  tick(size: { width: number; height: number }, rawDt: number) {
    const S = this.s.current
    const w = this.world
    if (!S) return
    const dt = Math.min(rawDt, 0.05) * S.timeScale
    const camera = this.camera as THREE.PerspectiveCamera
    // hover: which module is under the pointer?
    if (this.ptr.moved) {
      this.ptr.moved = false
      let hit: string | null = null
      if (this.ptr.in && w.active) {
        this.ray.setFromCamera(new THREE.Vector2(this.ptr.x, this.ptr.y), camera)
        const hits = this.ray.intersectObjects(
          w.active.list.map((o) => o.body),
          false,
        )
        hit = (hits[0]?.object.userData.id as string) ?? null
      }
      this.hover = hit
      const el = this.wrap.current
      if (el) el.style.cursor = hit ? 'pointer' : ''
    }
    w.update(S, dt, this.hover)

    // the tooltip follows the module it describes
    const tp = this.tip.current
    // on a phone the story's focus is shown by the model itself: the card would cover it
    const show = this.hover ?? (size.width >= 760 ? S.focus : null)
    if (tp) {
      const o = show && w.active ? w.active.nodes.get(show) : null
      if (o) {
        const p = o.group.getWorldPosition(new THREE.Vector3())
        p.y += 0.55
        p.project(camera)
        // keep the card on screen: clamp sideways, and drop it below a module near the top edge
        const x = Math.min(size.width - 140, Math.max(140, ((p.x + 1) / 2) * size.width))
        const y = ((1 - p.y) / 2) * size.height
        tp.classList.toggle('is-below', y < 150)
        tp.style.transform = `translate3d(${x}px, ${y}px, 0)`
        if (tp.dataset.id !== o.n.id) {
          tp.dataset.id = o.n.id
          tp.innerHTML = `<b></b><span></span><small></small><em></em>`
          tp.children[0]!.textContent = o.n.label
          tp.children[1]!.textContent = o.n.role
          tp.children[2]!.textContent = o.n.tech
        }
        const st = S.stat[o.n.id] ?? ''
        const em = tp.children[3] as HTMLElement | undefined
        if (em && em.textContent !== st) em.textContent = st
        tp.classList.add('is-on')
      } else {
        tp.classList.remove('is-on')
        tp.dataset.id = ''
      }
    }

    // camera
    const { width: W, height: H } = size
    const narrow = W < H * 1.05
    if (this.ctl) {
      if (!this.user) {
        const az = 0.5 + Math.sin(w.time * 0.08) * 0.35
        const R = 12.4 * S.zoom * (narrow ? 1.45 : 1)
        const pol = 1.02
        camera.position.lerp(
          new THREE.Vector3(
            R * Math.sin(pol) * Math.sin(az),
            R * Math.cos(pol) - 0.2,
            R * Math.sin(pol) * Math.cos(az),
          ),
          Math.min(1, dt * 2),
        )
      }
      this.ctl.update()
    } else {
      const px = S.reduced ? 0 : S.px
      const py = S.reduced ? 0 : S.py
      const az = 0.42 + Math.sin(w.time * 0.07) * 0.22 + px * 0.28
      const pol = 1.0 - py * 0.1
      const R = 12.6 * S.zoom * (narrow ? 1.5 : 1)
      const want = new THREE.Vector3(
        R * Math.sin(pol) * Math.sin(az),
        R * Math.cos(pol) - 0.2,
        R * Math.sin(pol) * Math.cos(az),
      )
      camera.position.lerp(want, S.reduced ? 1 : Math.min(1, dt * 2.2 + 0.001))
      camera.lookAt(this.look)
    }
    const f = this.frame
    f.x += (S.frameX - f.x) * Math.min(1, rawDt * 3)
    f.y += (S.frameY - f.y) * Math.min(1, rawDt * 3)
    camera.setViewOffset(W, H, -W * f.x, -H * f.y, W, H)
  }

  dispose() {
    this.off.forEach((f) => f())
    this.scene.remove(this.world.root)
    this.world.dispose()
    if (this.env) {
      this.scene.environment = null
      this.env.dispose()
    }
  }
}

function Stage({
  s,
  skin,
  orbit,
  tip,
  wrap,
}: {
  s: RefObject<TwinState>
  skin: Skin
  orbit: boolean
  tip: RefObject<HTMLDivElement | null>
  wrap: RefObject<HTMLDivElement | null>
}) {
  const { scene, gl, camera } = useThree()
  const drv = useRef<Driver | null>(null)
  useEffect(() => {
    const d = new Driver(scene, gl, camera, s, tip, wrap, skin, orbit)
    drv.current = d
    return () => {
      d.dispose()
      drv.current = null
    }
  }, [scene, gl, camera, s, tip, wrap, skin, orbit])
  useFrame((state, dt) => drv.current?.tick(state.size, dt))
  return null
}

export default function TwinScene({
  s,
  skin,
  orbit = false,
  active = true,
}: {
  s: RefObject<TwinState>
  skin: Skin
  orbit?: boolean
  active?: boolean
}) {
  const tip = useRef<HTMLDivElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const sk = SKINS[skin]
  const [gl] = useState(hasWebGL)
  const flat = (
    <TwinFlat
      s={s}
      skin={{
        bg: sk.bg,
        body: skin === 'steel' ? '#ffffff' : '#0b0d16',
        ink: sk.ink,
        dim: sk.dim,
        edge: sk.edge,
        kinds: sk.kinds,
        dark: skin !== 'steel',
      }}
    />
  )
  if (!gl) return flat
  return (
    <div className={`twin twin--${skin}`} ref={wrap}>
      <GLBoundary fallback={flat}>
        <Canvas
          dpr={[1, 1.75]}
          frameloop={active ? 'always' : 'never'}
          camera={{ position: [5, 6, 10], fov: 34, near: 0.1, far: 120 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
        >
          <color attach="background" args={[sk.bg]} />
          <fog attach="fog" args={[sk.bg, sk.fog[0], sk.fog[1]]} />
          <ambientLight intensity={skin === 'steel' ? 0.7 : 0.25} />
          <directionalLight position={[4, 9, 6]} intensity={skin === 'steel' ? 1.6 : 0.9} />
          <directionalLight position={[-6, 3, -4]} intensity={skin === 'blood' ? 1.4 : 0.5} color={sk.accent} />
          <Stage s={s} skin={skin} orbit={orbit} tip={tip} wrap={wrap} />
        </Canvas>
      </GLBoundary>
      <div className="twin__tip" ref={tip} aria-hidden="true" />
    </div>
  )
}
