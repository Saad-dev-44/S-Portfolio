'use client'
/**
 * THE TWIN — a live 3D model of a system's architecture. Floors stacked top to
 * bottom, one module per service, and flows that move at the rate the engine
 * behind it is actually running. Every module is shaped like what it is: a
 * database is a cylinder, a gateway a hexagon, a ledger a chain of blocks,
 * money a stack of coins, an outside provider a globe. Hover any module for
 * what it does and what it is built with. One scene, three skins: steel (the
 * human), blood (the psychopath), holo (the alien).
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
  clear: number
  env: number
  ink: string
  dim: string
  accent: string
  good: string
  bad: string
  warn: string
  /** Resting flow lines, and the dashes that run along them. */
  edge: string
  edgeOp: number
  flow: string
  /** The floors. */
  plate: string
  plateOp: number
  plateLine: string
  plateLineOp: number
  grid: string
  gridOp: number
  outline: string | null
  outlineOp: number
  /** Slots, vents and the glass of a client's screen. */
  slot: string
  glass: string
  /** Bodies drawn as light (fresnel) instead of material. */
  holo: boolean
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
    fog: [-1, 16],
    body: '#ffffff',
    rough: 0.38,
    metal: 0.02,
    clear: 0.7,
    env: 0.85,
    ink: '#0f1218',
    dim: '#7d8494',
    accent: '#2a55ff',
    good: '#10a36a',
    bad: '#e5484d',
    warn: '#e39a0b',
    edge: '#8c93a3',
    edgeOp: 0.55,
    flow: '#2a55ff',
    plate: '#fbfcfe',
    plateOp: 0.72,
    plateLine: '#b7bdca',
    plateLineOp: 0.9,
    grid: '#9aa2b4',
    gridOp: 0.55,
    outline: '#c3c8d3',
    outlineOp: 0.55,
    slot: '#c9ced9',
    glass: '#141823',
    holo: false,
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
    fog: [-3, 9],
    body: '#130d0d',
    rough: 0.3,
    metal: 0.65,
    clear: 0.4,
    env: 0.4,
    ink: '#f3eded',
    dim: '#7a6666',
    accent: '#ff1f1f',
    good: '#f3eded',
    bad: '#ff1f1f',
    warn: '#ff7a1a',
    edge: '#5a1414',
    edgeOp: 0.8,
    flow: '#ff2b2b',
    plate: '#0d0606',
    plateOp: 0.8,
    plateLine: '#ff1f1f',
    plateLineOp: 0.35,
    grid: '#ff1f1f',
    gridOp: 0.22,
    outline: '#ff2b2b',
    outlineOp: 0.3,
    slot: '#000000',
    glass: '#000000',
    holo: false,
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
    fog: [-2, 14],
    body: '#0a1030',
    rough: 0.2,
    metal: 0.2,
    clear: 0,
    env: 0,
    ink: '#e6ecff',
    dim: '#7680b0',
    accent: '#7fe7ff',
    good: '#9ff5d8',
    bad: '#ff5c8a',
    warn: '#ffd48a',
    edge: '#3b3f8f',
    edgeOp: 0.7,
    flow: '#9c8cff',
    plate: '#070b24',
    plateOp: 0.55,
    plateLine: '#7fe7ff',
    plateLineOp: 0.4,
    grid: '#7fe7ff',
    gridOp: 0.3,
    outline: '#7fe7ff',
    outlineOp: 0.75,
    slot: '#7fe7ff',
    glass: '#0a1030',
    holo: true,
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

/** Vertical distance between floors, floor depth, floor thickness. */
const GAP = 1.5
const PD = 1.9
const PT = 0.07
const POOL = 700
const LABEL_H = 0.46

const layerY = (g: Graph, i: number) => ((g.layers.length - 1) / 2) * GAP - i * GAP

/* ── small canvas textures ────────────────────────────────────────────────── */

function canvas(w: number, h: number) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  return cv
}

function texture(cv: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(cv)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** A soft round blob: contact shadows, underglow and packet halos. */
function blobTexture() {
  const cv = canvas(128, 128)
  const g = cv.getContext('2d')!
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, 'rgba(255,255,255,1)')
  r.addColorStop(0.35, 'rgba(255,255,255,0.55)')
  r.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  return texture(cv, false)
}

/** One dot per tile: the grid printed on every floor. */
function gridTexture(sk: SkinDef) {
  const cv = canvas(64, 64)
  const g = cv.getContext('2d')!
  g.fillStyle = sk.grid
  if (sk.holo || sk.additive) {
    // dark skins: fine crosshairs read better than dots
    g.fillRect(31, 26, 2, 12)
    g.fillRect(26, 31, 12, 2)
  } else {
    g.beginPath()
    g.arc(32, 32, 3.2, 0, Math.PI * 2)
    g.fill()
  }
  const t = texture(cv)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

const LW = 1024
const LH = 160

function drawLabel(cv: HTMLCanvasElement, sk: SkinDef, title: string, kind: NodeKind) {
  const g = cv.getContext('2d')!
  g.clearRect(0, 0, cv.width, cv.height)
  g.textAlign = 'left'
  g.textBaseline = 'middle'
  const blood = sk === SKINS.blood
  const holo = sk.holo
  const text = blood ? title.toUpperCase() : title
  g.font = blood ? `700 52px ${WIDE}` : holo ? `600 62px ${MONO}` : `600 66px ${SANS}`
  const tw = g.measureText(text).width
  const mark = blood ? 0 : 30
  const total = tw + mark
  const x0 = (cv.width - total) / 2
  const cy = cv.height / 2
  if (!blood) {
    // the kind, as a small mark before the name: the legend, on the model
    g.fillStyle = sk.kinds[kind]
    if (holo) {
      g.shadowColor = sk.kinds[kind]
      g.shadowBlur = 16
      g.fillRect(x0, cy - 7, 14, 14)
    } else {
      g.beginPath()
      g.roundRect(x0, cy - 10, 20, 20, 5)
      g.fill()
    }
  }
  if (holo) {
    g.shadowColor = sk.accent
    g.shadowBlur = 18
  } else if (!blood) {
    // a halo the colour of the page, so a name stays legible over a flow line
    g.shadowColor = 'rgba(238,240,243,0.95)'
    g.shadowBlur = 14
  }
  g.fillStyle = sk.ink
  g.fillText(text, x0 + mark, cy + (blood ? 0 : 2))
  g.shadowBlur = 0
  if (blood) {
    g.fillStyle = sk.accent
    g.fillRect(x0, cy + 40, 34, 7)
  }
}

function drawFloor(cv: HTMLCanvasElement, sk: SkinDef, i: number, name: string) {
  const g = cv.getContext('2d')!
  g.clearRect(0, 0, cv.width, cv.height)
  g.textBaseline = 'middle'
  g.textAlign = 'left'
  g.font = `600 46px ${MONO}`
  const num = String(i + 1).padStart(2, '0')
  g.fillStyle = sk === SKINS.steel ? sk.accent : sk.accent
  if (sk.holo) {
    g.shadowColor = sk.accent
    g.shadowBlur = 12
  }
  g.fillText(num, 6, cv.height / 2)
  const w = g.measureText(num + '  ').width
  g.font = `500 46px ${MONO}`
  g.fillStyle = sk === SKINS.steel ? '#8a91a1' : sk.dim
  g.fillText(name.toUpperCase().split('').join(' '), 6 + w, cv.height / 2)
}

/* ── the parts kit: one shape per kind of module ──────────────────────────── */

type Slot = 'body' | 'detail' | 'slot' | 'glass'

interface Part {
  geo: THREE.BufferGeometry
  slot: Slot
  at?: [number, number, number]
  outline?: boolean
}

interface Shape {
  parts: Part[]
  /** Height of the module above its floor. */
  h: number
  /** How far its face reaches toward the viewer. */
  front: number
  /** The lit outline on the floor around it. */
  pad: THREE.BufferGeometry
  hit: THREE.BufferGeometry
  /** Footprint of its contact shadow. */
  foot: [number, number]
}

function rrect(w: number, d: number, r: number) {
  const s = new THREE.Shape()
  const x = -w / 2
  const y = -d / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + d - r)
  s.quadraticCurveTo(x + w, y + d, x + w - r, y + d)
  s.lineTo(x + r, y + d)
  s.quadraticCurveTo(x, y + d, x, y + d - r)
  s.lineTo(x, y + r)
  s.quadraticCurveTo(x, y, x + r, y)
  return s
}

