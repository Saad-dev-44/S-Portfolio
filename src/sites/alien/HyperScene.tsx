'use client'
/**
 * One four-dimensional object at a time, raymarched on the GPU. The screen can
 * only show a 3D slice of it; scrolling moves the slice along the fourth axis
 * (w) and morphs between four shapes, one per piece of work.
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { GLBoundary, hasWebGL } from '@/shell/GLGuard'
import * as THREE from 'three'

export const SHAPES = ['Tesseract', 'Duocylinder', 'Ditorus', 'Gyroid glome'] as const

/** Shared between the page (which sets targets from scroll) and the scene. */
export class HyperState {
  /** 0..3, fractional while morphing. */
  morph = 0
  morphTarget = 0
  w = 0
  wTarget = 0
  shiftX = 1.15
  shiftY = 0
  /** 1 = full object; lower while text needs the room. */
  dim = 1
  dist = 5.6
  mx = 0
  my = 0
  reduced = false
  /** Proper time runs slower when the visitor rushes: 1 / gamma. */
  timeScale = 1
  /** Read by the HUD. */
  angles = [0, 0, 0]
  /** The orbit holds still while a hand is on a specimen. */
  hold = false
}

const FRAG = /* glsl */ `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uMorph;
uniform float uW;
uniform vec2 uShift;
uniform float uDim;
uniform float uDist;
uniform mat4 uR;
uniform int uSteps;

float face(vec4 a){ return length(max(a,0.0)) + min(max(max(a.x,a.y),max(a.z,a.w)),0.0); }

// the 2-faces of a tesseract: every slice is a wireframe polyhedron
float tess(vec4 p){
  p = abs(p) - 0.78;
  vec4 q = abs(p + 0.045) - 0.045;
  float d = face(vec4(p.x,p.y,q.z,q.w));
  d = min(d, face(vec4(p.x,q.y,p.z,q.w)));
  d = min(d, face(vec4(p.x,q.y,q.z,p.w)));
  d = min(d, face(vec4(q.x,p.y,p.z,q.w)));
  d = min(d, face(vec4(q.x,p.y,q.z,p.w)));
  d = min(d, face(vec4(q.x,q.y,p.z,p.w)));
  return d - 0.012;
}
float duo(vec4 p){
  vec2 d = vec2(length(p.xy) - 0.8, length(p.zw) - 0.8);
  float s = min(max(d.x,d.y),0.0) + length(max(d,0.0));
  return abs(s + 0.04) - 0.035;
}
float ditorus(vec4 p){
  return length(vec2(length(p.xy) - 0.78, length(p.zw) - 0.5)) - 0.2;
}
float glome(vec4 p){
  float g = abs(dot(sin(p * 4.6), cos(p.yzwx * 4.6))) / 4.6 - 0.035;
  return max(length(p) - 1.05, g * 0.75);
}
float shape(int i, vec4 p){
  if (i == 0) return tess(p);
  if (i == 1) return duo(p);
  if (i == 2) return ditorus(p);
  return glome(p);
}
float map(vec3 p){
  vec4 q = uR * vec4(p, uW);
  float m = clamp(uMorph, 0.0, 3.0);
  int a = int(floor(m));
  float f = m - float(a);
  float d = shape(a, q);
  if (f > 0.001) d = mix(d, shape(a < 3 ? a + 1 : 3, q), f);
  return d;
}
vec3 normalAt(vec3 p){
  const vec2 k = vec2(1.0, -1.0);
  const float h = 0.0015;
  return normalize(k.xyy * map(p + k.xyy * h) + k.yyx * map(p + k.yyx * h) + k.yxy * map(p + k.yxy * h) + k.xxx * map(p + k.xxx * h));
}
// thin film: colour shifts with the angle you see it from
vec3 film(float t){
  return 0.5 + 0.5 * cos(6.28318 * (vec3(1.0, 0.92, 0.8) * t + vec3(0.62, 0.38, 0.12)));
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  vec3 ro = vec3(-uShift, uDist); // object sits beside the text column
  vec3 rd = normalize(vec3(uv, -1.6));
  vec3 bg = mix(vec3(0.018, 0.02, 0.035), vec3(0.05, 0.04, 0.08), smoothstep(1.0, 0.0, length(uv - uShift * 1.6 / uDist)));
  vec3 col = bg;
  // bounding sphere
  float b = dot(ro, rd);
  float c = dot(ro, ro) - 1.75 * 1.75;
  float disc = b * b - c;
  float glow = 0.0;
  if (disc > 0.0) {
    float t = max(0.0, -b - sqrt(disc));
    float tEnd = -b + sqrt(disc);
    bool hit = false;
    for (int i = 0; i < 96; i++) {
      if (i >= uSteps) break;
      vec3 p = ro + rd * t;
      float d = map(p);
      glow += 0.012 / (0.02 + d * d * 40.0);
      if (d < 0.0012) { hit = true; break; }
      t += d * 0.8;
      if (t > tEnd) break;
    }
    if (hit) {
      vec3 p = ro + rd * t;
      vec3 n = normalAt(p);
      float fres = pow(1.0 - max(0.0, dot(n, -rd)), 2.0);
      vec3 l = normalize(vec3(0.6, 0.8, 0.5));
      float dif = max(0.0, dot(n, l));
      vec3 h = normalize(l - rd);
      float spec = pow(max(0.0, dot(n, h)), 48.0);
      vec3 irid = film(fres * 1.4 + dot(n, vec3(0.25, 0.5, 0.15)) * 0.5 + uW * 0.6 + uTime * 0.02);
      col = vec3(0.02, 0.02, 0.035) + irid * (0.18 + 0.55 * dif + 1.1 * fres) + spec * vec3(1.0, 0.95, 0.9);
      col = mix(bg, col, uDim);
    }
  }
  col += film(0.3 + uW * 0.5 + uTime * 0.015) * glow * 0.005 * uDim;
  // grain and vignette
  float gr = fract(sin(dot(gl_FragCoord.xy + uTime, vec2(12.9898, 78.233))) * 43758.5453);
  col += (gr - 0.5) * 0.02;
  col *= 1.0 - 0.35 * dot(uv * 0.8, uv * 0.8);
  gl_FragColor = vec4(pow(max(col, 0.0), vec3(0.9)), 1.0);
}`

