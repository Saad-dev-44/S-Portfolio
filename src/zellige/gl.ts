import { STRIDE, hexToLinear, type Mesh, type Palette } from './geometry'

/**
 * Raw WebGL2 renderer for the zellige wall. One draw call for the tiles, one
 * optional call for the construction lines. Everything that makes it look like
 * glazed clay — grout, glossy black strips, bevels, per-tile tilt (hand-set
 * tiles are never coplanar, which is why real zellige shimmers), the pierced
 * lantern's star-shaped light — happens in the fragment shader.
 */

const VS = /* glsl */ `#version 300 es
layout(location=0) in vec2 aPos;
layout(location=1) in vec2 aCtr;
layout(location=2) in float aD;
layout(location=3) in vec2 aN;
layout(location=4) in vec3 aC;
layout(location=5) in vec2 aS;
uniform vec4 uView;
uniform float uAssemble;
uniform vec2 uFocus;
uniform float uSpread;
out vec2 vP;
out vec2 vRest;
out float vD;
flat out vec2 vN;
flat out vec3 vC;
flat out vec2 vS;
out float vT;
float backOut(float t){ float c1 = 1.7; float c3 = c1 + 1.; float u = t - 1.; return 1. + c3*u*u*u + c1*u*u; }
void main(){
  float t = 1.;
  if (aS.x >= 0.) {
    float del = clamp(length(aCtr - uFocus) / uSpread, 0., 1.) * .8 + aS.x * .08;
    t = clamp((uAssemble - del) / .14, 0., 1.);
  }
  float s = t >= 1. ? 1. : max(backOut(t), 0.);
  float ang = (1. - t) * (aS.x - .5) * 1.4;
  vec2 d = aPos - aCtr;
  float c = cos(ang), sn = sin(ang);
  d = vec2(c*d.x - sn*d.y, sn*d.x + c*d.y) * s;
  vec2 p = aCtr + d;
  vP = p; vRest = aPos; vD = aD * s; vN = aN; vC = aC; vS = aS; vT = t;
  gl_Position = vec4(p * uView.xy + uView.zw, 0., 1.);
}`

const ARCH = /* glsl */ `
uniform vec4 uArch;   // w, ra, e, yc  (css px, origin bottom-centre)
uniform vec2 uArch2;  // springing y, enabled
uniform vec2 uRes;
uniform float uDpr;
float archD(vec2 p){
  if (p.y <= uArch2.x) return uArch.x - abs(p.x);
  float d1 = uArch.y - length(p - vec2(-uArch.z, uArch.w));
  float d2 = uArch.y - length(p - vec2( uArch.z, uArch.w));
  return min(d1, d2);
}
float archMask(out float depth){
  depth = 1e4;
  if (uArch2.y < .5) return 1.;
  vec2 p = gl_FragCoord.xy / uDpr - vec2(uRes.x * .5, 0.);
  float d = archD(p);
  depth = d;
  return clamp(d + .5, 0., 1.);
}`

const FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vP;
in vec2 vRest;
in float vD;
flat in vec2 vN;
flat in vec3 vC;
flat in vec2 vS;
in float vT;
uniform float uStrip, uGrout, uBevel, uAA;
uniform vec3 uStripCol, uGroutCol;
uniform vec4 uLight;
uniform vec3 uLightCol;
uniform float uFalloff, uGobo, uRange;
uniform vec3 uDir, uDirCol, uAmb;
uniform float uExposure;
uniform float uMode;
${ARCH}
out vec4 o;