function rectPad(w: number, d: number, r: number, t = 0.026) {
  const s = rrect(w, d, r)
  s.holes.push(rrect(w - 2 * t, d - 2 * t, Math.max(0.01, r - t)))
  const g = new THREE.ShapeGeometry(s, 6)
  g.rotateX(-Math.PI / 2)
  return g
}

function ringPad(r: number, seg = 64, t = 0.026, start = 0) {
  const g = new THREE.RingGeometry(r - t, r, seg, 1, start)
  g.rotateX(-Math.PI / 2)
  return g
}

class Kit {
  shapes = new Map<NodeKind, Shape>()
  edges = new Map<THREE.BufferGeometry, THREE.EdgesGeometry>()
  all: THREE.BufferGeometry[] = []

  private keep<T extends THREE.BufferGeometry>(g: T) {
    this.all.push(g)
    return g
  }

  edgesOf(g: THREE.BufferGeometry) {
    let e = this.edges.get(g)
    if (!e) {
      e = this.keep(new THREE.EdgesGeometry(g, 30))
      this.edges.set(g, e)
    }
    return e
  }

  get(kind: NodeKind): Shape {
    let s = this.shapes.get(kind)
    if (!s) {
      s = this.make(kind)
      this.shapes.set(kind, s)
    }
    return s
  }

