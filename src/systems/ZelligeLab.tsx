import { useLatest } from '../lib/hooks'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Metric, Seg, Slider, Toggle } from '../components/ui'
import { buildMesh, PALETTES, TILINGS, TILING_ORDER, type Mesh, type TilingId } from '../zellige/geometry'
import { drawFallback, ZelligeGL, type Lighting } from '../zellige/gl'
import { num } from '../lib/format'
import { toast } from '../components/toast'

type Light = 'day' | 'lantern'

const lighting = (mode: Light, lx: number, ly: number, nx: number, ny: number): Lighting =>
  mode === 'lantern'
    ? {
        light: [lx, ly, 3.2],
        power: 22,
        color: [1, 0.62, 0.32],
        falloff: 0.5,
        range: 9,
        gobo: 0.6,
        dir: [-0.45, 0.75, 0.55],
        dirColor: [0.025, 0.035, 0.06],
        ambient: [0.005, 0.007, 0.014],
        exposure: 1.35,
      }
    : {
        light: [lx, ly, 6],
        power: 0.9,
        color: [1, 0.95, 0.86],
        falloff: 0.02,
        gobo: 0,
        dir: [-nx * 1.1, ny * 1.1, 1],
        dirColor: [1.7, 1.6, 1.45],
        ambient: [0.2, 0.195, 0.19],
        exposure: 1.15,
      }

