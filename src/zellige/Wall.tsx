import { useLatest } from '../lib/hooks'
import { useEffect, useRef, useState } from 'react'
import { unlock } from '../lib/achievements'
import { buildMesh, PALETTES, TILINGS, type Palette, type TilingId } from './geometry'
import { archFor, archPath, drawFallback, ZelligeGL, type Arch, type Lighting } from './gl'
import { ui, useStore } from '../lib/store'

export type WallInfo = { tiles: number; polygons: number; triangles: number }

type Props = {
  tiling?: TilingId
  theta?: number
  palette?: Palette
  /** css px per tile edge */
  density?: number
  className?: string
  onInfo?: (i: WallInfo) => void
}

const NIGHT = (x: number, y: number): Lighting => ({
  light: [x, y, 3.2],
  power: 22,
  color: [1, 0.62, 0.32],
  falloff: 0.5,
  range: 8.5,
  gobo: 0.62,
  dir: [-0.45, 0.75, 0.55],
  dirColor: [0.022, 0.03, 0.055],
  ambient: [0.004, 0.006, 0.012],
  exposure: 1.35,
})

/**
 * The hero: a zellige wall seen through a Maghrebi arch, at night, lit by a
 * pierced brass lantern that follows the visitor's hand.
 */
export function ZelligeWall({
  tiling = '488',
  theta,
  palette = PALETTES[0],
  density = 30,
  className = '',
  onInfo,
}: Props) {
  const infoRef = useLatest(onInfo)
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const lantern = useRef<SVGGElement>(null)
  const chain = useRef<SVGLineElement>(null)
  const [geo, setGeo] = useState<{ w: number; h: number; arch: Arch } | null>(null)
  const [failed, setFailed] = useState(false)
  const blueprint = useStore(ui, (s) => s.blueprint)
  const bpRef = useLatest(blueprint)

  useEffect(() => {
    const el = wrap.current
    const cv = canvas.current
    if (!el || !cv) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const coarse = matchMedia('(pointer: coarse)').matches

    let gl: ZelligeGL | null = null
    try {
      gl = new ZelligeGL(cv)
    } catch {
      requestAnimationFrame(() => setFailed(true)) // Canvas2D fallback takes over
    }

    const st = {
      w: 0,
      h: 0,
      dpr: 1,
      scale: density,
      arch: null as Arch | null,
      mesh: null as ReturnType<typeof buildMesh> | null,
      lx: 0,
      ly: 0,
      tx: 0,
      ty: 0,
      hasPointer: false,
      assemble: reduce ? 1.1 : 0,
      started: reduce,
      visible: true,
      t0: performance.now(),
      last: performance.now(),
    }

    const build = () => {
      const r = el.getBoundingClientRect()
      st.w = r.width
      st.h = r.height
      st.dpr = Math.min(2, devicePixelRatio || 1)
      st.scale = st.w < 420 ? density * 0.78 : density
      st.arch = archFor(st.w, st.h)
      const hw = st.w / 2 / st.scale + 1
      const hh = st.h / 2 / st.scale + 1
      const bounds = { x0: -hw, y0: -hh, x1: hw, y1: hh }
      st.mesh = buildMesh(tiling, theta ?? TILINGS[tiling].theta, bounds, palette)
      if (gl) {
        gl.resize(st.w, st.h, st.dpr)
        gl.setMesh(st.mesh, bounds)
      } else {
        cv.width = Math.round(st.w * st.dpr)
        cv.height = Math.round(st.h * st.dpr)
      }
      if (!st.hasPointer) {
        st.tx = st.lx = (-st.w * 0.12) / st.scale
        st.ty = st.ly = (st.h * 0.12) / st.scale
      }
      setGeo({ w: st.w, h: st.h, arch: st.arch })
      infoRef.current?.({ tiles: st.mesh.tiles, polygons: st.mesh.polygons, triangles: st.mesh.vertices / 3 })
    }

    const toWorld = (px: number, py: number): [number, number] => [
      (px - st.w / 2) / st.scale,
      -(py - st.h / 2) / st.scale,
    ]

    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const a = st.arch
      if (!a) return
      // keep the lantern inside the doorway, a little below the apex
      const cx = st.w / 2
      let px = e.clientX - r.left
      let py = e.clientY - r.top
      px = Math.min(Math.max(px, cx - a.w * 0.86), cx + a.w * 0.86)
      py = Math.min(Math.max(py, st.h - (a.yc + a.ra * 0.55)), st.h - 24)
      ;[st.tx, st.ty] = toWorld(px, py)
      st.hasPointer = true
      // over the doorway itself → the visitor is carrying the lantern
      if (e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) unlock('lantern')
    }

    const draw = (now: number) => {
      if (!st.mesh) return
      const t = (now - st.t0) / 1000
      const k = reduce ? 1 : 1 - Math.exp(-Math.min(0.05, (now - st.last) / 1000) * 5.5)
      let tx = st.tx
      let ty = st.ty
      if (!st.hasPointer && !reduce) {
        // idle: the lantern drifts on its own (always, on touch screens)
        const a = st.arch!
        tx = (Math.sin(t * 0.31) * a.w * 0.55) / st.scale
        ty = (st.h * 0.1 + Math.sin(t * 0.47 + 1) * a.w * 0.35) / st.scale
      }
      st.lx += (tx - st.lx) * k
      st.ly += (ty - st.ly) * k
      const sway = reduce ? 0 : Math.sin(t * 1.7) * 0.07
      const lx = st.lx + sway
      const ly = st.ly
      const dt = Math.min(0.05, (now - st.last) / 1000)
      st.last = now
      if (st.started && st.assemble < 1.1) st.assemble = Math.min(1.1, st.assemble + dt * 0.42)

      if (gl) {
        gl.draw({
          scale: st.scale,
          center: [0, 0],
          lighting: NIGHT(lx, ly),
          palette,
          strip: Math.max(0.06, 1.2 / st.scale),
          grout: Math.max(0.03, 0.9 / st.scale),
          bevel: 0.065,
          assemble: st.assemble,
          focus: toWorld(st.w / 2, st.h * 0.38),
          spread: (Math.max(st.w, st.h) / st.scale) * 0.62,
          arch: st.arch,
          mode: bpRef.current ? 1 : 0,
          lines: bpRef.current ? 0.32 : 0,
        })
      } else {
        const ctx = cv.getContext('2d')!
        ctx.setTransform(st.dpr, 0, 0, st.dpr, 0, 0)
        drawFallback(ctx, st.mesh, { scale: st.scale, center: [0, 0], palette }, st.w, st.h)
      }

      // the brass lantern + its chain, hung from the apex of the arch
      const sx = st.w / 2 + lx * st.scale
      const sy = st.h / 2 - ly * st.scale
      lantern.current?.setAttribute(
        'transform',
        `translate(${sx.toFixed(1)} ${sy.toFixed(1)}) rotate(${(-sway * 40).toFixed(2)})`,
      )
      if (chain.current && st.arch) {
        chain.current.setAttribute('x1', (st.w / 2).toFixed(1))
        chain.current.setAttribute('y1', (st.h - (st.arch.yc + Math.sqrt(st.arch.ra ** 2 - st.arch.e ** 2))).toFixed(1))
        chain.current.setAttribute('x2', sx.toFixed(1))
        chain.current.setAttribute('y2', (sy - 22).toFixed(1))
      }
    }

    build()
    const ro = new ResizeObserver(() => build())
    ro.observe(el)
    const io = new IntersectionObserver(([e]) => (st.visible = e.isIntersecting), { rootMargin: '80px' })
    io.observe(el)
    if (!coarse) addEventListener('pointermove', onMove, { passive: true })

    // lay the tiles once the boot screen has gone
    const start = () => {
      if (st.started) return
      if (document.documentElement.classList.contains('is-booting')) return
      st.started = true
    }
    const mo = new MutationObserver(start)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    const kick = window.setTimeout(start, 250)

    let raf = 0
    const loop = (now: number) => {
      if (st.visible && !document.hidden) draw(now)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(kick)
      ro.disconnect()
      io.disconnect()
      mo.disconnect()
      removeEventListener('pointermove', onMove)
      gl?.dispose()
    }
  }, [tiling, theta, palette, density, bpRef, infoRef])

  return (
    <div ref={wrap} className={`wall ${failed ? 'wall--flat' : ''} ${className}`} aria-hidden="true">
      <canvas ref={canvas} className="wall__canvas" />
      {geo && (
        <svg className="wall__svg" width={geo.w} height={geo.h} viewBox={`0 0 ${geo.w} ${geo.h}`}>
          <path className="wall__frame" d={archPath(geo.arch, geo.w, geo.h, 10)} />
          <path className="wall__frame wall__frame--2" d={archPath(geo.arch, geo.w, geo.h, 16)} />
          <line ref={chain} className="wall__chain" />
          <g ref={lantern} className="wall__lantern">
            <path d="M0,-30 L0,-22 M-5,-22 L5,-22 L8,-14 L-8,-14 Z" />
            <path d="M-8,-14 C-12,-6 -12,6 -7,14 L7,14 C12,6 12,-6 8,-14" />
            <path d="M-7,14 L-4,20 L4,20 L7,14 M0,20 L0,25" />
            <path className="wall__lantern-glass" d="M-5,-9 C-7,-3 -7,5 -4,10 L4,10 C7,5 7,-3 5,-9 Z" />
          </g>
        </svg>
      )}
    </div>
  )
}
