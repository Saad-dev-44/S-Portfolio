'use client'
/**
 * Cumulus, painted. Each cloud is a billboard whose shape is painted once on a
 * canvas, puff over puff, each puff lit from above; the shader turns that into
 * three cel bands and a gold rim on the edge facing the sun, worked out per cloud
 * on screen, so the light is right from every angle.
 */
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { FOG_GLSL, rng, world } from './look'

const W = 512
const H = 256
function paint(): THREE.CanvasTexture {
  const cv = document.createElement('canvas')
  cv.width = W * 2
  cv.height = H * 2
  const g = cv.getContext('2d')!
  for (let k = 0; k < 4; k++) {
    const ox = (k % 2) * W
    const oy = Math.floor(k / 2) * H
    const r = rng(11 + k * 31)
    g.save()
    g.beginPath()
    g.rect(ox, oy, W, H)
    g.clip()
    const base = oy + H * 0.86
    const n = 54 + k * 8
    const puffs: { x: number; y: number; rad: number }[] = []
    // the body: a dome of big puffs, flat underneath
    for (let i = 0; i < n; i++) {
      const u = r()
      const x = ox + W * (0.1 + u * 0.8)
      const top = Math.sin(u * Math.PI) ** (0.8 + k * 0.2)
      const rad = H * (0.05 + 0.13 * top * (0.55 + r() * 0.6))
      const y = base - rad * 0.55 - top * H * (0.14 + r() * 0.24)
      puffs.push({ x, y, rad })
    }
    // the crown: small cauliflower puffs along the top edge, where the eye reads the shape
    for (let i = 0; i < 40; i++) {
      const u = 0.15 + r() * 0.7
      const top = Math.sin(u * Math.PI) ** (0.8 + k * 0.2)
      const rad = H * (0.025 + r() * 0.045)
      puffs.push({ x: ox + W * u, y: base - top * H * (0.34 + r() * 0.12) - rad * 0.2, rad })
    }
    puffs.sort((a, b) => b.y - a.y)
    for (const p of puffs) {
      const gr = g.createRadialGradient(p.x - p.rad * 0.3, p.y - p.rad * 0.45, p.rad * 0.05, p.x, p.y, p.rad)
      gr.addColorStop(0, 'rgba(255,255,255,1)')
      gr.addColorStop(0.5, 'rgba(205,205,205,1)')
      gr.addColorStop(0.9, 'rgba(120,120,120,1)')
      gr.addColorStop(1, 'rgba(110,110,110,0)')
      g.fillStyle = gr
      g.beginPath()
      g.arc(p.x, p.y, p.rad, 0, Math.PI * 2)
      g.fill()
    }
    // a flat belly, cut clean like a painted cumulus
    g.clearRect(ox, base + 2, W, H)
    g.restore()
  }
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.NoColorSpace
  t.generateMipmaps = true
  t.minFilter = THREE.LinearMipmapLinearFilter
  return t
}

