'use client'
/**
 * A pop-up book on a desk, under a lamp. Stiff board leaves turn with the
 * scroll; every spread raises a paper diorama of one piece of work.
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import { WORK } from '@/content/work'
import { offers, profile } from '@/content/profile'

export class BookState {
  /** Scroll position in chapters (0 = closed cover). */
  target = 0
  cur = 0
  reduced = false
}

const PW = 3
const PD = 4
const T = 0.035
export const LEAVES = 6
const PAPER = '#f3ead8'
const INK = '#221d17'
const RED = '#c23a22'
const CLOTH = '#1f2b3b'
const GOLD = '#c9a25a'

/* ── printed pages ───────────────────────────────────────────────────────── */

function paper(g: CanvasRenderingContext2D, w: number, h: number, seed: number) {
  g.fillStyle = PAPER
  g.fillRect(0, 0, w, h)
  // fibres and tooth
  let s = seed * 9301 + 49297
  const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(80,60,30,${0.025 + rnd() * 0.035})`
    g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1)
  }
  const v = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.75)
  v.addColorStop(0, 'rgba(0,0,0,0)')
  v.addColorStop(1, 'rgba(90,60,20,0.12)')
  g.fillStyle = v
  g.fillRect(0, 0, w, h)
}

function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lh: number) {
  const words = text.split(' ')
  let line = ''
  for (const w of words) {
    const t = line ? `${line} ${w}` : w
    if (g.measureText(t).width > max && line) {
      g.fillText(line, x, y)
      line = w
      y += lh
    } else line = t
  }
  if (line) g.fillText(line, x, y)
  return y + lh
}

const SERIF = `'Instrument Serif', Georgia, serif`
const SANS = `'Geist Variable', system-ui, sans-serif`
const MONO = `'Geist Mono Variable', ui-monospace, monospace`

type Face = { kind: 'cover' } | { kind: 'left'; ch: number } | { kind: 'right'; ch: number } | { kind: 'blank' }

function drawFace(cv: HTMLCanvasElement, f: Face, n: number) {
  const W = cv.width
  const H = cv.height
  const g = cv.getContext('2d')!
  if (f.kind === 'cover') {
    g.fillStyle = CLOTH
    g.fillRect(0, 0, W, H)
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`
      g.fillRect(Math.random() * W, Math.random() * H, 2, 1)
    }
    g.strokeStyle = GOLD
    g.lineWidth = 3
    g.strokeRect(60, 60, W - 120, H - 120)
    g.lineWidth = 1
    g.strokeRect(76, 76, W - 152, H - 152)
    g.fillStyle = GOLD
    g.textAlign = 'center'
    g.font = `500 26px ${MONO}`
    g.fillText('A POP-UP BOOK OF WORKING SYSTEMS', W / 2, 200)
    g.font = `italic 190px ${SERIF}`
    g.fillText('the', W / 2, 520)
    g.fillText('expert', W / 2, 700)
    g.font = `400 54px ${SERIF}`
    g.fillText(profile.name, W / 2, 900)
    g.font = `500 24px ${MONO}`
    g.fillText('ARCHITECTURE · AI · MARKETS · PRICING', W / 2, H - 150)
    return
  }
  paper(g, W, H, n + 1)
  g.fillStyle = INK
  g.textAlign = 'left'
  const m = 90
  if (f.kind === 'blank') return
  const folio = (s: string) => {
    g.font = `500 22px ${MONO}`
    g.fillStyle = 'rgba(34,29,23,0.55)'
    g.textAlign = f.kind === 'left' ? 'left' : 'right'
    g.fillText(s, f.kind === 'left' ? m : W - m, H - 70)
    g.textAlign = 'left'
    g.fillStyle = INK
  }
  if (f.ch <= 4) {
    const w = WORK[f.ch - 1]
    if (f.kind === 'left') {
      g.font = `500 24px ${MONO}`
      g.fillStyle = RED
      g.fillText(`CHAPTER ${w.n} · ${w.discipline.toUpperCase()}`, m, 150)
      g.fillStyle = INK
      g.font = `400 132px ${SERIF}`
      g.fillText(w.name, m - 6, 300)
      g.font = `italic 46px ${SERIF}`
      const y = wrap(g, w.claim, m, 390, W - 2 * m, 54)
      g.strokeStyle = 'rgba(34,29,23,0.3)'
      g.beginPath()
      g.moveTo(m, y)
      g.lineTo(W - m, y)
      g.stroke()
      folio(String(f.ch * 2))
    } else {
      g.font = `500 24px ${MONO}`
      g.fillStyle = 'rgba(34,29,23,0.6)'
      g.fillText('MEASURED IN THE LAB', m, 150)
      let y = 250
      for (const p of w.proof) {
        g.fillStyle = INK
        g.font = `400 76px ${SERIF}`
        g.fillText(p.v, m, y)
        g.font = `400 24px ${SANS}`
        g.fillStyle = 'rgba(34,29,23,0.7)'
        g.fillText(p.k, m + 300, y - 8)
        y += 105
      }
      folio(String(f.ch * 2 + 1))
    }
    return
  }
  if (f.ch === 5) {
    if (f.kind === 'left') {
      g.font = `500 24px ${MONO}`
      g.fillStyle = RED
      g.fillText('CHAPTER 05 · TERMS', m, 150)
      g.fillStyle = INK
      g.font = `400 120px ${SERIF}`
      g.fillText('Work with me', m - 6, 290)
      g.font = `400 29px ${SANS}`
      g.fillStyle = 'rgba(34,29,23,0.82)'
      wrap(
        g,
        'One person who draws the system, builds it, and sells what it makes. Three ways to start, priced up front.',
        m,
        380,
        W - 2 * m,
        44,
      )
      folio('10')
    } else {
      let y = 200
      for (const o of offers) {
        g.fillStyle = INK
        g.font = `400 70px ${SERIF}`
        g.fillText(o.price, m, y)
        g.font = `500 22px ${MONO}`
        g.fillStyle = 'rgba(34,29,23,0.6)'
        g.fillText(`${o.name.toUpperCase()} · ${o.cadence.toUpperCase()}`, m, y + 40)
        y += 260
      }
      folio('11')
    }
    return
  }
  // chapter 6: the letter
  if (f.kind === 'left') {
    g.font = `500 24px ${MONO}`
    g.fillStyle = RED
    g.fillText('CHAPTER 06 · CORRESPONDENCE', m, 150)
    g.fillStyle = INK
    g.font = `400 120px ${SERIF}`
    g.fillText('Write to me', m - 6, 290)
    g.font = `italic 40px ${SERIF}`
    wrap(g, 'I answer every letter myself, usually the same day.', m, 380, W - 2 * m, 50)
    folio('12')
  } else {
    g.font = `500 24px ${MONO}`
    g.fillStyle = 'rgba(34,29,23,0.6)'
    g.fillText('THE END', W / 2 - 50, H / 2)
  }
}