export default function ZelligeLab() {
  const box = useRef<HTMLDivElement>(null)
  const cv = useRef<HTMLCanvasElement>(null)
  const [tiling, setTiling] = useState<TilingId>('4612')
  const [theta, setTheta] = useState(TILINGS['4612'].theta)
  const [palId, setPalId] = useState(PALETTES[0].id)
  const [scale, setScale] = useState(30)
  const [strip, setStrip] = useState(0.06)
  const [light, setLight] = useState<Light>('day')
  const [rule, setRule] = useState(false)
  const [stats, setStats] = useState({ tiles: 0, tris: 0, polys: 0, ms: 0 })
  const [fps, setFps] = useState(0)
  const [webgl, setWebgl] = useState(true)

  const live = useLatest({ light, rule, strip, scale, palId })

  const st = useRef({
    gl: null as ZelligeGL | null,
    mesh: null as Mesh | null,
    w: 0,
    h: 0,
    dpr: 1,
    lx: 2,
    ly: 2,
    tx: 2,
    ty: 2,
    nx: 0.3,
    ny: 0.4,
    assemble: 1.1,
    visible: false,
  })

  // engine lifecycle
  useEffect(() => {
    const c = cv.current!
    const s = st.current
    try {
      s.gl = new ZelligeGL(c)
    } catch {
      requestAnimationFrame(() => setWebgl(false)) // Canvas2D fallback takes over
    }
    const fit = () => {
      const r = c.getBoundingClientRect()
      s.w = r.width
      s.h = r.height
      s.dpr = Math.min(2, devicePixelRatio || 1)
      if (s.gl) s.gl.resize(s.w, s.h, s.dpr)
      else {
        c.width = Math.round(s.w * s.dpr)
        c.height = Math.round(s.h * s.dpr)
      }
      window.dispatchEvent(new Event('zl:rebuild'))
    }
    const ro = new ResizeObserver(fit)
    ro.observe(c)
    const io = new IntersectionObserver(([e]) => (s.visible = e.isIntersecting), { rootMargin: '100px' })
    io.observe(c)

    let raf = 0
    let last = performance.now()
    let frames = 0
    let acc = 0
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (!s.visible || document.hidden || !s.mesh) {
        last = now
        return
      }
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      frames++
      acc += dt
      if (acc > 0.5) {
        setFps(Math.round(frames / acc))
        frames = 0
        acc = 0
      }
      const L = live.current
      const k = 1 - Math.exp(-dt * 7)
      s.lx += (s.tx - s.lx) * k
      s.ly += (s.ty - s.ly) * k
      if (s.assemble < 1.1) s.assemble = Math.min(1.1, s.assemble + dt * 0.5)
      const pal = PALETTES.find((p) => p.id === L.palId)!
      if (s.gl) {
        s.gl.draw({
          scale: L.scale,
          center: [0, 0],
          lighting: lighting(L.light, s.lx, s.ly, s.nx, s.ny),
          palette: pal,
          strip: Math.max(L.strip, 0.8 / L.scale) * (L.strip > 0 ? 1 : 0),
          grout: Math.max(0.03, 0.9 / L.scale),
          bevel: 0.065,
          assemble: s.assemble,
          focus: [0, 0],
          spread: Math.max(s.w, s.h) / L.scale * 0.6,
          arch: null,
          mode: 0,
          lines: L.rule ? 0.55 : 0,
        })
      } else {
        const ctx = c.getContext('2d')!
        ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0)
        drawFallback(ctx, s.mesh, { scale: L.scale, center: [0, 0], palette: pal }, s.w, s.h)
      }
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      s.gl?.dispose()
      s.gl = null
    }
  }, [live])

  // geometry: rebuilt whenever the rule changes
  useEffect(() => {
    const s = st.current
    const build = () => {
      if (!s.w) return
      const hw = s.w / 2 / scale + 1
      const hh = s.h / 2 / scale + 1
      const bounds = { x0: -hw, y0: -hh, x1: hw, y1: hh }
      const t0 = performance.now()
      const pal = PALETTES.find((p) => p.id === palId)!
      s.mesh = buildMesh(tiling, theta, bounds, pal)
      const ms = performance.now() - t0
      s.gl?.setMesh(s.mesh, bounds)
      setStats({ tiles: s.mesh.tiles, tris: s.mesh.vertices / 3, polys: s.mesh.polygons, ms })
    }
    build()
    addEventListener('zl:rebuild', build)
    return () => removeEventListener('zl:rebuild', build)
  }, [tiling, theta, palId, scale])

  const onMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const s = st.current
    const r = e.currentTarget.getBoundingClientRect()
    const px = e.clientX - r.left
    const py = e.clientY - r.top
    s.tx = (px - s.w / 2) / scale
    s.ty = -(py - s.h / 2) / scale
    s.nx = (px / s.w - 0.5) * 2
    s.ny = (py / s.h - 0.5) * 2
  }

  const pickTiling = (t: TilingId) => {
    setTiling(t)
    setTheta(TILINGS[t].theta)
    st.current.assemble = 0
  }

  const exportPng = () => {
    const c = cv.current
    if (!c) return
    // draw synchronously, then read — no preserveDrawingBuffer needed
    const s = st.current
    const pal = PALETTES.find((p) => p.id === palId)!
    s.gl?.draw({
      scale,
      center: [0, 0],
      lighting: lighting(light, s.lx, s.ly, s.nx, s.ny),
      palette: pal,
      strip: Math.max(strip, 0.8 / scale) * (strip > 0 ? 1 : 0),
      grout: Math.max(0.03, 0.9 / scale),
      bevel: 0.065,
      assemble: 1.1,
      focus: [0, 0],
      spread: 1,
      arch: null,
      mode: 0,
      lines: rule ? 0.55 : 0,
    })
    const a = document.createElement('a')
    a.download = `zellige-${TILINGS[tiling].name.toLowerCase()}-${theta.toFixed(1)}deg.png`
    a.href = c.toDataURL('image/png')
    a.click()
    toast('Wallpaper exported — one rule, your angle.', 'accent')
  }

  const T = TILINGS[tiling]

  return (
    <div className="zl" ref={box}>
      <div className="demo__toolbar">
        <Seg
          value={tiling}
          onChange={pickTiling}
          label="Tiling"
          options={TILING_ORDER.map((id) => ({ value: id, label: TILINGS[id].name }))}
        />
        <span className="status status--good">
          <span className="led led--good led--pulse" /> {webgl ? `WEBGL2 · ${fps || '—'} FPS` : 'CANVAS 2D FALLBACK'}
        </span>
      </div>

      <div className="zl__grid">
        <div className="zl__stage">
          <canvas
            ref={cv}
            className="zl__canvas"
            onPointerMove={onMove}
            onPointerDown={onMove}
            data-cursor={light === 'lantern' ? 'lantern' : 'sun'}
            aria-label={`Zellige pattern: ${T.name}, ${T.fold}, contact angle ${theta} degrees`}
            role="img"
          />
          <span className="zl__fig">
            {T.name} · {T.fold} · θ {theta.toFixed(1)}°
          </span>
        </div>

        <div className="zl__side">
          <div className="metrics metrics--2">
            <Metric label="Pieces" value={num(stats.tiles)} sub={`${num(stats.polys)} polygons`} big />
            <Metric label="Rule" value="1" sub="Hankin, 1925" big tone="accent" />
            <Metric label="Triangles" value={num(stats.tris)} sub="1 draw call" />
            <Metric label="Rebuild" value={`${stats.ms.toFixed(1)} ms`} sub="geometry, on the CPU" />
          </div>

          <Slider label="Contact angle θ" value={theta} min={20} max={85} step={0.5} onChange={setTheta} format={(v) => `${v.toFixed(1)}°`} />
          <Slider label="Scale" value={scale} min={14} max={64} step={1} onChange={setScale} format={(v) => `${v}px / edge`} />
          <Slider label="Strapwork" value={strip} min={0} max={0.16} step={0.005} onChange={setStrip} format={(v) => (v ? v.toFixed(3) : 'off')} />

          <div className="zl__swatches" role="radiogroup" aria-label="Palette">
            {PALETTES.map((p) => (
              <button
                key={p.id}
                role="radio"
                aria-checked={p.id === palId}
                className={`zl__sw ${p.id === palId ? 'is-on' : ''}`}
                onClick={() => setPalId(p.id)}
                title={p.name}
              >
                <span style={{ background: `linear-gradient(135deg, ${p.c1} 0 33%, ${p.c2} 33% 66%, ${p.c3} 66%)` }} />
                {p.name}
              </button>
            ))}
          </div>

          <div className="ctrl-row">
            <Seg
              value={light}
              onChange={setLight}
              label="Light"
              options={[
                { value: 'day', label: 'Daylight' },
                { value: 'lantern', label: 'Lantern' },
              ]}
            />
            <Toggle on={rule} onChange={setRule} label="Show the rule" />
          </div>
          <div className="btnrow">
            <button className="btn btn--sm btn--primary" onClick={() => (st.current.assemble = 0)}>
              ↻ Lay the tiles again
            </button>
            {webgl && (
              <button className="btn btn--sm btn--ghost" onClick={exportPng}>
                Export PNG
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="demo__foot">
        <span>polygons-in-contact · {T.fold} tiling · per-tile glaze tilt, bevel & strapwork in one fragment shader</span>
        <span>move the light across the wall — no two hand-set tiles catch it the same way</span>
      </div>
    </div>
  )
}
