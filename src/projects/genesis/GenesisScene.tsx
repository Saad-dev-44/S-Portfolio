'use client'
/**
 * The model's memory as a constellation: one glyph per letter, placed by the
 * three strongest directions of what the model has learned about it. Built
 * imperatively (a handful of objects, rebuilt rarely) and moved every frame.
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useEffect, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import type { LabTheme, Palette } from '../lab/theme'
import { CHARS, V, kind, show, type Kind } from './vocab'
import type { GenState } from './state'

const FONTS: Record<LabTheme, string> = {
  paper: `400 88px 'Instrument Serif', Georgia, serif`,
  clinic: `800 70px 'Geist Variable', system-ui, sans-serif`,
  xeno: `500 58px 'Unbounded Variable', system-ui, sans-serif`,
}
const KINDS: Kind[] = ['vowel', 'consonant', 'mark']
const KIND_NAME: Record<Kind, string> = { vowel: 'vowels', consonant: 'consonants', mark: 'space & marks' }

const kindColor = (k: Kind, pal: Palette, theme: LabTheme) =>
  k === 'vowel' ? pal.accent : k === 'mark' ? (theme === 'clinic' ? pal.dim : pal.accent2) : pal.ink

function drawGlyph(cv: HTMLCanvasElement, ch: string, col: string, pal: Palette, theme: LabTheme) {
  const g = cv.getContext('2d')!
  g.clearRect(0, 0, 128, 128)
  if (theme === 'xeno') {
    const rg = g.createRadialGradient(64, 64, 2, 64, 64, 63)
    rg.addColorStop(0, col + 'aa')
    rg.addColorStop(0.32, col + '33')
    rg.addColorStop(1, col + '00')
    g.fillStyle = rg
    g.fillRect(0, 0, 128, 128)
    g.fillStyle = '#f4f6ff'
  } else if (theme === 'clinic') {
    g.fillStyle = col
    g.fillRect(14, 14, 100, 100)
    g.fillStyle = '#ffffff'
  } else {
    g.beginPath()
    g.arc(64, 64, 54, 0, Math.PI * 2)
    g.fillStyle = '#fbf8f1'
    g.fill()
    g.lineWidth = 4
    g.strokeStyle = col
    g.stroke()
    g.fillStyle = col
  }
  g.font = FONTS[theme]
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const c = show(ch)
  g.fillText(c, 64, theme === 'paper' ? 70 : 68)
  void pal
}

class World {
  root = new THREE.Group()
  cloud = new THREE.Group()
  sprites: THREE.Sprite[] = []
  mats: THREE.SpriteMaterial[] = []
  tokenMats: THREE.SpriteMaterial[] = []
  canvases: HTMLCanvasElement[] = []
  textures: THREE.CanvasTexture[] = []
  cur = new Float32Array(V * 3)
  nn: THREE.LineSegments
  tagOn = 0
  trail: THREE.Mesh
  trailMat: THREE.MeshBasicMaterial
  trailAt = 0
  trailKey = ''
  tokens = new THREE.Group()
  arcs = new THREE.Group()
  attRev = -1
  dust: THREE.Points
  box: HTMLDivElement | null = null
  tags: HTMLDivElement[] = []
  pal: Palette
  theme: LabTheme
  cols: Record<Kind, THREE.Color>
  bg: THREE.Color
  accent: THREE.Color
  v = new THREE.Vector3()
  started = false

  constructor(pal: Palette, theme: LabTheme) {
    this.pal = pal
    this.theme = theme
    this.bg = new THREE.Color(pal.bg)
    this.cols = {
      vowel: new THREE.Color(kindColor('vowel', pal, theme)),
      consonant: new THREE.Color(kindColor('consonant', pal, theme)),
      mark: new THREE.Color(kindColor('mark', pal, theme)),
    }
    const additive = theme === 'xeno' ? THREE.AdditiveBlending : THREE.NormalBlending
    // start as a random cloud, as the model does
    for (let i = 0; i < V * 3; i++) this.cur[i] = (Math.random() - 0.5) * 7
    CHARS.forEach(() => {
      const cv = document.createElement('canvas')
      cv.width = cv.height = 128
      const t = new THREE.CanvasTexture(cv)
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 4
      this.canvases.push(cv)
      this.textures.push(t)
      const m = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: additive })
      m.toneMapped = false
      this.mats.push(m)
      const tm = m.clone()
      this.tokenMats.push(tm)
      const s = new THREE.Sprite(m)
      s.scale.setScalar(0.6)
      this.sprites.push(s)
      this.cloud.add(s)
    })
    this.draw()

    // each letter to its nearest neighbour: the structure, drawn as it forms
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(V * 6), 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(V * 6), 3))
    this.nn = new THREE.LineSegments(
      g,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: theme === 'xeno' ? 0.7 : 0.55,
        blending: additive,
        depthWrite: false,
      }),
    )
    this.nn.frustumCulled = false
    this.cloud.add(this.nn)

    this.accent = new THREE.Color(pal.accent)
    this.trailMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
    this.trailMat.toneMapped = false
    this.trail = new THREE.Mesh(new THREE.BufferGeometry(), this.trailMat)
    this.trail.visible = false
    this.cloud.add(this.trail)

    this.root.add(this.cloud, this.tokens, this.arcs)

    // depth: a slow field of specks
    const n = 700
    const dp = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const r = 9 + Math.random() * 16
      const th = Math.random() * Math.PI * 2
      const ph = Math.acos(2 * Math.random() - 1)
      dp[i * 3] = r * Math.sin(ph) * Math.cos(th)
      dp[i * 3 + 1] = r * Math.cos(ph) * 0.6
      dp[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th)
    }
    const dg = new THREE.BufferGeometry()
    dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3))
    this.dust = new THREE.Points(
      dg,
      new THREE.PointsMaterial({
        color: pal.dark ? pal.accent2 : pal.dim,
        size: pal.dark ? 0.07 : 0.045,
        transparent: true,
        opacity: pal.dark ? 0.8 : 0.5,
        depthWrite: false,
      }),
    )
    this.root.add(this.dust)
  }

  draw() {
    CHARS.forEach((ch, i) => {
      drawGlyph(this.canvases[i], ch, kindColor(kind(ch), this.pal, this.theme), this.pal, this.theme)
      this.textures[i].needsUpdate = true
    })
  }

  mount(host: HTMLElement) {
    const box = document.createElement('div')
    box.className = 'gen-labels'
    box.setAttribute('aria-hidden', 'true')
    this.tags = KINDS.map((k) => {
      const d = document.createElement('div')
      d.className = 'gen-tag'
      d.dataset.kind = k
      d.textContent = KIND_NAME[k]
      box.appendChild(d)
      return d
    })
    host.appendChild(box)
    this.box = box
  }

  rebuildArcs(S: GenState) {
    for (const o of [...this.arcs.children, ...this.tokens.children]) {
      const m = o as THREE.Mesh
      if (m.geometry && !(o instanceof THREE.Sprite)) m.geometry.dispose()
      if (!(o instanceof THREE.Sprite)) (m.material as THREE.Material).dispose()
    }
    this.arcs.clear()
    this.tokens.clear()
    const ctx = [...S.ctx]
    const n = ctx.length
    if (!n) return
    const narrow = this.narrow
    const sp = Math.min(0.4, (narrow ? 5.6 : 7.4) / n)
    const x0 = (-(n - 1) / 2) * sp
    const y = -1.45
    const z = 1.2
    const max = Math.max(1e-6, ...S.weights)
    ctx.forEach((ch, i) => {
      const id = CHARS.indexOf(ch)
      if (id < 0) return
      const s = new THREE.Sprite(this.tokenMats[id])
      s.position.set(x0 + i * sp, y, z)
      s.scale.setScalar(i === n - 1 ? sp * 1.25 : sp * 0.92)
      this.tokens.add(s)
    })
    const xl = x0 + (n - 1) * sp
    for (let j = 0; j < n - 1; j++) {
      const w = (S.weights[j] ?? 0) / max
      if (w < 0.04) continue
      const xj = x0 + j * sp
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(xl, y + sp * 0.55, z),
        new THREE.Vector3((xl + xj) / 2, y + 0.35 + Math.abs(xl - xj) * 0.2, z),
        new THREE.Vector3(xj, y + sp * 0.55, z),
      )
      const k = Math.pow(w, 0.7)
      const geo = new THREE.TubeGeometry(curve, 28, 0.006 + 0.034 * k, 6, false)
      const mat = new THREE.MeshBasicMaterial({
        color: this.bg.clone().lerp(new THREE.Color(this.pal.accent), 0.3 + 0.7 * k),
        transparent: true,
        opacity: 0.25 + 0.75 * k,
        depthWrite: false,
        blending: this.theme === 'xeno' ? THREE.AdditiveBlending : THREE.NormalBlending,
      })
      mat.toneMapped = false
      this.arcs.add(new THREE.Mesh(geo, mat))
    }
  }

  narrow = false

  update(S: GenState, dt: number, time: number, cam: THREE.Camera, size: { width: number; height: number }) {
    this.narrow = size.width < 700 || size.width < size.height
    const k = 1 - Math.exp(-dt * 2.4)
    if (S.has) for (let i = 0; i < V * 3; i++) this.cur[i] += (S.target[i] - this.cur[i]) * k
    const attend = S.mode === 'attend'
    const groups = S.mode === 'groups'
    this.cloud.position.y += ((attend ? 2.0 : 0) - this.cloud.position.y) * k
    const sc = attend ? 0.55 : 1
    this.cloud.scale.setScalar(this.cloud.scale.x + (sc - this.cloud.scale.x) * k)

    const probs = S.probs
    const fl = Math.max(0, 1 - (time - S.flareAt) / 0.8)
    for (let i = 0; i < V; i++) {
      const s = this.sprites[i]
      s.position.set(this.cur[i * 3], this.cur[i * 3 + 1], this.cur[i * 3 + 2])
      let want = 0.5
      let op = 1
      if (probs) {
        const p = probs[i] ?? 0
        want = 0.28 + (S.mode === 'talk' ? 0.75 : 1.0) * Math.sqrt(p)
        op = 0.3 + 0.7 * Math.min(1, p * 8)
      } else if (groups && kind(CHARS[i]) === 'consonant') op = 0.3
      if (i === S.flare) want *= 1 + 0.45 * fl
      const cs = s.scale.x + (want - s.scale.x) * Math.min(1, dt * 9)
      s.scale.set(cs, cs, 1)
      this.mats[i].opacity += (op - this.mats[i].opacity) * Math.min(1, dt * 6)
    }

    // nearest neighbours
    const pos = this.nn.geometry.getAttribute('position') as THREE.BufferAttribute
    const col = this.nn.geometry.getAttribute('color') as THREE.BufferAttribute
    const c = this.v
    for (let i = 0; i < V; i++) {
      let b = 0
      let bd = Infinity
      for (let j = 0; j < V; j++) {
        if (j === i) continue
        const d =
          (this.cur[i * 3] - this.cur[j * 3]) ** 2 +
          (this.cur[i * 3 + 1] - this.cur[j * 3 + 1]) ** 2 +
          (this.cur[i * 3 + 2] - this.cur[j * 3 + 2]) ** 2
        if (d < bd) {
          bd = d
          b = j
        }
      }
      pos.setXYZ(i * 2, this.cur[i * 3], this.cur[i * 3 + 1], this.cur[i * 3 + 2])
      pos.setXYZ(i * 2 + 1, this.cur[b * 3], this.cur[b * 3 + 1], this.cur[b * 3 + 2])
      const same = kind(CHARS[i]) === kind(CHARS[b])
      const kc = this.cols[kind(CHARS[i])]
      const mix = same ? (groups ? 0.95 : 0.7) : 0.25
      const r = this.bg.r + (kc.r - this.bg.r) * mix
      const g = this.bg.g + (kc.g - this.bg.g) * mix
      const bl = this.bg.b + (kc.b - this.bg.b) * mix
      col.setXYZ(i * 2, r, g, bl)
      col.setXYZ(i * 2 + 1, r, g, bl)
    }
    pos.needsUpdate = true
    col.needsUpdate = true

    // name the three kinds where they gather, when the story asks
    this.tagOn += ((groups ? 1 : 0) - this.tagOn) * Math.min(1, dt * 3)
    KINDS.forEach((kd, g) => {
      let cx = 0
      let cy = 0
      let cz = 0
      let n = 0
      let top = -Infinity
      for (let i = 0; i < V; i++)
        if (kind(CHARS[i]) === kd) {
          cx += this.cur[i * 3]
          cy += this.cur[i * 3 + 1]
          cz += this.cur[i * 3 + 2]
          n++
        }
      cx /= n
      cy /= n
      cz /= n
      for (let i = 0; i < V; i++)
        if (kind(CHARS[i]) === kd && Math.hypot(this.cur[i * 3] - cx, this.cur[i * 3 + 2] - cz) < 1.6)
          top = Math.max(top, this.cur[i * 3 + 1])
      const tag = this.tags[g]
      if (!tag) return
      c.set(cx, Math.max(cy, Math.min(top, cy + 1.4)) + 0.55, cz)
      this.cloud.localToWorld(c)
      c.project(cam)
      tag.style.transform = `translate(${((c.x * 0.5 + 0.5) * size.width).toFixed(1)}px, ${((-c.y * 0.5 + 0.5) * size.height).toFixed(1)}px) translate(-50%, -100%)`
      tag.style.opacity = (this.tagOn * (kd === 'consonant' ? 0.6 : 1)).toFixed(2)
    })

    // the path the latest sentence took through memory
    const key = S.trail.join(',')
    if (S.trail.length >= 2 && (key !== this.trailKey || time - this.trailAt > 0.12)) {
      this.trailKey = key
      this.trailAt = time
      const pts = S.trail.map((i) => new THREE.Vector3(this.cur[i * 3], this.cur[i * 3 + 1], this.cur[i * 3 + 2]))
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5)
      this.trail.geometry.dispose()
      const segs = pts.length * 10
      const geo = new THREE.TubeGeometry(curve, segs, 0.012, 5, false)
      // older hops fade into the background, the newest is full colour
      const n = geo.getAttribute('position').count
      const cols = new Float32Array(n * 3)
      const acc = this.accent
      for (let v = 0; v < n; v++) {
        const t = Math.floor(v / 6) / segs
        const f = Math.pow(t, 1.6)
        cols[v * 3] = this.bg.r + (acc.r - this.bg.r) * f
        cols[v * 3 + 1] = this.bg.g + (acc.g - this.bg.g) * f
        cols[v * 3 + 2] = this.bg.b + (acc.b - this.bg.b) * f
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3))
      this.trail.geometry = geo
    }
    this.trail.visible = S.mode === 'talk' && S.trail.length >= 2
    this.trailMat.opacity = 0.95

    // attention arcs
    if (S.attRev !== this.attRev) {
      this.attRev = S.attRev
      this.rebuildArcs(S)
    }
    this.arcs.visible = attend
    this.tokens.visible = attend
    // the sentence always faces the reader, wherever the camera has drifted
    const yaw = Math.atan2(cam.position.x, cam.position.z)
    this.arcs.rotation.y = yaw
    this.tokens.rotation.y = yaw

    this.dust.rotation.y = time * 0.01
  }

  dispose() {
    this.box?.remove()
    this.textures.forEach((t) => t.dispose())
    this.mats.forEach((m) => m.dispose())
    this.tokenMats.forEach((m) => m.dispose())
    this.nn.geometry.dispose()
    this.trail.geometry.dispose()
    this.dust.geometry.dispose()
  }
}

function Stage({ g, pal, theme }: { g: RefObject<GenState>; pal: Palette; theme: LabTheme }) {
  const world = useRef<World | null>(null)
  const scene = useThree((s) => s.scene)
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    const w = new World(pal, theme)
    world.current = w
    scene.add(w.root)
    const host = gl.domElement.parentElement?.parentElement
    if (host) w.mount(host)
    let alive = true
    document.fonts
      ?.load(FONTS[theme])
      .then(() => alive && w.draw())
      .catch(() => {})
    return () => {
      alive = false
      scene.remove(w.root)
      w.dispose()
      world.current = null
    }
  }, [scene, gl, pal, theme])

  const lastLift = useRef(-1)
  const lastW = useRef(-1)
  useFrame((state, dt) => {
    const S = g.current
    const w = world.current
    if (!w || !S) return
    w.update(S, dt, state.clock.elapsedTime, state.camera, state.size)
    const controls = state.controls as unknown as {
      autoRotate: boolean
      target: THREE.Vector3
    } | null
    if (controls) {
      controls.autoRotate = S.spin && S.mode !== 'attend'
      controls.target.y += ((S.mode === 'attend' ? 0.35 : 0) - controls.target.y) * Math.min(1, dt * 2)
    }
    // keep the constellation clear of the panels on wide screens
    const W = state.size.width
    const H = state.size.height
    const narrow = W < 700 || W < H
    const lift = narrow ? 0 : Math.round(H * 0.06)
    if (lastLift.current !== lift || lastW.current !== W) {
      lastLift.current = lift
      lastW.current = W
      const pc = state.camera as THREE.PerspectiveCamera
      if (lift) pc.setViewOffset(W, H, 0, lift, W, H)
      else pc.clearViewOffset()
      pc.position.setLength(narrow ? 17 : 12.5)
    }
  })
  return null
}

export default function GenesisScene({ g, pal, theme }: { g: RefObject<GenState>; pal: Palette; theme: LabTheme }) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 2.4, 12.3], fov: 40, near: 0.1, far: 200 }}
      gl={{ antialias: true }}
    >
      <color attach="background" args={[pal.bg]} />
      <fog attach="fog" args={[pal.fog, 16, 34]} />
      <Stage g={g} pal={pal} theme={theme} />
      <OrbitControls
        makeDefault
        enableZoom={false}
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        autoRotateSpeed={0.55}
        minPolarAngle={Math.PI * 0.28}
        maxPolarAngle={Math.PI * 0.68}
      />
    </Canvas>
  )
}
