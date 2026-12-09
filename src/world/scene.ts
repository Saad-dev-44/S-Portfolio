/**
 * The palace, assembled and driven. Built imperatively — React only hosts the
 * root group — so the per-frame walk never touches React state.
 *
 *   buildPalace(tier)      every mesh, material and light, once
 *   layoutPalace(p, rail)  fits the hall to the page (length, vitrines, room)
 *   tickPalace(p, ...)     one frame: camera on the rail, the gate opening,
 *                          recycled portals/dado/beams, lights handed forward
 */
import * as THREE from 'three'
import type { RootState } from '@react-three/fiber'
import { makePanelGeometry, makeSolid, makeTileMaterial, makeFrameParts, GAP } from '../zellige/panel3d'
import { openAt, zAt, Z_PASS, type Rail } from './rail'
import {
  bedDoors,
  beamMaterial,
  chairGeometry,
  CHUNK,
  DADO_H,
  dadoChunk,
  dust,
  gateWallGeometry,
  glowMaterial,
  HALF_W,
  HEIGHT,
  lanternGeometry,
  PANEL_SCALE,
  PANEL_Y,
  portalGeometry,
  PORTAL_STEP,
  starGeometry,
  tableGeometry,
} from './palace'
import { world, type Tier } from './state'

const FOLD: Record<string, number> = {
  zellige: 8,
  funnel: 6,
  loadlab: 10,
  splitmind: 5,
  copyforge: 7,
  leadradar: 9,
  thissite: 4,
  datariver: 12,
  redteam: 11,
  risk: 3,
}

const FIRST_PORTAL = -6
const LANTERN_Y = 7.55
const EYE = 2.35
const AMBER = new THREE.Color('#ffae5c')
const BLOOD = new THREE.Color('#ff3220')

/* ── procedural surfaces ─────────────────────────────────────────────────── */

function canvasTex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  draw(c.getContext('2d')!, size)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** Tadelakt: polished lime, mottled, never flat. */
function plasterTex() {
  return canvasTex(256, (g, s) => {
    g.fillStyle = '#e8e2d8'
    g.fillRect(0, 0, s, s)
    for (let i = 0; i < 1400; i++) {
      const x = Math.random() * s
      const y = Math.random() * s
      const r = 4 + Math.random() * 26
      const v = Math.random()
      g.fillStyle = v > 0.5 ? `rgba(255,250,240,${0.05 * Math.random()})` : `rgba(40,30,22,${0.07 * Math.random()})`
      g.beginPath()
      // draw the blob and its wrap-around twins so the texture tiles
      for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) g.ellipse(x + dx, y + dy, r, r * 0.6, v * 3, 0, 7)
      g.fill()
    }
  })
}

/** Black and smoke marble, 1.5 m slabs, hairline joints. */
export function floorTex() {
  return canvasTex(512, (g, s) => {
    const h = s / 2
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        g.fillStyle = (i + j) % 2 ? '#1b1a1c' : '#0c0c0d'
        g.fillRect(i * h, j * h, h, h)
        for (let k = 0; k < 40; k++) {
          g.strokeStyle = `rgba(200,190,175,${0.02 + Math.random() * 0.05})`
          g.lineWidth = Math.random() * 1.4
          g.beginPath()
          let x = i * h + Math.random() * h
          let y = j * h + Math.random() * h
          g.moveTo(x, y)
          for (let q = 0; q < 6; q++) {
            x += (Math.random() - 0.3) * 40
            y += (Math.random() - 0.5) * 30
            g.lineTo(Math.min(Math.max(x, i * h), i * h + h), Math.min(Math.max(y, j * h), j * h + h))
          }
          g.stroke()
        }
      }
    g.strokeStyle = 'rgba(0,0,0,0.9)'
    g.lineWidth = 3
    g.strokeRect(0, 0, h, h)
    g.strokeRect(h, h, h, h)
    g.strokeRect(h, 0, h, h)
    g.strokeRect(0, h, h, h)
  })
}