  private make(kind: NodeKind): Shape {
    const k = <T extends THREE.BufferGeometry>(g: T) => this.keep(g)
    const box = (w: number, h: number, d: number, y: number) => {
      const g = new THREE.BoxGeometry(w, h, d)
      g.translate(0, y, 0)
      return k(g)
    }
    const hitBox = (w: number, h: number, d: number) => box(w, h, d, h / 2)
    switch (kind) {
      case 'service': {
        // a rack unit: vents on the left of its face, a lit status window on the right
        const body = k(new RoundedBoxGeometry(1.0, 0.36, 0.64, 4, 0.06))
        body.translate(0, 0.18, 0)
        const vent = box(0.46, 0.022, 0.012, 0)
        const win = box(0.24, 0.07, 0.012, 0)
        const top = box(0.62, 0.008, 0.05, 0)
        return {
          parts: [
            { geo: body, slot: 'body', outline: true },
            { geo: vent, slot: 'slot', at: [-0.17, 0.11, 0.322] },
            { geo: vent, slot: 'slot', at: [-0.17, 0.18, 0.322] },
            { geo: vent, slot: 'slot', at: [-0.17, 0.25, 0.322] },
            { geo: win, slot: 'detail', at: [0.29, 0.18, 0.322] },
            { geo: top, slot: 'detail', at: [0, 0.362, 0.22] },
          ],
          h: 0.36,
          front: 0.33,
          pad: k(rectPad(1.14, 0.78, 0.12)),
          hit: hitBox(1.0, 0.36, 0.64),
          foot: [1.25, 0.85],
        }
      }
      case 'client': {
        // a device lying flat: a bezel, dark glass, an interface on it
        const body = k(new RoundedBoxGeometry(1.0, 0.13, 0.66, 4, 0.05))
        body.translate(0, 0.065, 0)
        const glass = box(0.86, 0.01, 0.52, 0)
        const bar = box(0.5, 0.008, 0.06, 0)
        const bar2 = box(0.3, 0.008, 0.06, 0)
        const tile = box(0.2, 0.008, 0.2, 0)
        return {
          parts: [
            { geo: body, slot: 'body', outline: true },
            { geo: glass, slot: 'glass', at: [0, 0.133, 0] },
            { geo: bar, slot: 'detail', at: [-0.12, 0.14, -0.16] },
            { geo: bar2, slot: 'detail', at: [-0.22, 0.14, -0.04] },
            { geo: tile, slot: 'detail', at: [0.26, 0.14, 0.1] },
          ],
          h: 0.14,
          front: 0.33,
          pad: k(rectPad(1.14, 0.8, 0.12)),
          hit: hitBox(1.0, 0.2, 0.66),
          foot: [1.25, 0.9],
        }
      }
      case 'edge': {
        // a gateway: a hexagonal bastion with a lit ring on top
        const body = k(new THREE.CylinderGeometry(0.44, 0.47, 0.3, 6))
        body.translate(0, 0.15, 0)
        const ring = k(new THREE.RingGeometry(0.22, 0.3, 6, 1, Math.PI / 2))
        ring.rotateX(-Math.PI / 2)
        const core = k(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 6))
        return {
          parts: [
            { geo: body, slot: 'body', outline: true },
            { geo: ring, slot: 'detail', at: [0, 0.302, 0] },
            { geo: core, slot: 'detail', at: [0, 0.32, 0] },
          ],
          h: 0.34,
          front: 0.42,
          pad: k(ringPad(0.58, 6, 0.026, Math.PI / 2)),
          hit: k(new THREE.CylinderGeometry(0.47, 0.47, 0.34, 6).translate(0, 0.17, 0)),
          foot: [1.15, 1.0],
        }
      }
      case 'data': {
        // the database, as everyone draws it: a cylinder with bands
        const body = k(new THREE.CylinderGeometry(0.34, 0.34, 0.46, 56))
        body.translate(0, 0.23, 0)
        const band = k(new THREE.CylinderGeometry(0.347, 0.347, 0.024, 56))
        const cap = k(new THREE.RingGeometry(0.18, 0.25, 56))
        cap.rotateX(-Math.PI / 2)
        return {
          parts: [
            { geo: body, slot: 'body', outline: true },
            { geo: band, slot: 'detail', at: [0, 0.155, 0] },
            { geo: band, slot: 'detail', at: [0, 0.305, 0] },
            { geo: cap, slot: 'detail', at: [0, 0.462, 0] },
          ],
          h: 0.46,
          front: 0.34,
          pad: k(ringPad(0.46)),
          hit: k(new THREE.CylinderGeometry(0.36, 0.36, 0.46, 16).translate(0, 0.23, 0)),
          foot: [0.95, 0.95],
        }
      }
      case 'chain': {
        // a ledger: three blocks, linked
        const block = k(new RoundedBoxGeometry(0.31, 0.31, 0.31, 3, 0.05))
        block.translate(0, 0.155, 0)
        const link = box(0.12, 0.045, 0.045, 0)
        const dot = box(0.1, 0.008, 0.1, 0)
        return {
          parts: [
            { geo: block, slot: 'body', at: [-0.39, 0, 0], outline: true },
            { geo: block, slot: 'body', at: [0, 0, 0], outline: true },
            { geo: block, slot: 'body', at: [0.39, 0, 0], outline: true },
            { geo: link, slot: 'detail', at: [-0.195, 0.155, 0] },
            { geo: link, slot: 'detail', at: [0.195, 0.155, 0] },
            { geo: dot, slot: 'detail', at: [-0.39, 0.314, 0] },
            { geo: dot, slot: 'detail', at: [0, 0.314, 0] },
            { geo: dot, slot: 'detail', at: [0.39, 0.314, 0] },
          ],
          h: 0.32,
          front: 0.16,
          pad: k(rectPad(1.2, 0.5, 0.1)),
          hit: hitBox(1.1, 0.3, 0.34),
          foot: [1.3, 0.6],
        }
      }
      case 'money': {
        // money: a stack of coins, each with a lit rim
        const coin = k(new THREE.CylinderGeometry(0.33, 0.33, 0.07, 56))
        const rim = k(new THREE.CylinderGeometry(0.336, 0.336, 0.014, 56))
        const mark = k(new THREE.RingGeometry(0.15, 0.18, 56))
        mark.rotateX(-Math.PI / 2)
        const parts: Part[] = []
        const off: [number, number][] = [
          [0.0, 0.0],
          [0.035, -0.02],
          [-0.015, 0.02],
        ]
        off.forEach(([x, z], i) => {
          const y = 0.04 + i * 0.085
          parts.push({ geo: coin, slot: 'body', at: [x, y, z], outline: true })
          parts.push({ geo: rim, slot: 'detail', at: [x, y, z] })
        })
        parts.push({ geo: mark, slot: 'detail', at: [-0.015, 0.247, 0.02] })
        return {
          parts,
          h: 0.25,
          front: 0.35,
          pad: k(ringPad(0.46)),
          hit: k(new THREE.CylinderGeometry(0.37, 0.37, 0.26, 16).translate(0, 0.13, 0)),
          foot: [0.95, 0.95],
        }
      }
      case 'external':
      default: {
        // outside the system: a faceted globe with an orbit
        const globe = k(new THREE.IcosahedronGeometry(0.27, 1))
        globe.computeVertexNormals()
        globe.translate(0, 0.33, 0)
        const orbit = k(new THREE.TorusGeometry(0.41, 0.011, 8, 80))
        orbit.rotateX(Math.PI / 2 - 0.32)
        orbit.rotateZ(0.18)
        orbit.translate(0, 0.33, 0)
        const stem = k(new THREE.CylinderGeometry(0.012, 0.012, 0.07, 8))
        stem.translate(0, 0.035, 0)
        return {
          parts: [
            { geo: globe, slot: 'body', outline: true },
            { geo: orbit, slot: 'detail' },
            { geo: stem, slot: 'slot' },
          ],
          h: 0.6,
          front: 0.3,
          pad: k(ringPad(0.42)),
          hit: k(new THREE.SphereGeometry(0.42, 12, 8).translate(0, 0.33, 0)),
          foot: [0.8, 0.8],
        }
      }
    }
  }

  dispose() {
    this.all.forEach((g) => g.dispose())
  }
}

/* ── shaders ──────────────────────────────────────────────────────────────── */

const EDGE_VS = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`

// a resting line with dashes running along it, as fast as the flow behind it
const EDGE_FS = /* glsl */ `
uniform vec3 uBase;
uniform vec3 uFlow;
uniform float uOp;
uniform float uLive;
uniform float uPhase;
uniform float uLen;
varying vec2 vUv;
void main(){
  float s = vUv.x;
  float ends = smoothstep(0.0, 0.05, s) * smoothstep(1.0, 0.95, s);
  float ph = fract(s * uLen * 2.2 - uPhase);
  float dash = smoothstep(0.0, 0.06, ph) * smoothstep(0.42, 0.3, ph) * uLive;
  vec3 c = mix(uBase, uFlow, dash);
  gl_FragColor = vec4(c, uOp * ends * (0.5 + dash * 0.9));
  #include <colorspace_fragment>
}`

const HOLO_VS = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
varying float vY;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = -mv.xyz;
  vN = normalize(normalMatrix * normal);
  vY = (modelMatrix * vec4(position, 1.0)).y;
  gl_Position = projectionMatrix * mv;
}`

// a body made of light: bright where it turns away, scanlines running up
const HOLO_FS = /* glsl */ `
uniform vec3 uC;
uniform float uI;
uniform float uT;
varying vec3 vN;
varying vec3 vV;
varying float vY;
void main(){
  float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
  f = pow(f, 1.7);
  float scan = 0.72 + 0.28 * sin(vY * 70.0 - uT * 3.0);
  vec3 c = uC * (0.07 + f * 1.05) * uI * scan;
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`

/* ── one graph, built ─────────────────────────────────────────────────────── */

type BodyMat = THREE.MeshPhysicalMaterial | THREE.ShaderMaterial