const VERT = /* glsl */ `void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`

function rot4(i: number, j: number, a: number) {
  const m = new THREE.Matrix4()
  const e = m.elements
  const c = Math.cos(a)
  const s = Math.sin(a)
  e[i * 4 + i] = c
  e[j * 4 + j] = c
  e[j * 4 + i] = -s
  e[i * 4 + j] = s
  return m
}

class Hyper {
  uniforms = {
    uRes: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uMorph: { value: 0 },
    uW: { value: 0 },
    uShift: { value: new THREE.Vector2(1.15, 0) },
    uDim: { value: 1 },
    uDist: { value: 5.6 },
    uR: { value: new THREE.Matrix4() },
    uSteps: { value: 80 },
  }
  mesh: THREE.Mesh
  time = 0
  constructor(steps: number) {
    this.uniforms.uSteps.value = steps
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, depthTest: false }),
    )
    this.mesh.frustumCulled = false
  }
  update(S: HyperState, dt: number, w: number, h: number) {
    const k = Math.min(1, dt * 2.2)
    S.morph += (S.morphTarget - S.morph) * k
    S.w += (S.wTarget - S.w) * Math.min(1, dt * 3)
    this.time += dt * (S.reduced ? 0.15 : 1) * S.timeScale
    const t = this.time
    const a = [t * 0.21 + S.mx * 0.7, t * 0.15 + S.my * 0.5, t * 0.09]
    S.angles = a
    const R = rot4(0, 3, a[0]!)
      .multiply(rot4(1, 3, a[1]!))
      .multiply(rot4(2, 3, a[2]!))
      .multiply(rot4(0, 2, t * 0.06))
    const u = this.uniforms
    u.uR.value.copy(R)
    u.uRes.value.set(w, h)
    u.uTime.value = t
    u.uMorph.value = S.morph
    u.uW.value = S.w
    u.uShift.value.x += (S.shiftX - u.uShift.value.x) * k
    u.uShift.value.y += (S.shiftY - u.uShift.value.y) * k
    u.uDim.value += (S.dim - u.uDim.value) * k
    u.uDist.value += (S.dist - u.uDist.value) * k
  }
  dispose() {
    this.mesh.geometry.dispose()
    ;(this.mesh.material as THREE.Material).dispose()
  }
}

function Field({ s, steps, maxDpr }: { s: RefObject<HyperState>; steps: number; maxDpr: number }) {
  const scene = useThree((x) => x.scene)
  const h = useRef<Hyper>(null)
  useEffect(() => {
    const H = new Hyper(steps)
    h.current = H
    scene.add(H.mesh)
    return () => {
      scene.remove(H.mesh)
      H.dispose()
      h.current = null
    }
  }, [scene, steps])
  const perf = useRef({ ema: 0.016, at: 0 })
  useFrame((state, dt) => {
    const { width, height } = state.size
    const dpr = state.gl.getPixelRatio()
    if (h.current && s.current) h.current.update(s.current, Math.min(dt, 0.1), width * dpr, height * dpr)
    // keep it smooth: trade resolution for frame rate, both ways
    const P = perf.current
    P.ema = P.ema * 0.95 + Math.min(dt, 0.1) * 0.05
    const now = state.clock.elapsedTime
    if (now - P.at > 1.2) {
      P.at = now
      if (P.ema > 0.024 && dpr > 0.42) state.setDpr(Math.max(0.4, dpr - 0.12))
      else if (P.ema < 0.0135 && dpr < Math.min(maxDpr, devicePixelRatio)) state.setDpr(Math.min(maxDpr, devicePixelRatio, dpr + 0.08))
    }
  })
  return null
}

export default function HyperScene({
  s,
  low,
  active = true,
}: {
  s: RefObject<HyperState>
  low: boolean
  active?: boolean
}) {
  const [gl] = useState(hasWebGL)
  // without WebGL the organism stays in its own dimension; the page still reads
  if (!gl) return null
  return (
    <GLBoundary fallback={null}>
      <Canvas
        frameloop={active ? 'always' : 'never'}
        dpr={low ? 0.8 : 1}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        camera={{ position: [0, 0, 1] }}
        flat
      >
        {/* starts sharp and climbs to the screen's own density while frames stay fast; drops if they do not */}
        <Field s={s} steps={low ? 60 : 88} maxDpr={low ? 1.2 : 1.75} />
      </Canvas>
    </GLBoundary>
  )
}