function plateTex(code: string, name: string) {
  const t = canvasTex(256, (g, s) => {
    g.fillStyle = '#121113'
    g.fillRect(0, 0, s, s)
    g.strokeStyle = '#a8843a'
    g.lineWidth = 4
    g.strokeRect(10, 10, s - 20, s - 20)
    g.fillStyle = '#f0452e'
    g.font = '600 34px ui-monospace, Menlo, monospace'
    g.textAlign = 'center'
    g.fillText(code, s / 2, 104)
    g.fillStyle = '#ece6da'
    g.font = '500 30px ui-sans-serif, system-ui, sans-serif'
    g.fillText(name, s / 2, 158, s - 40)
  })
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
  return t
}

/* ── the palace object ───────────────────────────────────────────────────── */

export type Palace = ReturnType<typeof buildPalace>

export function buildPalace(tier: Tier) {
  const high = tier === 'high'
  const root = new THREE.Group()
  const disposables: { dispose: () => void }[] = []
  const keep = <T extends { dispose: () => void }>(x: T) => (disposables.push(x), x)

  const plaster = keep(plasterTex())
  const wallMat = keep(
    new THREE.MeshStandardMaterial({ color: '#2a2420', map: plaster, roughness: 0.82, envMapIntensity: 0.25 }),
  )
  const darkMat = keep(new THREE.MeshStandardMaterial({ color: '#121012', map: plaster, roughness: 0.9 }))
  const brass = keep(
    new THREE.MeshStandardMaterial({ color: '#b8893f', metalness: 1, roughness: 0.32, envMapIntensity: 1.2 }),
  )
  const cedar = keep(new THREE.MeshStandardMaterial({ color: '#1d140d', roughness: 0.75 }))

  /* the gate: the panel, its wall, the doors of its bed */
  const solid = makeSolid()
  const uniforms = { intro: { value: 0 }, split: { value: 0 }, open: { value: 0 } }
  const tiles = keep(makePanelGeometry(solid))
  const tileMat = keep(makeTileMaterial(uniforms))
  const fp = makeFrameParts()
  keep(fp.frame)
  keep(fp.bed)
  const panel = new THREE.Group()
  panel.position.set(0, PANEL_Y, 0.05)
  panel.scale.setScalar(PANEL_SCALE)
  const tileMesh = new THREE.Mesh(tiles, tileMat)
  tileMesh.frustumCulled = false
  const frame = new THREE.Mesh(
    fp.frame,
    keep(
      new THREE.MeshPhysicalMaterial({
        color: '#d4a653',
        metalness: 1,
        roughness: 0.26,
        clearcoat: 0.5,
        clearcoatRoughness: 0.2,
        envMapIntensity: 1.8,
      }),
    ),
  )
  const doors = bedDoors()
  keep(doors.left)
  keep(doors.right)
  const bedMat = keep(new THREE.MeshStandardMaterial({ color: '#1a1815', roughness: 0.96 }))
  const doorL = new THREE.Mesh(doors.left, bedMat)
  const doorR = new THREE.Mesh(doors.right, bedMat)
  panel.add(doorL, doorR, tileMesh, frame)
  root.add(panel)
  const gateWall = new THREE.Mesh(keep(gateWallGeometry()), wallMat)
  root.add(gateWall)

  /* braziers flanking the gate */
  const lanternGeo = keep(lanternGeometry())
  const lanternMat = keep(
    new THREE.MeshStandardMaterial({
      color: '#8a6630',
      metalness: 1,
      roughness: 0.4,
      emissive: '#ff9440',
      emissiveIntensity: 0.55,
    }),
  )
  const braziers: THREE.PointLight[] = []
  for (const sx of [-1, 1]) {
    const g = new THREE.Group()
    g.position.set(sx * 4.4, 0, 2.2)
    const pole = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.035, 0.05, 2.6, 8)), brass)
    pole.position.y = 1.3
    const l = new THREE.Mesh(lanternGeo, lanternMat)
    l.scale.setScalar(1.25)
    l.position.y = 3.3
    const light = new THREE.PointLight('#ffa35a', 0, 14, 2)
    light.position.y = 3.3
    braziers.push(light)
    g.add(pole, l, light)
    root.add(g)
  }

  /* the visitor's lantern, carried by the pointer in front of the panel */
  const carry = new THREE.PointLight('#ffb067', 0, 12, 2)
  const bulb = new THREE.Mesh(
    keep(new THREE.SphereGeometry(0.07, 12, 10)),
    keep(new THREE.MeshBasicMaterial({ color: '#ffd7a3', toneMapped: false })),
  )
  root.add(carry, bulb)

  /* the hall: walls, ceiling, floor (floor is React's, for the reflector) */
  const unit = keep(new THREE.PlaneGeometry(1, 1))
  const wallL = new THREE.Mesh(unit, wallMat.clone())
  const wallR = new THREE.Mesh(unit, wallMat.clone())
  keep(wallL.material as THREE.Material)
  keep(wallR.material as THREE.Material)
  wallL.rotation.y = Math.PI / 2
  wallR.rotation.y = -Math.PI / 2
  const ceil = new THREE.Mesh(unit, darkMat)
  ceil.rotation.x = Math.PI / 2
  root.add(wallL, wallR, ceil)

  // brass rails capping the dado, skirting at the foot
  const railGeo = keep(new THREE.BoxGeometry(1, 0.06, 0.08))
  const rails = [-1, 1].map((sx) => {
    const m = new THREE.Mesh(railGeo, brass)
    m.position.set(sx * (HALF_W - 0.04), DADO_H + 0.18, 0)
    root.add(m)
    return m
  })
  rails.forEach((m) => (m.rotation.y = Math.PI / 2))

  /* dado: recycled chunks on both walls */
  const dadoGeo = keep(dadoChunk(high ? 'high' : 'low'))
  const dadoMat = keep(
    new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.2,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      envMapIntensity: 0.7,
    }),
  )
  const SLOTS = high ? 5 : 4
  const dado: THREE.Mesh[][] = [[], []]
  for (let i = 0; i < SLOTS; i++) {
    const l = new THREE.Mesh(dadoGeo, dadoMat)
    l.rotation.y = Math.PI / 2
    l.position.set(-HALF_W + 0.02, 0.18, 0)
    const r = new THREE.Mesh(dadoGeo, dadoMat)
    r.rotation.y = -Math.PI / 2
    r.position.set(HALF_W - 0.02, 0.18, 0)
    dado[0].push(l)
    dado[1].push(r)
    root.add(l, r)
  }

  /* portals, their brass trims, lanterns and chains, all instanced */
  const NP = high ? 9 : 7
  const pg = portalGeometry()
  keep(pg.body)
  keep(pg.trim)
  const portals = new THREE.InstancedMesh(pg.body, wallMat, NP)
  const trims = new THREE.InstancedMesh(pg.trim, brass, NP)
  const lanterns = new THREE.InstancedMesh(lanternGeo, lanternMat, NP)
  const chainGeo = keep(new THREE.CylinderGeometry(0.012, 0.012, 1, 5))
  const chains = new THREE.InstancedMesh(chainGeo, brass, NP)
  const quad = keep(new THREE.PlaneGeometry(1, 1))
  const glowMat = keep(glowMaterial('#ff9a4a'))
  const glows = new THREE.InstancedMesh(quad, glowMat, NP + 2)
  for (const m of [portals, trims, lanterns, chains, glows]) {
    m.frustumCulled = false
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    root.add(m)
  }

  /* ceiling beams */
  const NB = high ? 26 : 18
  const beams = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(HALF_W * 2, 0.34, 0.28)), cedar, NB)
  beams.frustumCulled = false
  beams.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  root.add(beams)

  /* the corridor's moving lights: handed from lantern to lantern */
  const NL = high ? 3 : 2
  const lamps: THREE.PointLight[] = []
  for (let i = 0; i < NL; i++) {
    const l = new THREE.PointLight('#ffae5c', 0, 22, 1.6)
    lamps.push(l)
    root.add(l)
  }

  /* dust */
  const d = dust(high ? 900 : 360)
  keep(d.geo)
  keep(d.mat)
  const motes = new THREE.Points(d.geo, d.mat)
  motes.frustumCulled = false
  root.add(motes)

  /* vitrines and the last room are laid out once the page is measured */
  const vitrines = new THREE.Group()
  const room = new THREE.Group()
  root.add(vitrines, room)

  return {
    tier,
    root,
    disposables,
    materials: { wallMat, darkMat, brass, cedar, lanternMat },
    plaster,
    lanternGeo,
    quad,
    gate: { panel, tileMesh, frame, doorL, doorR, wall: gateWall, braziers, uniforms, carry, bulb },
    stats: solid.stats,
    hall: { wallL, wallR, ceil, rails },
    dado,
    portals,
    trims,
    lanterns,
    chains,
    glows,
    beams,
    lamps,
    motes: { mesh: motes, mat: d.mat },
    vitrines,
    vitrineList: [] as { star: THREE.Mesh; z: number; id: string }[],
    room,
    roomParts: null as null | { spot: THREE.SpotLight; beam: THREE.Mesh; star: THREE.Mesh; lampBulb: THREE.Mesh },
    rail: null as Rail | null,
    nPortals: 0,
    redZ: NaN,
    cam: {
      z: 24,
      y: 4.4,
      travelled: 0,
      bob: 0,
      intro0: -1,
      epoch: -1,
      started: false,
      startAt: 0,
      split: 0,
      open: 0,
      center: 0.74,
      look: new THREE.Vector2(),
      lp: new THREE.Vector3(0, 4, 2.2),
      v: new THREE.Vector3(),
      viewW: 0,
      viewH: 0,
      viewC: 0,
    },
    tmp: { m: new THREE.Matrix4(), q: new THREE.Quaternion(), s: new THREE.Vector3(), p: new THREE.Vector3() },
    onStep: null as null | (() => void),
    scrim: null as null | HTMLElement,
  }
}