interface NodeObj {
  n: TNode
  shape: Shape
  group: THREE.Group
  /** Everything that rises when the module is the subject: body, hit box, name. */
  lift: THREE.Group
  hit: THREE.Mesh
  mat: BodyMat
  lines: THREE.LineBasicMaterial | null
  pad: THREE.MeshBasicMaterial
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
  mat: THREE.ShaderMaterial
  acc: number
  phase: number
}

interface FloorObj {
  i: number
  name: string
  mats: { m: THREE.Material & { opacity: number }; op: number }[]
  cv: HTMLCanvasElement
  tex: THREE.CanvasTexture
}

class Built {
  root = new THREE.Group()
  nodes = new Map<string, NodeObj>()
  list: NodeObj[] = []
  hits: THREE.Mesh[] = []
  edges: EdgeObj[] = []
  edgeIndex = new Map<string, number>()
  floors: FloorObj[] = []
  disposables: { dispose: () => void }[] = []
  appear = 0
  target = 0
  /** The box the model occupies, and the points the camera keeps in frame. */
  box = new THREE.Box3()
  pts: THREE.Vector3[] = []
  mid = new THREE.Vector3()

  constructor(
    public g: Graph,
    public sk: SkinDef,
    kit: Kit,
    tex: { blob: THREE.Texture; grid: THREE.Texture },
  ) {
    const D = this.disposables
    const xs = g.nodes.map((n) => n.x)
    const minX = Math.min(...xs) - 1.15
    const maxX = Math.max(...xs) + 0.95
    const PW = maxX - minX
    const cx = (minX + maxX) / 2

    // per-kind detail materials, shared by every module of that kind
    const detail = new Map<NodeKind, THREE.Material>()
    const detailOf = (kind: NodeKind) => {
      let m = detail.get(kind)
      if (!m) {
        const c = sk.kinds[kind]
        if (sk.holo) {
          m = new THREE.MeshBasicMaterial({
            color: c,
            transparent: true,
            opacity: 0.95,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
          })
        } else if (sk.additive) {
          m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.6, roughness: 0.4 })
        } else {
          m = new THREE.MeshStandardMaterial({
            color: c,
            emissive: c,
            emissiveIntensity: 0.18,
            roughness: 0.35,
            metalness: 0.05,
          })
        }
        detail.set(kind, m)
        D.push(m)
      }
      return m
    }
    const slotMat = sk.holo
      ? new THREE.MeshBasicMaterial({
          color: sk.slot,
          transparent: true,
          opacity: 0.35,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      : new THREE.MeshStandardMaterial({ color: sk.slot, roughness: 0.7 })
    const glassMat = sk.holo
      ? new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0, depthWrite: false })
      : new THREE.MeshPhysicalMaterial({
          color: sk.glass,
          roughness: 0.12,
          metalness: 0.3,
          clearcoat: 1,
          envMapIntensity: sk.env * 1.4,
        })
    const hitMat = new THREE.MeshBasicMaterial({ visible: false })
    const shadowMat = new THREE.MeshBasicMaterial({
      map: tex.blob,
      color: sk.additive ? sk.accent : '#1b2440',
      transparent: true,
      opacity: sk.holo ? 0.22 : sk.additive ? 0.3 : 0.2,
      depthWrite: false,
      blending: sk.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      toneMapped: false,
    })
    const ringGeo = new THREE.TorusGeometry(0.74, 0.012, 6, 96)
    const shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    D.push(slotMat, glassMat, hitMat, shadowMat, ringGeo, shadowGeo)

    // floors
    g.layers.forEach((name, i) => {
      const y = layerY(g, i)
      const mats: FloorObj['mats'] = []
      const slab = new RoundedBoxGeometry(PW, PT, PD, 2, 0.03)
      const sm = sk.holo
        ? new THREE.MeshBasicMaterial({ color: sk.plate, transparent: true, opacity: sk.plateOp, depthWrite: false })
        : new THREE.MeshPhysicalMaterial({
            color: sk.plate,
            roughness: sk.additive ? 0.35 : 0.5,
            metalness: sk.additive ? 0.5 : 0,
            clearcoat: sk.additive ? 0.6 : 0.3,
            transparent: true,
            opacity: sk.plateOp,
            depthWrite: false,
            envMapIntensity: sk.env,
          })
      const slabM = new THREE.Mesh(slab, sm)
      slabM.position.set(cx, y - PT / 2, 0)
      slabM.renderOrder = -2
      mats.push({ m: sm, op: sk.plateOp })

      const gp = new THREE.PlaneGeometry(PW - 0.12, PD - 0.12).rotateX(-Math.PI / 2)
      const gt = tex.grid.clone()
      gt.needsUpdate = true
      gt.repeat.set((PW - 0.12) / 0.25, (PD - 0.12) / 0.25)
      const gm = new THREE.MeshBasicMaterial({
        map: gt,
        transparent: true,
        opacity: sk.gridOp,
        depthWrite: false,
        blending: sk.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        toneMapped: false,
      })
      const grid = new THREE.Mesh(gp, gm)
      grid.position.set(cx, y + 0.002, 0)
      grid.renderOrder = -1
      mats.push({ m: gm, op: sk.gridOp })

      // a single clean line around the top of the floor, and a brighter front edge
      const hw = PW / 2 - 0.02
      const hd = PD / 2 - 0.02
      const pts = [
        [-hw, -hd],
        [hw, -hd],
        [hw, hd],
        [-hw, hd],
      ].map(([x, z]) => new THREE.Vector3(cx + x!, y + 0.003, z!))
      const lg = new THREE.BufferGeometry().setFromPoints(pts)
      const lm = new THREE.LineBasicMaterial({
        color: sk.plateLine,
        transparent: true,
        opacity: sk.plateLineOp,
        depthWrite: false,
      })
      const outline = new THREE.LineLoop(lg, lm)
      mats.push({ m: lm, op: sk.plateLineOp })
      const fg = new THREE.BoxGeometry(PW - 0.08, 0.008, 0.008)
      const fm = new THREE.MeshBasicMaterial({
        color: sk.additive ? sk.accent : sk.plateLine,
        transparent: true,
        opacity: sk.additive ? 0.8 : 0.9,
        depthWrite: false,
        toneMapped: false,
      })
      const front = new THREE.Mesh(fg, fm)
      front.position.set(cx, y - PT + 0.004, PD / 2 - 0.004)
      mats.push({ m: fm, op: fm.opacity })

      // the floor's name, printed on the floor
      const cv = canvas(768, 96)
      drawFloor(cv, sk, i, name)
      const t = texture(cv)
      const tm = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })
      const tp = new THREE.PlaneGeometry(2.4, 0.3).rotateX(-Math.PI / 2)
      const tag = new THREE.Mesh(tp, tm)
      tag.position.set(minX + 0.14 + 1.2, y + 0.004, PD / 2 - 0.2)
      mats.push({ m: tm, op: 1 })

      this.root.add(slabM, grid, outline, front, tag)
      this.floors.push({ i, name, mats, cv, tex: t })
      D.push(slab, sm, gp, gt, gm, lg, lm, fg, fm, t, tm, tp)
    })

    // the rack: four dashed uprights tying the floors together
    {
      const top = layerY(g, 0)
      const bot = layerY(g, g.layers.length - 1) - PT
      const pts: THREE.Vector3[] = []
      for (const [x, z] of [
        [minX + 0.02, -PD / 2 + 0.02],
        [maxX - 0.02, -PD / 2 + 0.02],
        [minX + 0.02, PD / 2 - 0.02],
        [maxX - 0.02, PD / 2 - 0.02],
      ] as [number, number][]) {
        pts.push(new THREE.Vector3(x, top, z), new THREE.Vector3(x, bot, z))
      }
      const rg = new THREE.BufferGeometry().setFromPoints(pts)
      const rm = new THREE.LineDashedMaterial({
        color: sk.plateLine,
        dashSize: 0.06,
        gapSize: 0.08,
        transparent: true,
        opacity: sk.plateLineOp * 0.7,
        depthWrite: false,
      })
      const rack = new THREE.LineSegments(rg, rm)
      rack.computeLineDistances()
      this.root.add(rack)
      this.floors[0]?.mats.push({ m: rm, op: rm.opacity })
      D.push(rg, rm)
    }

    // modules
    // a crowded floor gets smaller names, every other one raised, so none sit on another
    const crowd = new Set<string>()
    const raise = new Set<string>()
    g.layers.forEach((_, i) => {
      const row = g.nodes.filter((n) => n.layer === i).sort((a, b) => a.x - b.x)
      const tight = row.some((n, k) => k > 0 && n.x - row[k - 1]!.x < 1.6)
      if (!tight) return
      row.forEach((n, k) => {
        crowd.add(n.id)
        if (k % 2 === 1) raise.add(n.id)
      })
    })
    let topH = 0
    g.nodes.forEach((n) => {
      const shape = kit.get(n.kind)
      if (n.layer === 0) topH = Math.max(topH, shape.h)
      const group = new THREE.Group()
      const lift = new THREE.Group()
      group.add(lift)
      const base = new THREE.Vector3(n.x, layerY(g, n.layer), n.z)
      group.position.copy(base)
      let mat: BodyMat
      if (sk.holo) {
        mat = new THREE.ShaderMaterial({
          vertexShader: HOLO_VS,
          fragmentShader: HOLO_FS,
          uniforms: {
            uC: { value: new THREE.Color(sk.accent) },
            uI: { value: 1 },
            uT: { value: 0 },
          },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      } else {
        mat = new THREE.MeshPhysicalMaterial({
          color: sk.body,
          roughness: sk.rough,
          metalness: sk.metal,
          clearcoat: sk.clear,
          clearcoatRoughness: 0.2,
          envMapIntensity: sk.env,
          emissive: new THREE.Color(sk.accent),
          emissiveIntensity: 0,
        })
      }
      let lines: THREE.LineBasicMaterial | null = null
      if (sk.outline) {
        lines = new THREE.LineBasicMaterial({
          color: sk.outline,
          transparent: true,
          opacity: sk.outlineOp,
          blending: sk.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
          depthWrite: false,
          toneMapped: false,
        })
        D.push(lines)
      }
      for (const p of shape.parts) {
        const m =
          p.slot === 'body' ? mat : p.slot === 'detail' ? detailOf(n.kind) : p.slot === 'slot' ? slotMat : glassMat
        const mesh = new THREE.Mesh(p.geo, m)
        if (p.at) mesh.position.set(...p.at)
        lift.add(mesh)
        if (p.outline && lines) {
          const l = new THREE.LineSegments(kit.edgesOf(p.geo), lines)
          if (p.at) l.position.set(...p.at)
          lift.add(l)
        }
      }
      const hit = new THREE.Mesh(shape.hit, hitMat)
      hit.userData.id = n.id
      lift.add(hit)
      this.hits.push(hit)

      const shadow = new THREE.Mesh(shadowGeo, shadowMat)
      shadow.scale.set(shape.foot[0] * 1.35, 1, shape.foot[1] * 1.35)
      shadow.position.y = 0.004
      shadow.renderOrder = -1
      group.add(shadow)

      const pm = new THREE.MeshBasicMaterial({
        color: sk.kinds[n.kind],
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        toneMapped: false,
        blending: sk.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      })
      const pad = new THREE.Mesh(shape.pad, pm)
      pad.position.y = 0.006
      group.add(pad)

      const rm = new THREE.MeshBasicMaterial({ color: sk.good, transparent: true, opacity: 0, toneMapped: false })
      const ring = new THREE.Mesh(ringGeo, rm)
      ring.rotation.x = Math.PI / 2
      ring.scale.set(1, 0.68, 1)
      ring.position.y = 0.012
      group.add(ring)

      const cv = canvas(LW, LH)
      drawLabel(cv, sk, n.label, n.kind)
      const lt = texture(cv)
      const sm = new THREE.SpriteMaterial({ map: lt, transparent: true, depthWrite: false, toneMapped: false })
      const label = new THREE.Sprite(sm)
      const lh = LABEL_H * (crowd.has(n.id) ? 0.8 : 1)
      label.scale.set(lh * (LW / LH), lh, 1)
      label.position.set(0, shape.h + 0.3 + (raise.has(n.id) ? 0.32 : 0), 0)
      label.renderOrder = 5
      lift.add(label)
      D.push(mat, pm, rm, lt, sm)
      const o: NodeObj = {
        n,
        shape,
        group,
        lift,
        hit,
        mat,
        lines,
        pad: pm,
        ring,
        label,
        labelCv: cv,
        labelTex: lt,
        base,
        bump: 0,
        glow: 0,
      }
      this.nodes.set(n.id, o)
      this.list.push(o)
      this.root.add(group)
    })

    // flows
    const base = new THREE.Color(sk.edge)
    const flow = new THREE.Color(sk.flow)
    g.edges.forEach((ed) => {
      const A = this.nodes.get(ed.a)
      const B = this.nodes.get(ed.b)
      if (!A || !B) return
      const pa = A.base.clone()
      const pb = B.base.clone()
      let curve: THREE.CubicBezierCurve3
      if (B.n.layer > A.n.layer) {
        // down the stack: out under one module, into the top of the next
        pa.y += 0.02
        pb.y += B.shape.h + 0.01
        const dy = pa.y - pb.y
        curve = new THREE.CubicBezierCurve3(
          pa,
          pa.clone().add(new THREE.Vector3(0, -dy * 0.55, 0.12)),
          pb.clone().add(new THREE.Vector3(0, dy * 0.55, 0.12)),
          pb,
        )
      } else {
        // sideways or back up: loop out in front, at face height
        pa.y += A.shape.h * 0.5
        pb.y += B.shape.h * 0.5
        pa.z += A.shape.front
        pb.z += B.shape.front
        const lift = B.n.layer === A.n.layer ? 0.35 : 0
        curve = new THREE.CubicBezierCurve3(
          pa,
          pa.clone().add(new THREE.Vector3(0, lift, 0.9)),
          pb.clone().add(new THREE.Vector3(0, lift, 0.9)),
          pb,
        )
      }
      const tg = new THREE.TubeGeometry(curve, 64, sk.holo ? 0.01 : 0.015, 6, false)
      const tm = new THREE.ShaderMaterial({
        vertexShader: EDGE_VS,
        fragmentShader: EDGE_FS,
        uniforms: {
          uBase: { value: base },
          uFlow: { value: flow },
          uOp: { value: 0 },
          uLive: { value: 0 },
          uPhase: { value: 0 },
          uLen: { value: curve.getLength() },
        },
        transparent: true,
        depthWrite: false,
        blending: sk.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      })
      const mesh = new THREE.Mesh(tg, tm)
      mesh.renderOrder = 1
      this.root.add(mesh)
      D.push(tg, tm)
      const key = edgeKey(ed.a, ed.b)
      this.edgeIndex.set(key, this.edges.length)
      this.edges.push({ key, a: ed.a, b: ed.b, curve, mat: tm, acc: Math.random(), phase: Math.random() })
    })

    this.box.set(
      new THREE.Vector3(minX, layerY(g, g.layers.length - 1) - PT, -PD / 2),
      new THREE.Vector3(maxX, layerY(g, 0) + topH + 0.75, PD / 2),
    )
    // what must stay on screen: the corners of the top and bottom floors, and every name
    const yt = layerY(g, 0)
    const yb = layerY(g, g.layers.length - 1) - PT
    for (const y of [yt, yb])
      for (const x of [minX, maxX]) for (const z of [-PD / 2, PD / 2]) this.pts.push(new THREE.Vector3(x, y, z))
    for (const o of this.list) {
      const ly = o.base.y + o.label.position.y + LABEL_H * 0.3
      const half = Math.min(1.1, 0.12 + o.n.label.length * 0.085)
      this.pts.push(new THREE.Vector3(o.base.x - half, ly, o.base.z), new THREE.Vector3(o.base.x + half, ly, o.base.z))
    }
    const fb = new THREE.Box3().setFromPoints(this.pts)
    fb.getCenter(this.mid)
    this.root.visible = false
  }

  redrawLabels() {
    for (const o of this.list) {
      drawLabel(o.labelCv, this.sk, o.n.label, o.n.kind)
      o.labelTex.needsUpdate = true
    }
    for (const f of this.floors) {
      drawFloor(f.cv, this.sk, f.i, f.name)
      f.tex.needsUpdate = true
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
  kit = new Kit()
  blob = blobTexture()
  grid: THREE.Texture
  // packets: a bright core and a soft halo that always faces the camera
  pEdge = new Int16Array(POOL).fill(-1)
  pT = new Float32Array(POOL)
  pSpeed = new Float32Array(POOL)
  pGraph: (Built | null)[] = new Array(POOL).fill(null)
  pHead = 0
  packets: THREE.InstancedMesh
  halos: THREE.InstancedMesh
  colors: Record<PulseTone, THREE.Color>
  tints: { accent: THREE.Color; good: THREE.Color; bad: THREE.Color; warn: THREE.Color; holo: THREE.Color }
  tmp = new THREE.Object3D()
  vec = new THREE.Vector3()
  col = new THREE.Color()
  scan: THREE.Mesh | null = null
  stars: THREE.Points | null = null
  time = 0

  constructor(public sk: SkinDef) {
    this.grid = gridTexture(sk)
    const pg = sk.holo ? new THREE.OctahedronGeometry(0.05, 0) : new THREE.SphereGeometry(0.045, 12, 10)
    const pm = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
    this.packets = new THREE.InstancedMesh(pg, pm, POOL)
    this.packets.frustumCulled = false
    this.packets.renderOrder = 3
    const hg = new THREE.PlaneGeometry(sk.additive ? 0.42 : 0.26, sk.additive ? 0.42 : 0.26)
    const hm = new THREE.MeshBasicMaterial({
      map: this.blob,
      color: '#ffffff',
      transparent: true,
      opacity: sk.additive ? 0.75 : 0.3,
      depthWrite: false,
      blending: sk.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      toneMapped: false,
    })
    this.halos = new THREE.InstancedMesh(hg, hm, POOL)
    this.halos.frustumCulled = false
    this.halos.renderOrder = 2
    this.colors = {
      accent: new THREE.Color(sk === SKINS.steel ? sk.accent : sk.flow),
      good: new THREE.Color(sk.good),
      bad: new THREE.Color(sk.bad),
      warn: new THREE.Color(sk.warn),
    }
    this.tints = {
      accent: new THREE.Color(sk.accent),
      good: new THREE.Color(sk.good),
      bad: new THREE.Color(sk.bad),
      warn: new THREE.Color(sk.warn),
      holo: new THREE.Color(sk.accent),
    }
    this.tmp.scale.setScalar(0)
    this.tmp.updateMatrix()
    for (let i = 0; i < POOL; i++) {
      this.packets.setMatrixAt(i, this.tmp.matrix)
      this.packets.setColorAt(i, this.colors.accent)
      this.halos.setMatrixAt(i, this.tmp.matrix)
      this.halos.setColorAt(i, this.colors.accent)
    }
    this.root.add(this.halos, this.packets)

    if (sk === SKINS.blood) {
      // the scanner: a red sheet of light that passes through the system, looking for weakness
      const g = new THREE.PlaneGeometry(1, PD)
      const m = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: { uC: { value: new THREE.Color(sk.accent) } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `varying vec2 vUv; uniform vec3 uC; void main(){
          float e = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
          float l = smoothstep(0.0, 0.5, vUv.y) * smoothstep(1.0, 0.5, vUv.y);
          float line = smoothstep(0.47, 0.5, vUv.y) * smoothstep(0.53, 0.5, vUv.y);
          gl_FragColor = vec4(uC * (l * 0.06 + line * 0.8) * e, 1.0);
          #include <colorspace_fragment>
        }`,
      })
      this.scan = new THREE.Mesh(g, m)
      this.scan.rotation.x = -Math.PI / 2
      this.root.add(this.scan)
    }
    if (sk.holo) {
      const N = 1100
      const pos = new Float32Array(N * 3)
      for (let i = 0; i < N; i++) {
        const r = 11 + Math.random() * 16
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
        size: 0.05,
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
      b = new Built(GRAPHS[id], this.sk, this.kit, { blob: this.blob, grid: this.grid })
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
    this.halos.setColorAt(i, this.colors[tone])
    if (this.packets.instanceColor) this.packets.instanceColor.needsUpdate = true
    if (this.halos.instanceColor) this.halos.instanceColor.needsUpdate = true
  }

  update(S: TwinState, dt: number, hover: string | null, cam: THREE.Camera) {
    this.time += dt
    const t = this.time
    if (!this.active || this.active.g.id !== S.graph) this.show(S.graph)
    const ease = (x: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3)
    const sk = this.sk

    for (const b of this.built.values()) {
      b.appear += (b.target - b.appear) * Math.min(1, dt * (b.target ? 2.4 : 4.5))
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
        o.group.position.set(o.base.x + jit, o.base.y + (1 - e) * -0.5, o.base.z)
        o.group.scale.setScalar(Math.max(0.0001, e))
        // modules rise a little when they are the subject, and kick when a packet lands
        o.lift.position.y = o.glow * 0.1 + o.bump * 0.035
        const tint =
          st === 'down' || st === 'bad'
            ? this.tints.bad
            : st === 'hot'
              ? this.tints.warn
              : st === 'guard' || st === 'good'
                ? this.tints.good
                : this.tints.accent
        const flick = down ? (Math.sin(t * 40) > 0 ? 1 : 0.2) : 1
        if (o.mat instanceof THREE.ShaderMaterial) {
          const u = o.mat.uniforms
          const mix = Math.min(1, heat * 0.7 + (st !== 'ok' ? 0.85 : 0))
          ;(u.uC!.value as THREE.Color).copy(this.tints.holo).lerp(tint, mix)
          u.uI!.value = (0.8 + o.glow * 0.7 + o.bump * 0.5 + heat * 0.4) * flick
          u.uT!.value = t
        } else {
          o.mat.emissive.copy(tint)
          const base = st === 'ok' ? heat * 0.5 : st === 'down' || st === 'bad' ? 0.85 : 0.55
          o.mat.emissiveIntensity =
            (base + o.glow * 0.18 + o.bump * 0.25) * flick * (sk === SKINS.steel ? 0.5 : 1)
        }
        if (o.lines) {
          let op = sk.outlineOp + o.glow * 0.45 + o.bump * 0.3 + heat * 0.3 + (st !== 'ok' ? 0.4 : 0)
          if (this.scan) op += Math.max(0, 1 - Math.abs(o.base.y - this.scan.position.y) * 2.5) * 0.8
          o.lines.opacity = Math.min(1, op) * e
          if (st === 'ok') o.lines.color.set(sk.outline!)
          else o.lines.color.copy(tint)
        }
        // the dock: the module's colour at rest, its state when it has one
        if (st === 'ok') this.col.set(sk.kinds[o.n.kind]).lerp(this.tints.warn, heat * 0.8)
        else this.col.copy(tint)
        o.pad.color.copy(this.col)
        o.pad.opacity = Math.min(1, (0.42 + o.glow * 0.5 + o.bump * 0.3 + heat * 0.3 + (st !== 'ok' ? 0.4 : 0)) * flick) * e
        const rm = o.ring.material as THREE.MeshBasicMaterial
        rm.opacity += ((st === 'guard' ? 0.9 : 0) - rm.opacity) * Math.min(1, dt * 5)
        rm.color.copy(this.tints.good)
        o.ring.rotation.z = t * 1.4
        ;(o.label.material as THREE.SpriteMaterial).opacity = e * (0.88 + o.glow * 0.12)
      })
      const fe = ease(b.appear)
      for (const f of b.floors) for (const { m, op } of f.mats) m.opacity = op * fe
      b.edges.forEach((ed) => {
        const r = S.rates[ed.key] ?? S.ambient
        const u = ed.mat.uniforms
        const live = Math.min(1, r / 3)
        ed.phase += dt * (0.25 + Math.min(r, 12) * 0.12)
        u.uPhase!.value = ed.phase
        u.uLive!.value += (live - (u.uLive!.value as number)) * Math.min(1, dt * 3)
        u.uOp!.value = sk.edgeOp * ease(b.appear * 1.4 - 0.3)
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
    const tmp = this.tmp
    for (let i = 0; i < POOL; i++) {
      const ei = this.pEdge[i]!
      if (ei < 0) continue
      const b = this.pGraph[i]!
      this.pT[i]! += dt * this.pSpeed[i]! * 0.95
      const tt = this.pT[i]!
      const ed = b.edges[ei]!
      let s = 0
      if (tt >= 1 || !b.root.visible) {
        this.pEdge[i] = -1
        tmp.position.set(0, -999, 0)
        if (tt >= 1) {
          const nb = b.nodes.get(ed.b)
          if (nb) nb.bump = 1
        }
      } else if (tt >= 0) {
        ed.curve.getPoint(tt, this.vec)
        tmp.position.copy(this.vec)
        s = (0.55 + 0.6 * Math.sin(tt * Math.PI)) * b.appear
      }
      tmp.quaternion.identity()
      tmp.scale.setScalar(s)
      tmp.updateMatrix()
      this.packets.setMatrixAt(i, tmp.matrix)
      tmp.quaternion.copy(cam.quaternion)
      tmp.updateMatrix()
      this.halos.setMatrixAt(i, tmp.matrix)
      dirty = true
    }
    if (dirty) {
      this.packets.instanceMatrix.needsUpdate = true
      this.halos.instanceMatrix.needsUpdate = true
    }

    if (this.scan && A) {
      const top = A.box.max.y
      const bot = A.box.min.y
      const k = (Math.sin(t * 0.55) + 1) / 2
      this.scan.position.set((A.box.min.x + A.box.max.x) / 2, bot + (top - bot) * k, 0)
      this.scan.scale.x = A.box.max.x - A.box.min.x
    }
    if (this.stars) this.stars.rotation.y = t * 0.01
  }

  redraw() {
    for (const b of this.built.values()) b.redrawLabels()
  }

  dispose() {
    for (const b of this.built.values()) b.dispose()
    this.kit.dispose()
    this.blob.dispose()
    this.grid.dispose()
    for (const m of [this.packets, this.halos]) {
      m.geometry.dispose()
      ;(m.material as THREE.Material).dispose()
    }
    for (const m of [this.scan, this.stars]) {
      if (!m) continue
      m.geometry.dispose()
      ;(m.material as THREE.Material).dispose()
    }
  }
}

/* ── R3F glue ─────────────────────────────────────────────────────────────── */

const UP = new THREE.Vector3(0, 1, 0)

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
  look = new THREE.Vector3()
  dist = 0
  frame = { x: 0, y: 0 }
  off: (() => void)[] = []
  private v = { dir: new THREE.Vector3(), f: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3() }
  private corner = new THREE.Vector3()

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
      c.minPolarAngle = 0.25
      c.maxPolarAngle = 1.45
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

  /**
   * How far the camera must stand, looking along `dir`, for the whole model to
   * fit the part of the screen it was given: exact, corner by corner.
   */
  fit(b: Built, dir: THREE.Vector3, aspect: number, rw: number, rh: number, margin: number) {
    const cam = this.camera as THREE.PerspectiveCamera
    const ty = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * Math.max(0.15, rh) * margin
    const tx = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * aspect * Math.max(0.15, rw) * margin
    const { f, r, u } = this.v
    f.copy(dir).negate()
    r.crossVectors(f, UP).normalize()
    u.crossVectors(r, f)
    let d = 0
    for (const p of b.pts) {
      const c = this.corner.copy(p).sub(b.mid)
      const pf = c.dot(f)
      d = Math.max(d, Math.abs(c.dot(r)) / tx - pf, Math.abs(c.dot(u)) / ty - pf)
    }
    return d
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
        const hits = this.ray.intersectObjects(w.active.hits, false)
        hit = (hits[0]?.object.userData.id as string) ?? null
      }
      this.hover = hit
      const el = this.wrap.current
      if (el) el.style.cursor = hit ? 'pointer' : ''
    }
    w.update(S, dt, this.hover, camera)

    // the tooltip follows the module it describes
    const tp = this.tip.current
    // on a phone the story's focus is shown by the model itself: the card would cover it
    const show = this.hover ?? (size.width >= 760 ? S.focus : null)
    if (tp) {
      const o = show && w.active ? w.active.nodes.get(show) : null
      if (o) {
        const p = o.group.getWorldPosition(new THREE.Vector3())
        p.y += o.shape.h + 0.62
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

    // camera: a slow three-quarter drift, fitted so the whole system is always in frame
    const { width: W, height: H } = size
    const f = this.frame
    f.x += (S.frameX - f.x) * Math.min(1, rawDt * 3)
    f.y += (S.frameY - f.y) * Math.min(1, rawDt * 3)
    camera.setViewOffset(W, H, -W * f.x, -H * f.y, W, H)
    const A = w.active
    if (!A) return
    const k = S.reduced ? 1 : Math.min(1, dt * 2.2 + 0.001)
    const center = A.mid
    // the room the host gave the model, or everything around the frame it was pushed to
    const rw = S.room ? S.room[0] : 1 - 2 * Math.abs(f.x)
    const rh = S.room ? S.room[1] : 1 - 2 * Math.abs(f.y)
    const margin = S.room ? 0.96 : W < H ? 1.04 : 0.9
    if (this.look.lengthSq() === 0 && this.dist === 0) this.look.copy(center)
    this.look.lerp(center, k)
    if (this.ctl) {
      this.ctl.target.copy(this.look)
      if (!this.user) {
        const az = 0.55 + Math.sin(w.time * 0.08) * 0.3
        const pol = 0.98
        const dir = this.v.dir.set(Math.sin(pol) * Math.sin(az), Math.cos(pol), Math.sin(pol) * Math.cos(az))
        const want = this.fit(A, dir, W / H, rw, rh, margin) * S.zoom
        this.dist = this.dist ? this.dist + (want - this.dist) * k : want
        camera.position.copy(this.look).addScaledVector(dir, this.dist)
        this.ctl.minDistance = this.dist * 0.45
        this.ctl.maxDistance = this.dist * 1.8
      }
      this.ctl.update()
      this.depth()
      return
    } else {
      const px = S.reduced ? 0 : S.px
      const py = S.reduced ? 0 : S.py
      const az = 0.5 + Math.sin(w.time * 0.07) * 0.2 + px * 0.24
      const pol = 0.98 - py * 0.08
      const dir = this.v.dir.set(Math.sin(pol) * Math.sin(az), Math.cos(pol), Math.sin(pol) * Math.cos(az))
      const want = this.fit(A, dir, W / H, rw, rh, margin) * S.zoom
      this.dist = this.dist ? this.dist + (want - this.dist) * k : want
      camera.position.copy(this.look).addScaledVector(dir, this.dist)
      camera.lookAt(this.look)
    }
    this.depth()
  }

  /** Fog that starts at the front of the model and ends just past its back, wherever the camera is. */
  depth() {
    const fog = this.scene.fog
    if (!(fog instanceof THREE.Fog)) return
    const d = this.camera.position.distanceTo(this.look)
    const [n, f] = this.world.sk.fog
    fog.near = d + n
    fog.far = d + f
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

function Lights({ skin }: { skin: Skin }) {
  const sk = SKINS[skin]
  if (skin === 'steel')
    return (
      <>
        <hemisphereLight args={['#ffffff', '#c9cfdc', 0.9]} />
        <directionalLight position={[5, 10, 7]} intensity={1.5} />
        <directionalLight position={[-7, 4, 3]} intensity={0.45} color="#dfe6ff" />
      </>
    )
  if (skin === 'blood')
    return (
      <>
        <ambientLight intensity={0.12} />
        <directionalLight position={[4, 9, 6]} intensity={0.7} />
        <directionalLight position={[-6, 2, -5]} intensity={2.4} color={sk.accent} />
        <directionalLight position={[6, -2, 4]} intensity={0.6} color={sk.accent} />
      </>
    )
  return <ambientLight intensity={0.3} />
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
        edge: skin === 'steel' ? '#3a4150' : sk.flow,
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
          dpr={[1, 2]}
          frameloop={active ? 'always' : 'never'}
          camera={{ position: [6, 6, 12], fov: 26, near: 0.1, far: 160 }}
          gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping }}
        >
          <color attach="background" args={[sk.bg]} />
          <fog attach="fog" args={[sk.bg, 40, 80]} />
          <Lights skin={skin} />
          <Stage s={s} skin={skin} orbit={orbit} tip={tip} wrap={wrap} />
        </Canvas>
      </GLBoundary>
      <div className="twin__tip" ref={tip} aria-hidden="true" />
    </div>
  )
}