const vert = /* glsl */ `
  attribute vec2 aVar;
  varying vec2 vUv;
  varying vec2 vSun2;
  varying float vDist;
  varying float vSunNear;
  uniform vec3 uSun;
  void main() {
    vec3 center = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    float sx = length(instanceMatrix[0].xyz);
    float sy = length(instanceMatrix[1].xyz);
    vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
    vec3 up = vec3(0.0, 1.0, 0.0);
    vec3 w = center + right * position.x * sx + up * (position.y + 0.5) * sy;
    vec4 clip = projectionMatrix * viewMatrix * vec4(w, 1.0);
    vec4 cc = projectionMatrix * viewMatrix * vec4(center, 1.0);
    vec4 sc = projectionMatrix * viewMatrix * vec4(cameraPosition + uSun * 1000.0, 1.0);
    vec2 a = cc.xy / max(cc.w, 0.001);
    vec2 b = sc.xy / max(sc.w, 0.001);
    vec2 dir = b - a;
    if (sc.w < 0.0) dir = -dir;
    vSun2 = normalize(dir + vec2(0.0, 0.0001));
    vSunNear = sc.w > 0.0 ? 1.0 - smoothstep(0.2, 1.4, length(dir)) : 0.0;
    vec2 tile = vec2(mod(aVar.x, 2.0), floor(aVar.x / 2.0));
    vUv = vec2((uv.x + tile.x) * 0.5, (uv.y + 1.0 - tile.y) * 0.5);
    vDist = length(cameraPosition - center);
    gl_Position = clip;
  }
`
const frag = /* glsl */ `
  uniform sampler2D uMap;
  ${FOG_GLSL}
  varying vec2 vUv;
  varying vec2 vSun2;
  varying float vDist;
  varying float vSunNear;
  void main() {
    vec4 t = texture2D(uMap, vUv);
    if (t.a < 0.5) discard;
    float s = t.r;
    vec2 off = vec2(vSun2.x, vSun2.y) * vec2(0.005, 0.01);
    float toward = texture2D(uMap, vUv + off).a;
    float lit = clamp(s + (1.0 - toward) * 0.4 + vSun2.y * 0.08, 0.0, 1.0);
    vec3 shadow = vec3(0.62, 0.55, 0.82);
    vec3 body = vec3(0.99, 0.82, 0.84);
    vec3 crest = vec3(1.0, 0.96, 0.9);
    vec3 c = lit > 0.78 ? crest : lit > 0.55 ? body : shadow;
    // a soft core shadow under each crown, so the bands do not read as stickers
    c = mix(c, shadow, smoothstep(0.55, 0.35, lit) * 0.35);
    // silver lining: the edge that faces the sun burns gold, brighter when the sun is right behind
    float edge = step(toward, 0.5);
    c = mix(c, vec3(1.25, 1.05, 0.85) * (1.0 + vSunNear * 1.1), edge * 0.9);
    vec3 night = lit > 0.74 ? vec3(0.42, 0.46, 0.78) : lit > 0.5 ? vec3(0.24, 0.26, 0.52) : vec3(0.1, 0.11, 0.26);
    night = mix(night, vec3(0.6, 0.65, 1.0), edge * 0.6);
    c = mix(c, night, uNight);
    gl_FragColor = vec4(withFog(toLin(c), vDist * 0.7), 1.0);
  }
`

export interface CloudSpot {
  x: number
  y: number
  z: number
  s: number
  v?: number
}

export default function Clouds({ spots }: { spots: CloudSpot[] }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const { geo, mat } = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1, 1)
    const aVar = new Float32Array(spots.length * 2)
    spots.forEach((s, i) => (aVar[i * 2] = s.v ?? i % 4))
    geo.setAttribute('aVar', new THREE.InstancedBufferAttribute(aVar, 2))
    const mat = new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      uniforms: {
        uMap: { value: paint() },
        uSun: world.uSun,
        uNight: world.uNight,
        uFogNear: world.uFogNear,
        uFogFar: world.uFogFar,
      },
    })
    return { geo, mat }
  }, [spots])

  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const o = new THREE.Object3D()
    spots.forEach((s, i) => {
      o.position.set(s.x, s.y, s.z)
      o.scale.set(s.s * 2, s.s, 1)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  }, [spots])

  return <instancedMesh ref={ref} args={[geo, mat, spots.length]} frustumCulled={false} />
}

/** where the clouds stand: a far ring on the horizon, a middle field, and a bank the camera flies through */
export function cloudSpots(low: boolean): CloudSpot[] {
  const r = rng(3)
  const out: CloudSpot[] = []
  const far = low ? 14 : 26
  for (let i = 0; i < far; i++) {
    const a = (i / far) * Math.PI * 2 + r() * 0.2
    const d = 650 + r() * 300
    out.push({ x: Math.sin(a) * d, y: -10 + r() * 40, z: Math.cos(a) * d, s: 110 + r() * 140 })
  }
  const mid = low ? 10 : 20
  for (let i = 0; i < mid; i++) {
    const a = r() * Math.PI * 2
    const d = 220 + r() * 300
    out.push({ x: Math.sin(a) * d, y: -6 + r() * 20, z: Math.cos(a) * d - 60, s: 45 + r() * 60 })
  }
  // the bank of the cold open
  for (let i = 0; i < (low ? 8 : 14); i++) {
    out.push({ x: (r() - 0.5) * 130, y: -4 + r() * 20, z: 175 + r() * 130, s: 14 + r() * 20 })
  }
  return out
}