export function disposePalace(p: Palace) {
  clearGroup(p.vitrines)
  clearGroup(p.room)
  p.disposables.forEach((d) => d.dispose())
}

function clearGroup(g: THREE.Group) {
  g.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh) {
      m.geometry.dispose()
      const mat = m.material as THREE.Material & { map?: THREE.Texture | null }
      mat.map?.dispose()
      mat.dispose()
    }
  })
  g.clear()
}

/* ── layout: the page decides the length of the hall ────────────────────── */

export function layoutPalace(p: Palace, rail: Rail) {
  p.rail = rail
  const zEnd = rail.zRoom - 6
  const zBack = 44
  const len = zBack - zEnd
  const mid = (zBack + zEnd) / 2
  const { wallL, wallR, ceil, rails } = p.hall
  wallL.scale.set(len, HEIGHT, 1)
  wallL.position.set(-HALF_W, HEIGHT / 2, mid)
  wallR.scale.set(len, HEIGHT, 1)
  wallR.position.set(HALF_W, HEIGHT / 2, mid)
  for (const w of [wallL, wallR]) {
    const m = w.material as THREE.MeshStandardMaterial
    if (m.map) {
      m.map = m.map.clone()
      m.map.repeat.set(len / 7, HEIGHT / 7)
      m.map.needsUpdate = true
      p.disposables.push(m.map)
    }
  }
  ceil.scale.set(HALF_W * 2, len, 1)
  ceil.position.set(0, HEIGHT, mid)
  rails.forEach((r) => {
    r.scale.x = len
    r.position.z = mid
  })
  p.nPortals = Math.max(0, Math.floor((FIRST_PORTAL - (rail.zRoom + 9)) / PORTAL_STEP) + 1)

  /* vitrines: one per system, between two portals, alternating sides */
  clearGroup(p.vitrines)
  p.vitrineList = []
  const used = new Map<number, number>()
  const plinthGeo = new THREE.BoxGeometry(0.9, 1.05, 0.9)
  const caseGeo = new THREE.BoxGeometry(0.84, 0.86, 0.84)
  const stone = new THREE.MeshStandardMaterial({ color: '#0e0d0f', roughness: 0.42, envMapIntensity: 0.6 })
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.1,
    roughness: 0.02,
    metalness: 0,
    clearcoat: 1,
    envMapIntensity: 2.2,
    depthWrite: false,
  })
  p.redZ = NaN
  rail.systems.forEach((s, i) => {
    const k = Math.max(0, Math.round((FIRST_PORTAL - PORTAL_STEP / 2 - s.z) / PORTAL_STEP))
    const n = used.get(k) ?? 0
    used.set(k, n + 1)
    const z = FIRST_PORTAL - PORTAL_STEP / 2 - k * PORTAL_STEP + (n ? 1.6 : 0)
    const side = (i + n) % 2 ? 1 : -1
    const x = side * (HALF_W - 1.35)
    const key = s.id.replace(/^sys-/, '')
    const fold = FOLD[key] ?? 8
    const red = key === 'redteam'
    if (red) p.redZ = z
    const g = new THREE.Group()
    g.position.set(x, 0, z)
    const plinth = new THREE.Mesh(plinthGeo.clone(), stone.clone())
    plinth.position.y = 0.525
    const cs = new THREE.Mesh(caseGeo.clone(), glass.clone())
    cs.position.y = 1.48
    const star = new THREE.Mesh(
      starGeometry(fold),
      new THREE.MeshStandardMaterial({
        color: red ? '#8f2116' : '#b8913f',
        metalness: 0.9,
        roughness: 0.3,
        emissive: red ? '#ff2a14' : '#ff9a3a',
        emissiveIntensity: red ? 0.9 : 0.28,
      }),
    )
    star.position.y = 1.48
    star.scale.setScalar(0.95)
    const [code, ...rest] = s.label.split(' — ')
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.5),
      new THREE.MeshStandardMaterial({ map: plateTex(code, rest.join(' — ') || code), roughness: 0.5 }),
    )
    // the plate faces the aisle
    plate.position.set(-side * 0.452, 0.62, 0)
    plate.rotation.y = -side * (Math.PI / 2)
    g.add(plinth, cs, star, plate)
    p.vitrines.add(g)
    p.vitrineList.push({ star, z, id: s.id })
  })
  ;[plinthGeo, caseGeo, stone, glass].forEach((x) => x.dispose())

  /* the last room */
  clearGroup(p.room)
  const R = p.room
  R.position.set(0, 0, rail.zRoom)
  const wood = new THREE.MeshStandardMaterial({ color: '#2a1b12', roughness: 0.55, envMapIntensity: 0.5 })
  const table = new THREE.Mesh(tableGeometry(), wood)
  const chairFar = new THREE.Mesh(chairGeometry(), wood.clone())
  chairFar.position.set(0, 0, -1.05)
  const chairNear = new THREE.Mesh(chairGeometry(), wood.clone())
  chairNear.position.set(0.35, 0, 1.55)
  chairNear.rotation.y = Math.PI + 0.35
  const folder = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.025, 0.33),
    new THREE.MeshStandardMaterial({ color: '#d8cfbd', roughness: 0.8 }),
  )
  folder.position.set(0.12, 0.83, 0.18)
  folder.rotation.y = -0.18
  const tab = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.028, 0.04),
    new THREE.MeshStandardMaterial({ color: '#c0281a', roughness: 0.6 }),
  )
  tab.position.set(0.3, 0.832, 0.0)
  tab.rotation.y = -0.18
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.15, 8), p.materials.brass.clone())
  pen.rotation.z = Math.PI / 2
  pen.rotation.y = 0.5
  pen.position.set(-0.32, 0.825, 0.22)
  const endWall = new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2, HEIGHT, 0.5), p.materials.darkMat.clone())
  endWall.position.set(0, HEIGHT / 2, -5.2)
  const star = new THREE.Mesh(
    starGeometry(8),
    new THREE.MeshStandardMaterial({
      color: '#1a0504',
      emissive: '#b3140a',
      emissiveIntensity: 1,
      roughness: 0.5,
      metalness: 0.3,
    }),
  )
  star.scale.setScalar(5.2)
  star.position.set(0, 5.4, -4.9)
  // the lamp: shade, bulb, a cone of light you can see in the dust
  const shade = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 0.34, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: '#0c0c0d', metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide }),
  )
  shade.position.set(0, 3.4, 0)
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, HEIGHT - 3.6, 5), wood.clone())
  cord.position.set(0, 3.6 + (HEIGHT - 3.6) / 2, 0)
  const lampBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 12, 10),
    new THREE.MeshBasicMaterial({ color: '#fff1da', toneMapped: false }),
  )
  lampBulb.position.set(0, 3.27, 0)
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 1.9, 3.25, 32, 1, true), beamMaterial())
  // uv.y runs bottom → top on a cylinder: the material fades it toward the bulb
  beam.position.set(0, 3.27 - 3.25 / 2, 0)
  const spot = new THREE.SpotLight('#ffe6c4', 0, 9, 0.62, 0.55, 1.4)
  spot.position.set(0, 3.3, 0)
  spot.target.position.set(0, 0, 0)
  R.add(table, chairFar, chairNear, folder, tab, pen, endWall, star, shade, cord, lampBulb, beam, spot, spot.target)
  p.roomParts = { spot, beam, star, lampBulb }
  return p
}