/* ── the pop-ups ─────────────────────────────────────────────────────────── */

const mat = (c: string, opts: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0, ...opts })

/** A piece that lies flat on the page and stands up as the spread opens. */
function hinge(obj: THREE.Object3D, x: number, z: number, delay = 0) {
  const g = new THREE.Group()
  g.position.set(x, T * 0.5, z)
  g.add(obj)
  g.userData.delay = delay
  return g
}

function letterCard(ch: string, red: boolean) {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 128
  const g = cv.getContext('2d')!
  g.fillStyle = red ? RED : PAPER
  g.fillRect(0, 0, 128, 128)
  g.fillStyle = red ? PAPER : INK
  g.font = `400 104px ${SERIF}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(ch, 64, 70)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.012), [
    mat(PAPER),
    mat(PAPER),
    mat(PAPER),
    mat(PAPER),
    new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }),
  ])
  m.position.y = 0.21
  m.castShadow = true
  return m
}

function person(c: string) {
  const g = new THREE.Group()
  const m = mat(c)
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.32, 10), m)
  body.position.y = 0.16
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), m)
  head.position.y = 0.38
  body.castShadow = head.castShadow = true
  g.add(body, head)
  return g
}

function buildPopups(): THREE.Group[] {
  const spreads: THREE.Group[] = []
  const paperM = mat(PAPER)
  const inkM = mat(INK)
  const redM = mat(RED)
  // 1 · Simulacra: five machines in a ring, one of them crowned, and the wall of universes behind
  {
    const s = new THREE.Group()
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.7, 20), i === 1 ? redM : paperM)
      p.position.y = 0.35
      p.castShadow = true
      s.add(hinge(p, Math.cos(a) * 1.35, Math.sin(a) * 0.55 + 0.95, i * 0.05))
    }
    const wall = new THREE.Group()
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 9; c++) {
        const t = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.16, 0.02),
          r === 1 && c === 6 ? redM : c % 3 ? paperM : mat('#e3d8c2'),
        )
        t.position.set(-1.6 + c * 0.2, 0.2 + r * 0.2, 0)
        t.castShadow = true
        wall.add(t)
      }
    s.add(hinge(wall, 0.8, 0.05, 0.15))
    spreads.push(s)
  }
  // 2 · Genesis: letters standing in its memory, vowels in red
  {
    const s = new THREE.Group()
    const ls = 'theaxpoirsnu.'.split('')
    ls.forEach((ch, i) => {
      const a = i * 2.4
      const r = 0.4 + (i % 4) * 0.42
      const card = letterCard(ch, 'aeiou'.includes(ch))
      const h = hinge(card, Math.cos(a) * r * 1.3, Math.sin(a) * r * 0.5 + 0.85, i * 0.03)
      h.rotation.y = Math.sin(a * 3) * 0.35
      s.add(h)
    })
    spreads.push(s)
  }
  // 3 · Fault Lines: a folded ridge of liquidity, and the red thread of a price falling through it
  {
    const s = new THREE.Group()
    const ridge = new THREE.Group()
    for (let i = 0; i < 14; i++) {
      const h = 0.25 + Math.abs(Math.sin(i * 1.7)) * 0.5 + (i > 8 ? -0.12 * (i - 8) : 0)
      const fold = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, Math.max(0.08, h), 0.012),
        i % 2 ? paperM : mat('#e8dcc4'),
      )
      fold.position.set(-2.3 + i * 0.36, Math.max(0.08, h) / 2, 0)
      fold.rotation.y = i % 2 ? 0.35 : -0.35
      fold.castShadow = true
      ridge.add(fold)
    }
    s.add(hinge(ridge, 0, 0.35))
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 40; i++) {
      const x = -2.3 + i * 0.12
      const y = 0.95 + Math.sin(i * 0.8) * 0.06 - (i > 26 ? (i - 26) * 0.055 : 0)
      pts.push(new THREE.Vector3(x, y, 0))
    }
    const thread = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.018, 6), redM)
    thread.castShadow = true
    s.add(hinge(thread, 0, 0.95, 0.1))
    spreads.push(s)
  }
  // 4 · The Crowd: three plans, a door, and the people choosing
  {
    const s = new THREE.Group()
    const hs = [0.35, 0.75, 0.45]
    hs.forEach((h, i) => {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, h, 28), i === 1 ? redM : paperM)
      pod.position.y = h / 2
      pod.castShadow = true
      s.add(hinge(pod, -0.6 + i * 1.1, 0.25, i * 0.05))
    })
    const door = new THREE.Group()
    for (const x of [-0.25, 0.25]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.85, 0.05), inkM)
      post.position.set(x, 0.42, 0)
      door.add(post)
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.05), inkM)
    top.position.y = 0.85
    door.add(top)
    s.add(hinge(door, -2.1, 0.7))
    for (let i = 0; i < 16; i++) {
      const p = person(i % 5 === 0 ? RED : i % 2 ? INK : '#7c7262')
      s.add(hinge(p, -1.5 + (i % 8) * 0.42 + (i > 7 ? 0.2 : 0), 1.05 + Math.floor(i / 8) * 0.45, 0.1 + i * 0.01))
    }
    spreads.push(s)
  }
  // 5 · Terms: three price cards in a fan
  {
    const s = new THREE.Group()
    offers.forEach((o, i) => {
      const cv = document.createElement('canvas')
      cv.width = 300
      cv.height = 420
      const g = cv.getContext('2d')!
      paper(g, 300, 420, i + 40)
      g.fillStyle = o.featured ? RED : INK
      g.fillRect(0, 0, 300, 10)
      g.fillStyle = INK
      g.textAlign = 'center'
      g.font = `500 18px ${MONO}`
      g.fillText(o.name.toUpperCase(), 150, 70)
      g.font = `400 72px ${SERIF}`
      g.fillText(o.price, 150, 200)
      g.font = `400 20px ${SANS}`
      g.fillText(o.cadence, 150, 240)
      const t = new THREE.CanvasTexture(cv)
      t.colorSpace = THREE.SRGBColorSpace
      const card = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.26, 0.015), [
        mat(PAPER),
        mat(PAPER),
        mat(PAPER),
        mat(PAPER),
        new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }),
        mat(PAPER),
      ])
      card.position.y = 0.63
      card.castShadow = true
      const h = hinge(card, -1.1 + i * 1.1, 0.75 + Math.abs(i - 1) * 0.3, i * 0.08)
      h.rotation.y = (1 - i) * 0.28
      s.add(h)
    })
    spreads.push(s)
  }
  // 6 · The letter, sealed in red wax
  {
    const s = new THREE.Group()
    const env = new THREE.Group()
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 0.02), mat('#efe3c9'))
    body.position.y = 0.7
    body.castShadow = true
    const flap = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.022, 3, 1), mat('#e6d7b8'))
    flap.rotation.x = Math.PI / 2
    flap.rotation.y = Math.PI / 2
    flap.scale.set(1.4, 1, 0.55)
    flap.position.set(0, 1.12, 0.02)
    const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.06, 32), mat(RED, { roughness: 0.4 }))
    seal.rotation.x = Math.PI / 2
    seal.position.set(0, 0.85, 0.05)
    seal.castShadow = true
    env.add(body, flap, seal)
    s.add(hinge(env, 0, 0.8))
    spreads.push(s)
  }
  return spreads
}

/* ── the world ───────────────────────────────────────────────────────────── */

class World {
  root = new THREE.Group()
  book = new THREE.Group()
  leaves: THREE.Group[] = []
  popups: THREE.Group[] = []
  textures: THREE.Texture[] = []
  faces: { cv: HTMLCanvasElement; f: Face; n: number; t: THREE.CanvasTexture }[] = []
  steam: THREE.Mesh[] = []

  constructor() {
    // the desk
    const wood = document.createElement('canvas')
    wood.width = 1024
    wood.height = 1024
    const g = wood.getContext('2d')!
    g.fillStyle = '#4a2f1d'
    g.fillRect(0, 0, 1024, 1024)
    for (let i = 0; i < 260; i++) {
      const y = Math.random() * 1024
      g.strokeStyle = `rgba(${20 + Math.random() * 40},${10 + Math.random() * 20},5,${0.15 + Math.random() * 0.25})`
      g.lineWidth = 1 + Math.random() * 3
      g.beginPath()
      g.moveTo(0, y)
      for (let x = 0; x <= 1024; x += 64) g.lineTo(x, y + Math.sin(x * 0.01 + i) * 6)
      g.stroke()
    }
    const wt = new THREE.CanvasTexture(wood)
    wt.colorSpace = THREE.SRGBColorSpace
    wt.wrapS = wt.wrapT = THREE.RepeatWrapping
    wt.repeat.set(2, 2)
    this.textures.push(wt)
    const desk = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshStandardMaterial({ map: wt, roughness: 0.55 }),
    )
    desk.rotation.x = -Math.PI / 2
    desk.receiveShadow = true
    this.root.add(desk)

    // the book: a base board on the right, six leaves that turn to the left
    const faceTex = (f: Face, n: number) => {
      const cv = document.createElement('canvas')
      cv.width = 900
      cv.height = 1200
      drawFace(cv, f, n)
      const t = new THREE.CanvasTexture(cv)
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 8
      this.faces.push({ cv, f, n, t })
      return t
    }
    const edge = mat('#e9dfca')
    const cloth = mat(CLOTH, { roughness: 0.7 })
    const base = new THREE.Mesh(new THREE.BoxGeometry(PW, T * 2, PD), [
      cloth,
      cloth,
      new THREE.MeshStandardMaterial({ map: faceTex({ kind: 'blank' }, 13), roughness: 0.95 }),
      cloth,
      cloth,
      cloth,
    ])
    base.position.set(PW / 2, T, 0)
    base.receiveShadow = true
    base.castShadow = true
    // the right page of the last spread lives on the base
    const last = new THREE.Mesh(
      new THREE.PlaneGeometry(PW * 0.97, PD * 0.97),
      new THREE.MeshStandardMaterial({ map: faceTex({ kind: 'right', ch: 6 }, 13), roughness: 0.95 }),
    )
    last.rotation.x = -Math.PI / 2
    last.position.set(PW / 2, T * 2 + 0.001, 0)
    last.receiveShadow = true
    this.book.add(base, last)
    for (let i = 0; i < LEAVES; i++) {
      const front: Face = i === 0 ? { kind: 'cover' } : { kind: 'right', ch: i }
      const back: Face = { kind: 'left', ch: i + 1 }
      const isCover = i === 0
      const top = new THREE.MeshStandardMaterial({ map: faceTex(front, i * 2), roughness: isCover ? 0.7 : 0.95 })
      const bt = faceTex(back, i * 2 + 1)
      // the underside of a leaf is read after it has turned over
      bt.center.set(0.5, 0.5)
      bt.rotation = Math.PI
      const bottom = new THREE.MeshStandardMaterial({ map: bt, roughness: 0.95 })
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(PW, T, PD), [
        isCover ? cloth : edge,
        isCover ? cloth : edge,
        top,
        bottom,
        isCover ? cloth : edge,
        isCover ? cloth : edge,
      ])
      leaf.position.x = PW / 2
      leaf.castShadow = true
      leaf.receiveShadow = true
      const pivot = new THREE.Group()
      pivot.add(leaf)
      this.leaves.push(pivot)
      this.book.add(pivot)
    }
    // the spine
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, PD, 16, 1, false, Math.PI, Math.PI), cloth)
    spine.rotation.x = Math.PI / 2
    spine.position.y = 0.09
    this.book.add(spine)

    this.popups = buildPopups()
    for (const p of this.popups) this.book.add(p)
    this.book.rotation.y = -0.06
    this.root.add(this.book)

    // a glass of mint tea, because it is Casablanca
    const prof: THREE.Vector2[] = []
    for (let i = 0; i <= 20; i++) {
      const t = i / 20
      prof.push(new THREE.Vector2(0.2 + t * 0.06 + Math.pow(t, 3) * 0.05, t * 0.82))
    }
    const glass = new THREE.Mesh(
      new THREE.LatheGeometry(prof, 40),
      new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        roughness: 0.05,
        transmission: 0.92,
        thickness: 0.05,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      }),
    )
    const tea = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.2, 0.55, 32),
      new THREE.MeshStandardMaterial({ color: '#8a3f0f', roughness: 0.2, transparent: true, opacity: 0.88 }),
    )
    tea.position.y = 0.3
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.255, 0.012, 8, 40),
      mat(GOLD, { metalness: 0.9, roughness: 0.3 }),
    )
    band.rotation.x = Math.PI / 2
    band.position.y = 0.62
    const mint = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), mat('#3f6b3a'))
    mint.position.set(0.05, 0.62, 0.03)
    const cup = new THREE.Group()
    cup.add(glass, tea, band, mint)
    cup.position.set(4.4, 0, -1.7)
    cup.traverse((o) => (o.castShadow = true))
    this.root.add(cup)
    // a pencil
    const pencil = new THREE.Group()
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6), mat('#d9a426'))
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 6), mat('#e8c99a'))
    tip.position.y = 1.19
    shaft.castShadow = tip.castShadow = true
    pencil.add(shaft, tip)
    pencil.rotation.set(0, 0.4, Math.PI / 2)
    pencil.position.set(4.1, 0.05, 1.6)
    this.root.add(pencil)
  }

  redraw() {
    for (const x of this.faces) {
      drawFace(x.cv, x.f, x.n)
      x.t.needsUpdate = true
    }
  }

  update(S: BookState, dt: number, time: number) {
    S.cur += (S.target - S.cur) * (S.reduced ? 1 : Math.min(1, dt * 4))
    const p = S.cur
    const turn = (i: number) => {
      const t = Math.max(0, Math.min(1, p - i))
      return t * t * (3 - 2 * t)
    }
    for (let i = 0; i < LEAVES; i++) {
      const t = turn(i)
      const lf = this.leaves[i]
      // stacked on the right before, on the left after; lifted while in the air
      const yR = (LEAVES - i) * T + T * 2
      const yL = (i + 1) * T + T * 2
      lf.position.y = yR + (yL - yR) * t + Math.sin(t * Math.PI) * 0.02
      lf.rotation.z = t * Math.PI
    }
    // pop-ups: open while their spread is open
    this.popups.forEach((g, k) => {
      const ch = k + 1
      const open = ch < LEAVES ? Math.min(turn(ch - 1), 1 - turn(ch)) : turn(LEAVES - 1)
      g.visible = open > 0.001
      g.position.y = (ch + 1) * T + T * 2
      for (const h of g.children) {
        const d = (h.userData.delay as number) ?? 0
        const f = Math.max(0, Math.min(1, (open - d) / (1 - d)))
        const e = 1 - Math.pow(1 - f, 3)
        h.rotation.x = -(1 - e) * (Math.PI / 2)
        h.scale.setScalar(0.001 + e * 0.999)
      }
    })
    // the book slides to the middle as it opens
    const opened = Math.min(1, p)
    this.book.position.x = (1 - opened) * -PW * 0.5
    this.book.position.z = 0
    void time
  }

  dispose() {
    this.textures.forEach((t) => t.dispose())
    this.faces.forEach((x) => x.t.dispose())
  }
}

function Stage({ s }: { s: RefObject<BookState> }) {
  const world = useRef<World | null>(null)
  const scene = useThree((st) => st.scene)
  useEffect(() => {
    const w = new World()
    world.current = w
    scene.add(w.root)
    let alive = true
    Promise.all([
      document.fonts?.load(`400 40px 'Instrument Serif'`),
      document.fonts?.load(`italic 40px 'Instrument Serif'`),
      document.fonts?.load(`400 20px 'Geist Variable'`),
      document.fonts?.load(`500 20px 'Geist Mono Variable'`),
    ])
      .then(() => alive && w.redraw())
      .catch(() => {})
    return () => {
      alive = false
      scene.remove(w.root)
      w.dispose()
    }
  }, [scene])
  const look = useRef(new THREE.Vector3(0, 0, 0))
  const lastW = useRef(-1)
  useFrame((state, dt) => {
    const S = s.current
    const w = world.current
    if (!S || !w) return
    w.update(S, Math.min(dt, 0.05), state.clock.elapsedTime)
    const narrow = state.size.width < state.size.height * 1.05
    const p = S.cur
    const opened = Math.min(1, p)
    const px = S.reduced ? 0 : state.pointer.x
    const py = S.reduced ? 0 : state.pointer.y
    // closed: a low look at the cover; open: from above, reading
    const dist = narrow ? 13.5 : 10.2
    const want = new THREE.Vector3(px * 0.5, dist * (0.62 + 0.18 * opened) + py * 0.3, dist * (0.78 - 0.2 * opened))
    const cam = state.camera
    cam.position.lerp(want, Math.min(1, dt * 2.5))
    look.current.lerp(new THREE.Vector3(0, 0.3, 0.15), Math.min(1, dt * 2.5))
    cam.lookAt(look.current)
    const W = state.size.width
    if (lastW.current !== W) {
      lastW.current = W
      const H = state.size.height
      const pc = cam as THREE.PerspectiveCamera
      // the captions live on the left on wide screens: move the book right
      if (!narrow) pc.setViewOffset(W, H, -Math.round(W * 0.16), 0, W, H)
      else pc.setViewOffset(W, H, 0, Math.round(H * 0.16), W, H)
    }
  })
  return null
}

export default function BookScene({ s }: { s: RefObject<BookState> }) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 6, 7], fov: 36, near: 0.1, far: 100 }}
      shadows="percentage"
      gl={{ antialias: true }}
    >
      <color attach="background" args={['#120d09']} />
      <fog attach="fog" args={['#120d09', 12, 26]} />
      <ambientLight intensity={0.18} color="#ffdcb0" />
      <hemisphereLight args={['#ffe2bd', '#2a1a10', 0.35]} />
      <spotLight
        position={[-3.5, 9, 2.5]}
        angle={0.62}
        penumbra={0.75}
        intensity={140}
        decay={2}
        color="#ffd8a8"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
      />
      <pointLight position={[5, 2, 4]} intensity={4} color="#7f9cff" />
      <Stage s={s} />
    </Canvas>
  )
}