float h1(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  float n = dot(i, vec2(1., 57.));
  return mix(mix(h1(n), h1(n + 1.), f.x), mix(h1(n + 57.), h1(n + 58.), f.x), f.y);
}
// light leaking through a pierced brass lantern: rows of 8-point stars
float gobo(vec3 d){
  float az = atan(d.y, d.x) / 6.28318 * 16.;
  float el = acos(clamp(-d.z, -1., 1.)) * 5.5;
  float row = floor(el);
  vec2 f = vec2(fract(az + .5 * mod(row, 2.)) - .5, fract(el) - .5);
  float r = length(f), a = atan(f.y, f.x);
  float star = r - (.2 + .075 * cos(8. * a));
  float blur = .035 + .06 * el / 5.5;
  return 1. - smoothstep(-blur, blur, star);
}
vec3 shade(vec3 N, vec3 alb, float gloss){
  vec3 P = vec3(vP, 0.);
  vec3 Lv = uLight.xyz - P;
  float dist = length(Lv);
  vec3 L = Lv / dist;
  float att = uLight.w / (1. + uFalloff * dist * dist) * exp(-dist * dist / (uRange * uRange));
  float gb = mix(1., .1 + 1.55 * gobo(-L), uGobo);
  vec3 Lc = uLightCol * att * gb;
  vec3 V = vec3(0., 0., 1.);
  float nl = max(dot(N, L), 0.);
  vec3 H = normalize(L + V);
  float sp = pow(max(dot(N, H), 0.), 160.) * 2.6 + pow(max(dot(N, H), 0.), 14.) * .05;
  float nd = max(dot(N, uDir), 0.);
  vec3 Hd = normalize(uDir + V);
  float spd = pow(max(dot(N, Hd), 0.), 160.) * 2.6 + pow(max(dot(N, Hd), 0.), 14.) * .05;
  float fres = .04 + .96 * pow(1. - N.z, 5.);
  vec3 c = alb * (Lc * nl + uDirCol * nd + uAmb);
  c += gloss * (Lc * sp + uDirCol * spd + uAmb * fres * 3.);
  return c;
}
void main(){
  float depth;
  float alpha = archMask(depth);
  if (alpha <= 0.) discard;
  float d = vD, aa = uAA;

  if (uMode > .5) { // technical drawing (blueprint mode)
    float line = 1. - smoothstep(aa * .4, aa * 1.6, d);
    vec3 bg = vec3(.043, .122, .247);
    vec3 col = mix(bg, vec3(.86, .92, 1.), line * .95 * step(0., vS.x));
    o = vec4(col * alpha, alpha);
    return;
  }

  vec3 col;
  if (vS.x < 0.) { // bare mortar bed behind the tiles
    vec3 alb = uGroutCol * (.55 + .25 * vnoise(vRest * 3.) + .1 * vnoise(vRest * 23.));
    col = shade(vec3(0., 0., 1.), alb, 0.);
  } else {
    float sw = uStrip, gEnd = uStrip + uGrout;
    float wStrip = sw > 0. ? 1. - smoothstep(sw - aa, sw + aa, d) : 0.;
    float wTile = smoothstep(gEnd - aa, gEnd + aa, d);
    float wGrout = clamp(1. - wStrip - wTile, 0., 1.);

    vec2 tilt = vec2(h1(vS.x * 13.1), h1(vS.x * 71.7)) - .5;
    float e = 1. - smoothstep(gEnd, gEnd + uBevel, d);
    vec2 wav = (vec2(vnoise(vRest * 1.6 + vS.x * 40.), vnoise(vRest * 1.6 + 9. + vS.x * 40.)) - .5) * .06;
    vec3 Nt = normalize(vec3(tilt * .14 + wav + vN * e * e * .8, 1.));
    vec3 Ct = vC * (.88 + .2 * h1(vS.x * 5.3)) * (.96 + .08 * vnoise(vRest * 7. + vS.x * 9.));

    vec2 st = (vec2(h1(vS.y * 7.7), h1(vS.y * 3.9)) - .5) * .12;
    float es = smoothstep(sw - uBevel * .8, sw, d);
    vec3 Ns = normalize(vec3(st - vN * es * es * 1.2, 1.));
    vec3 Cs = uStripCol * (.8 + .4 * h1(vS.y * 2.1));

    float cav = smoothstep(0., uGrout * .5 + 1e-4, min(d - sw, gEnd - d));
    vec3 Cg = uGroutCol * (.75 + .3 * vnoise(vRest * 15.)) * (.55 + .45 * cav);

    col = shade(Nt, Ct, 1.) * wTile + shade(Ns, Cs, 1.) * wStrip + shade(vec3(0., 0., 1.), Cg, 0.) * wGrout;
    col = mix(shade(vec3(0., 0., 1.), uGroutCol * .6, 0.), col, smoothstep(0., .35, vT));
  }

  col = vec3(1.) - exp(-col * uExposure);
  col = pow(col, vec3(1. / 2.2));
  col *= mix(.16, 1., smoothstep(0., 44., depth)); // depth of the doorway reveal
  o = vec4(col * alpha, alpha);
}`

const LINE_VS = /* glsl */ `#version 300 es
layout(location=0) in vec2 aPos;
uniform vec4 uView;
void main(){ gl_Position = vec4(aPos * uView.xy + uView.zw, 0., 1.); }`

const LINE_FS = /* glsl */ `#version 300 es
precision highp float;
uniform vec4 uCol;
${ARCH}
out vec4 o;
void main(){ float depth; float a = archMask(depth) * uCol.a; o = vec4(uCol.rgb * a, a); }`

export type Arch = { w: number; ra: number; e: number; yc: number; ys: number }

/** A Maghrebi pointed horseshoe arch that fits a w×h box (css px). */
export function archFor(cssW: number, cssH: number, bulge = 1.12, point = 0.15): Arch {
  const raK = bulge / (1 - point) // ra in units of w
  const eK = point * raK
  const dy = Math.sqrt(raK * raK - (1 + eK) * (1 + eK))
  const apex = Math.sqrt(raK * raK - eK * eK)
  const w = Math.min((cssW / 2 - 1) / bulge, (cssH - 2) / (dy + apex + 0.42))
  const yc = cssH - 1 - apex * w
  return { w, ra: raK * w, e: eK * w, yc, ys: yc - dy * w }
}

/** SVG path of the arch outline, offset outward by `off` px. y-down coordinates. */
export function archPath(a: Arch, cssW: number, cssH: number, off = 0, steps = 48): string {
  const R = a.ra + off
  const W = a.w + off
  const cx = cssW / 2
  const toY = (y: number) => cssH - y
  const apexA = Math.acos(-a.e / R)
  const springA = 2 * Math.PI - Math.acos((-W - a.e) / R)
  const pts: [number, number][] = [[-W, -off]]
  for (let i = 0; i <= steps; i++) {
    const t = springA + ((apexA - springA) * i) / steps
    pts.push([a.e + R * Math.cos(t), a.yc + R * Math.sin(t)])
  }
  const left = pts
  const right = [...left].reverse().map(([x, y]) => [-x, y] as [number, number])
  return [...left, ...right].map(([x, y], i) => `${i ? 'L' : 'M'}${(cx + x).toFixed(1)},${toY(y).toFixed(1)}`).join('')
}

export type Lighting = {
  light: [number, number, number]
  power: number
  color: [number, number, number]
  falloff: number
  gobo: number
  range?: number
  dir: [number, number, number]
  dirColor: [number, number, number]
  ambient: [number, number, number]
  exposure: number
}

export type Frame = {
  scale: number // css px per world unit
  center: [number, number] // world point at canvas centre
  lighting: Lighting
  palette: Palette
  strip: number
  grout: number
  bevel: number
  assemble: number
  focus: [number, number]
  spread: number
  arch: Arch | null
  mode: 0 | 1
  lines: number // construction line opacity
}

function compile(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const mk = (type: number, src: string) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader')
    return s
  }
  const p = gl.createProgram()!
  gl.attachShader(p, mk(gl.VERTEX_SHADER, vs))
  gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs))
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link')
  const u: Record<string, WebGLUniformLocation | null> = {}
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(p, i)!.name
    u[name] = gl.getUniformLocation(p, name)
  }
  return { p, u }
}

export class ZelligeGL {
  readonly gl: WebGL2RenderingContext
  private tiles: ReturnType<typeof compile>
  private lineProg: ReturnType<typeof compile>
  private vao: WebGLVertexArrayObject
  private vbo: WebGLBuffer
  private lvao: WebGLVertexArrayObject
  private lvbo: WebGLBuffer
  private count = 0
  private lineCount = 0
  private w = 1
  private h = 1
  private dpr = 1

  constructor(canvas: HTMLCanvasElement, opts: { preserve?: boolean } = {}) {
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: !!opts.preserve,
      powerPreference: 'high-performance',
    })
    if (!gl) throw new Error('webgl2 unavailable')
    this.gl = gl
    this.tiles = compile(gl, VS, FS)
    this.lineProg = compile(gl, LINE_VS, LINE_FS)

    this.vao = gl.createVertexArray()!
    this.vbo = gl.createBuffer()!
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo)
    const B = STRIDE * 4
    const attr = (loc: number, size: number, off: number) => {
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, B, off * 4)
    }
    attr(0, 2, 0)
    attr(1, 2, 2)
    attr(2, 1, 4)
    attr(3, 2, 5)
    attr(4, 3, 7)
    attr(5, 2, 10)

    this.lvao = gl.createVertexArray()!
    this.lvbo = gl.createBuffer()!
    gl.bindVertexArray(this.lvao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lvbo)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0)
    gl.bindVertexArray(null)
  }

  /** Upload a mesh, prefixed by a mortar bed quad covering `bed` (world rect). */
  setMesh(mesh: Mesh, bed: { x0: number; y0: number; x1: number; y1: number }) {
    const gl = this.gl
    const q = new Float32Array(6 * STRIDE)
    const corners = [
      [bed.x0, bed.y0],
      [bed.x1, bed.y0],
      [bed.x1, bed.y1],
      [bed.x0, bed.y0],
      [bed.x1, bed.y1],
      [bed.x0, bed.y1],
    ]
    corners.forEach(([x, y], i) => {
      q.set([x, y, x, y, 1e3, 0, 0, 0, 0, 0, -1, -1], i * STRIDE)
    })
    const all = new Float32Array(q.length + mesh.data.length)
    all.set(q)
    all.set(mesh.data, q.length)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo)
    gl.bufferData(gl.ARRAY_BUFFER, all, gl.STATIC_DRAW)
    this.count = all.length / STRIDE
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lvbo)
    gl.bufferData(gl.ARRAY_BUFFER, mesh.lines, gl.STATIC_DRAW)
    this.lineCount = mesh.lineVertices
  }

  resize(cssW: number, cssH: number, dpr: number) {
    const c = this.gl.canvas as HTMLCanvasElement
    this.w = cssW
    this.h = cssH
    this.dpr = dpr
    const W = Math.max(1, Math.round(cssW * dpr))
    const H = Math.max(1, Math.round(cssH * dpr))
    if (c.width !== W || c.height !== H) {
      c.width = W
      c.height = H
    }
  }

  draw(f: Frame) {
    const gl = this.gl
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)

    const sx = (2 * f.scale) / this.w
    const sy = (2 * f.scale) / this.h
    const view = [sx, sy, -f.center[0] * sx, -f.center[1] * sy]
    const A = f.arch

    const common = (u: Record<string, WebGLUniformLocation | null>) => {
      gl.uniform4fv(u.uView, view)
      gl.uniform4f(u.uArch, A?.w ?? 0, A?.ra ?? 0, A?.e ?? 0, A?.yc ?? 0)
      gl.uniform2f(u.uArch2, A?.ys ?? 0, A ? 1 : 0)
      gl.uniform2f(u.uRes, this.w, this.h)
      gl.uniform1f(u.uDpr, this.dpr)
    }

    const { p, u } = this.tiles
    gl.useProgram(p)
    common(u)
    const L = f.lighting
    gl.uniform1f(u.uAssemble, f.assemble)
    gl.uniform2fv(u.uFocus, f.focus)
    gl.uniform1f(u.uSpread, f.spread)
    gl.uniform1f(u.uStrip, f.strip)
    gl.uniform1f(u.uGrout, f.grout)
    gl.uniform1f(u.uBevel, f.bevel)
    gl.uniform1f(u.uAA, 1 / (f.scale * this.dpr))
    gl.uniform3fv(u.uStripCol, hexToLinear(f.palette.strip))
    gl.uniform3fv(u.uGroutCol, hexToLinear(f.palette.grout))
    gl.uniform4f(u.uLight, L.light[0], L.light[1], L.light[2], L.power)
    gl.uniform3fv(u.uLightCol, L.color)
    gl.uniform1f(u.uFalloff, L.falloff)
    gl.uniform1f(u.uGobo, L.gobo)
    gl.uniform1f(u.uRange, L.range ?? 1e4)
    const dl = Math.hypot(...L.dir) || 1
    gl.uniform3f(u.uDir, L.dir[0] / dl, L.dir[1] / dl, L.dir[2] / dl)
    gl.uniform3fv(u.uDirCol, L.dirColor)
    gl.uniform3fv(u.uAmb, L.ambient)
    gl.uniform1f(u.uExposure, L.exposure)
    gl.uniform1f(u.uMode, f.mode)
    gl.bindVertexArray(this.vao)
    gl.drawArrays(gl.TRIANGLES, 0, this.count)

    if (f.lines > 0 && this.lineCount) {
      const lp = this.lineProg
      gl.useProgram(lp.p)
      common(lp.u)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      const c = f.mode ? [0.86, 0.92, 1] : [1, 0.86, 0.55]
      gl.uniform4f(lp.u.uCol, c[0], c[1], c[2], f.lines)
      gl.bindVertexArray(this.lvao)
      gl.drawArrays(gl.LINES, 0, this.lineCount)
      gl.disable(gl.BLEND)
    }
    gl.bindVertexArray(null)
  }

  dispose() {
    const gl = this.gl
    gl.deleteBuffer(this.vbo)
    gl.deleteBuffer(this.lvbo)
    gl.deleteVertexArray(this.vao)
    gl.deleteVertexArray(this.lvao)
    gl.deleteProgram(this.tiles.p)
    gl.deleteProgram(this.lineProg.p)
  }
}

/** Canvas 2D fallback: flat-coloured pieces + strapwork, no lighting. */
export function drawFallback(
  ctx: CanvasRenderingContext2D,
  mesh: Mesh,
  f: Pick<Frame, 'scale' | 'center' | 'palette'>,
  w: number,
  h: number,
) {
  const toS = (x: number, y: number): [number, number] => [
    w / 2 + (x - f.center[0]) * f.scale,
    h / 2 - (y - f.center[1]) * f.scale,
  ]
  const lin2s = (v: number) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055))
  ctx.fillStyle = f.palette.grout
  ctx.fillRect(0, 0, w, h)
  const d = mesh.data
  ctx.lineJoin = 'round'
  for (let i = 0; i < mesh.vertices; i += 3) {
    const o = i * STRIDE
    const c = `rgb(${lin2s(d[o + 7])},${lin2s(d[o + 8])},${lin2s(d[o + 9])})`
    ctx.beginPath()
    for (let k = 0; k < 3; k++) {
      const [x, y] = toS(d[o + k * STRIDE], d[o + k * STRIDE + 1])
      if (k) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    }
    ctx.closePath()
    ctx.fillStyle = c
    ctx.strokeStyle = c
    ctx.lineWidth = 0.6
    ctx.fill()
    ctx.stroke()
  }
  ctx.strokeStyle = f.palette.strip
  ctx.lineWidth = Math.max(1, f.scale * 0.07)
  ctx.beginPath()
  for (let i = 0; i < mesh.vertices; i += 3) {
    const o = (i + 1) * STRIDE
    const [x1, y1] = toS(d[o], d[o + 1])
    const [x2, y2] = toS(d[o + STRIDE], d[o + STRIDE + 1])
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
  }
  ctx.stroke()
}