/* ── one frame ───────────────────────────────────────────────────────────── */

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const damp = (k: number, dt: number) => 1 - Math.exp(-k * dt)

export function tickPalace(p: Palace, state: RootState, dtRaw: number) {
  const rail = p.rail
  if (!rail) return
  const dt = Math.min(dtRaw, 0.1)
  const now = state.clock.elapsedTime
  const cam = state.camera as THREE.PerspectiveCamera
  const c = p.cam
  const y = scrollY

  /* the walk */
  if (world.started && !c.started) {
    c.started = true
    c.startAt = now
  }
  const entry = c.started ? 1 - smooth(0, 2.8, now - c.startAt) : 1
  const open = smooth(0.06, 0.58, openAt(rail, y))
  c.open += (open - c.open) * damp(6, dt)
  const s = c.split * c.split * (3 - 2 * c.split)
  const zTarget = zAt(rail, y) + entry * 9 + s * 5 * (1 - c.open)
  const z0 = c.z
  c.z += (zTarget - c.z) * damp(4.2, dt)
  const dz = Math.abs(c.z - z0)
  c.travelled += dz
  const speed = dz / Math.max(dt, 1e-3)
  c.bob += dz * 2.1
  const zc = rail.zContact
  const roomT = smooth(zc, rail.zRoom + 7.5, c.z)
  const heroT = smooth(Z_PASS + 8, Z_PASS, c.z)
  const eye = 4.4 + (EYE - 4.4) * heroT + roomT * 0.5
  c.y += (eye - c.y) * damp(5, dt)

  const pt = world.pointer
  const lx = pt.active ? pt.x : Math.sin(now * 0.13) * 0.3
  const ly = pt.active ? pt.y : Math.cos(now * 0.11) * 0.2
  c.look.x += (lx - c.look.x) * damp(2.5, dt)
  c.look.y += (ly - c.look.y) * damp(2.5, dt)
  const bobAmp = Math.min(1, speed / 7) * 0.05
  cam.position.set(c.look.x * 0.35 * (1 - heroT * 0.5), c.y + Math.sin(c.bob) * bobAmp, c.z)
  cam.rotation.order = 'YXZ'
  cam.rotation.y = -c.look.x * 0.07
  cam.rotation.x = c.look.y * 0.04 + 0.035 * (1 - heroT) - roomT * 0.07 + Math.abs(Math.cos(c.bob)) * bobAmp * 0.1
  cam.rotation.z = 0

  /* where the vanishing point sits: right of the copy on wide screens */
  const W = state.size.width
  const H = state.size.height
  const wide = W >= 900
  const centre = wide ? 0.74 - 0.12 * heroT : 0.5
  c.center += (centre - c.center) * damp(3, dt)
  const cq = Math.round(c.center * 200) / 200
  if (c.viewW !== W || c.viewH !== H || c.viewC !== cq) {
    c.viewW = W
    c.viewH = H
    c.viewC = cq
    // render the left (or right) part of a wider frame, so its centre lands at cq·W
    const full = 2 * Math.max(cq, 1 - cq) * W
    if (Math.abs(cq - 0.5) < 0.004) cam.clearViewOffset()
    else if (cq > 0.5) cam.setViewOffset(full, H, 0, 0, W, H)
    else cam.setViewOffset(full, H, full - W, 0, W, H)
    cam.updateProjectionMatrix()
  }

  world.camZ = c.z
  world.progress = rail.docH > rail.vh ? y / (rail.docH - rail.vh) : 0

  stepGate(p, now, dt)
  stepHall(p, now)
  stepRoom(p, now, roomT)

  if (p.scrim) p.scrim.style.setProperty('--veil', (0.18 * heroT + 0.12 * (1 - roomT) * heroT).toFixed(3))
  p.onStep?.()
}

function stepGate(p: Palace, now: number, dt: number) {
  const g = p.gate
  const c = p.cam
  const u = g.uniforms

  // the pieces fly in when the gate lifts, and again on every re-lay
  if (c.epoch !== world.epoch || !c.started) {
    c.epoch = world.epoch
    c.intro0 = now
  }
  u.intro.value = c.started ? Math.min(1, (now - c.intro0) / 3.2) : 0
  const target = world.mode === 'exploded' ? 1 : 0
  c.split += (target - c.split) * damp(3.2, dt)
  // in the hall the layers part less than on the drawing board: the camera is standing right there
  u.split.value = c.split * 0.55
  u.open.value = c.open
  const s = c.split * c.split * (3 - 2 * c.split)
  const o = c.open
  const face = 1 - o

  // exploded: the panel turns so the layers read as a stack
  g.panel.rotation.y = -0.68 * s * face
  g.panel.rotation.x = -0.1 * s * face
  g.panel.position.x = 0.8 * s * face
  g.frame.position.z = c.split * 0.55 * 4 * GAP
  g.frame.position.y = o * o * 26
  g.doorL.position.x = -o * 9
  g.doorR.position.x = o * 9
  g.panel.visible = c.z > -8

  const passed = smooth(2, -6, c.z)
  g.braziers.forEach((b, i) => {
    b.intensity = 14 * (1 - passed) * (0.92 + Math.sin(now * (8.3 + i) + i * 3) * 0.04 + Math.sin(now * 13.1) * 0.04)
  })

  // the carried lantern: unproject the pointer onto the plane just in front of the panel
  const pt = world.pointer
  const want = pt.active ? 1 : 0
  const lp = c.lp
  const tx = pt.active ? pt.x * 4.2 : Math.sin(now * 0.31) * 2.4
  const ty = pt.active ? 5 + pt.y * 4.4 : 5.6 + Math.sin(now * 0.47 + 1) * 2.2
  lp.x += (tx - lp.x) * damp(5, dt)
  lp.y += (ty - lp.y) * damp(5, dt)
  lp.z = 2.4 + s * 6 + Math.sin(now * 1.7) * 0.06
  g.carry.position.copy(lp)
  g.bulb.position.copy(lp)
  const fade = (1 - o) * (0.65 + 0.35 * want)
  g.carry.intensity = 16 * fade * (0.94 + Math.sin(now * 9.1) * 0.03 + Math.sin(now * 13.7) * 0.03)
  g.bulb.visible = fade > 0.02
}

function stepHall(p: Palace, now: number) {
  const c = p.cam
  const { m, q, s, p: v } = p.tmp
  const n = p.nPortals

  /* portals window: from just behind the camera, forward */
  const k0 = Math.max(0, Math.ceil((FIRST_PORTAL - (c.z + 12)) / PORTAL_STEP))
  const NP = p.portals.instanceMatrix.count
  let cnt = 0
  q.identity()
  for (let i = 0; i < NP; i++) {
    const k = k0 + i
    if (k >= n) break
    const z = FIRST_PORTAL - k * PORTAL_STEP
    s.set(1, 1, 1)
    v.set(0, 0, z)
    m.compose(v, q, s)
    p.portals.setMatrixAt(cnt, m)
    p.trims.setMatrixAt(cnt, m)
    const sway = Math.sin(now * 0.6 + k) * 0.015
    v.set(sway, LANTERN_Y, z)
    p.lanterns.setMatrixAt(cnt, m.compose(v, q, s))
    const top = 8.9
    v.set(sway * 0.5, (top + LANTERN_Y + 0.64) / 2, z)
    s.set(1, top - (LANTERN_Y + 0.64), 1)
    p.chains.setMatrixAt(cnt, m.compose(v, q, s))
    s.set(1, 1, 1)
    v.set(sway, LANTERN_Y, z)
    p.glows.setMatrixAt(cnt, m.compose(v, q, s))
    cnt++
  }
  p.portals.count = p.trims.count = p.lanterns.count = p.chains.count = cnt
  // the braziers' glows ride along in the same batch
  for (const b of p.gate.braziers) {
    b.getWorldPosition(v)
    p.glows.setMatrixAt(cnt++, m.compose(v, q, s))
  }
  p.glows.count = cnt
  for (const im of [p.portals, p.trims, p.lanterns, p.chains, p.glows]) im.instanceMatrix.needsUpdate = true

  /* the corridor lights: three slots, each faded by distance, so the hand-over never pops */
  const red = Number.isNaN(p.redZ) ? 0 : 1 - smooth(4, 16, Math.abs(c.z - 6 - p.redZ))
  const kL = Math.max(0, Math.ceil((FIRST_PORTAL - (c.z + 3)) / PORTAL_STEP))
  p.lamps.forEach((l, j) => {
    const k = kL + j
    const z = FIRST_PORTAL - k * PORTAL_STEP
    const d = c.z - z
    const w = k < n ? smooth(-3, 0, d) * (1 - smooth(15, 24, d)) : 0
    l.position.set(0, LANTERN_Y - 0.1, z)
    l.intensity = 38 * w * (0.95 + Math.sin(now * 7.3 + k * 1.7) * 0.03 + Math.sin(now * 11.9 + k) * 0.02)
    l.color.copy(AMBER).lerp(BLOOD, red)
  })
  ;(p.glows.material as THREE.ShaderMaterial).uniforms.uColor.value.copy(AMBER).lerp(BLOOD, red * 0.8)
  p.materials.lanternMat.emissive.copy(AMBER).lerp(BLOOD, red)

  /* dado chunks and beams follow the walker */
  const base = Math.ceil((c.z + 14) / CHUNK) * CHUNK
  for (let side = 0; side < 2; side++) {
    p.dado[side].forEach((mesh, i) => {
      const z0 = base - i * CHUNK
      mesh.position.z = side === 0 ? z0 : z0 - CHUNK
    })
  }
  const bz = Math.ceil((c.z + 6) / 3) * 3
  for (let i = 0; i < p.beams.instanceMatrix.count; i++) {
    v.set(0, HEIGHT - 0.17, bz - i * 3)
    p.beams.setMatrixAt(i, m.compose(v, q, s))
  }
  p.beams.instanceMatrix.needsUpdate = true

  const dm = p.motes.mat
  dm.uniforms.uCam.value = c.z
  dm.uniforms.uTime.value = now

  for (const vt of p.vitrineList) {
    vt.star.rotation.y = now * 0.5 + vt.z
    vt.star.rotation.x = Math.sin(now * 0.4 + vt.z) * 0.25
  }
}

function stepRoom(p: Palace, now: number, roomT: number) {
  const r = p.roomParts
  if (!r) return
  const near = smooth(30, 8, p.cam.z - (p.rail?.zRoom ?? 0))
  const flick = 0.97 + Math.sin(now * 31) * 0.015 + (Math.sin(now * 3.1) > 0.995 ? -0.4 : 0)
  r.spot.intensity = 60 * near * flick
  ;(r.beam.material as THREE.ShaderMaterial).uniforms.uI.value = near * flick
  r.lampBulb.visible = near > 0.01
  const sm = r.star.material as THREE.MeshStandardMaterial
  sm.emissiveIntensity = (0.45 + roomT * 0.5) * (0.9 + Math.sin(now * 0.8) * 0.1)
}

export function setDustPx(p: Palace, px: number) {
  p.motes.mat.uniforms.uPx.value = px
}

export function attachScrim(p: Palace, el: HTMLElement | null) {
  p.scrim = el
}

export function fitRepeat(t: THREE.Texture, x: number, y: number) {
  t.repeat.set(x, y)
  t.needsUpdate = true
}
