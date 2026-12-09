/**
 * The look of Episode 01: one dusk, painted. Every material in the world reads
 * the same sun, the same horizon and the same night, so a shot never contradicts
 * another. Cel shading is three bands and a rim of light on the edge facing the
 * sun; outlines are an inverted hull that fades with the distance, like ink on a
 * painted background.
 */
import * as THREE from 'three'

export const SUN = new THREE.Vector3(-0.32, 0.1, -1).normalize()

/** shared uniforms: the director writes them once a frame, every material reads them */
export const world = {
  uTime: { value: 0 },
  /** 0 dusk, 1 night */
  uNight: { value: 0 },
  uSun: { value: SUN },
  uFogNear: { value: 120 },
  uFogFar: { value: 900 },
}

export const C = {
  zenith: '#1b2353',
  high: '#4b4a92',
  mid: '#b07aa6',
  horizon: '#ffb08a',
  sun: '#fff0c4',
  ink: '#1c1a3a',
  nightZenith: '#050817',
  nightHorizon: '#1b2148',
}

/** the fog / horizon colour at dusk and at night, mixed in GLSL */
export const LIN_GLSL = /* glsl */ `
  vec3 toLin(vec3 c) { return pow(max(c, vec3(0.0)), vec3(2.2)); }
`

export const FOG_GLSL = /* glsl */ `
  ${LIN_GLSL}
  uniform float uNight;
  uniform float uFogNear;
  uniform float uFogFar;
  vec3 horizonAt(float night) {
    return toLin(mix(vec3(1.0, 0.72, 0.6), vec3(0.12, 0.14, 0.3), night));
  }
  vec3 withFog(vec3 col, float dist) {
    float f = smoothstep(uFogNear, uFogFar, dist);
    return mix(col, horizonAt(uNight) * mix(0.92, 1.0, uNight), f * f * (3.0 - 2.0 * f));
  }
`

const TOON_VERT = /* glsl */ `
  varying vec3 vN;
  varying vec3 vW;
  varying vec2 vUv;
  varying vec3 vTint;
  varying float vH;
  void main() {
    vec4 p = vec4(position, 1.0);
    vec3 n = normal;
    vTint = vec3(1.0);
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
      n = mat3(instanceMatrix) * n;
    #endif
    #ifdef USE_INSTANCING_COLOR
      vTint = instanceColor;
    #endif
    vec4 w = modelMatrix * p;
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * n);
    vUv = uv;
    vH = position.y;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`

const TOON_FRAG = /* glsl */ `
  uniform vec3 uLit;
  uniform vec3 uShade;
  uniform vec3 uDeep;
  uniform vec3 uRimCol;
  uniform vec3 uSun;
  uniform vec3 uGlowCol;
  uniform float uGlow;
  uniform float uWindows;
  uniform float uTime;
  ${FOG_GLSL}
  varying vec3 vN;
  varying vec3 vW;
  varying vec2 vUv;
  varying vec3 vTint;
  varying float vH;
  void main() {
    vec3 n = normalize(vN);
    vec3 v = normalize(cameraPosition - vW);
    float d = dot(n, normalize(uSun + vec3(0.0, 0.35, 0.0)));
    // three bands, hard edges, the way a background painter would block it in
    float band = d > 0.38 ? 1.0 : d > -0.05 ? 0.55 : 0.0;
    vec3 lit = uLit * vTint;
    vec3 col = band > 0.9 ? lit : band > 0.5 ? mix(uShade * vTint, lit, 0.35) : uDeep * mix(vec3(1.0), vTint, 0.4);
    // the sky fills the shadows from above
    col += vec3(0.01, 0.008, 0.03) * max(n.y, 0.0);
    // rim: the edge turned to the sun catches it
    float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    float back = max(dot(-v, uSun), 0.0);
    col += uRimCol * step(0.42, rim) * (0.35 + 0.9 * back) * (1.0 - uNight * 0.6);
    // night: the world goes blue
    col = mix(col, col * vec3(0.16, 0.2, 0.42), uNight * 0.85);
    // windows: lit strips that come on with the evening
    if (uWindows > 0.0) {
      float rows = step(0.55, fract(vUv.y * 7.0)) * step(0.2, fract(vUv.x * 4.0)) * step(fract(vUv.x * 4.0), 0.8);
      float flick = 0.75 + 0.25 * sin(uTime * 2.0 + floor(vW.y * 0.5) * 3.1 + floor(vW.x * 0.3));
      col += uGlowCol * rows * uWindows * flick * (0.35 + 1.4 * uNight);
    }
    col += uGlowCol * uGlow;
    gl_FragColor = vec4(withFog(col, length(cameraPosition - vW)), 1.0);
  }
`

const INK_VERT = /* glsl */ `
  uniform float uWidth;
  uniform float uRadial;
  varying vec3 vW;
  void main() {
    vec3 dir = mix(normal, normalize(position + 1e-5), uRadial);
    vec4 p = vec4(position + dir * uWidth, 1.0);
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
    #endif
    vec4 w = modelMatrix * p;
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`
const INK_FRAG = /* glsl */ `
  uniform vec3 uInk;
  ${FOG_GLSL}
  varying vec3 vW;
  void main() {
    float dist = length(cameraPosition - vW);
    // ink thins out with distance, so the far world reads as painted, not drawn
    vec3 c = mix(uInk, horizonAt(uNight) * 0.7, smoothstep(60.0, 420.0, dist));
    gl_FragColor = vec4(withFog(c, dist), 1.0);
  }
`

export interface ToonOpts {
  lit: string
  shade?: string
  deep?: string
  rim?: string
  glow?: string
  glowAmt?: number
  windows?: number
}

export function toon(o: ToonOpts) {
  const lit = new THREE.Color(o.lit)
  const shade = new THREE.Color(o.shade ?? '#a595c6')
  const deep = new THREE.Color(o.deep ?? '#6d6299')
  return new THREE.ShaderMaterial({
    vertexShader: TOON_VERT,
    fragmentShader: TOON_FRAG,
    uniforms: {
      uLit: { value: lit },
      uShade: { value: shade },
      uDeep: { value: deep },
      uRimCol: { value: new THREE.Color(o.rim ?? '#ffd6a1') },
      uGlowCol: { value: new THREE.Color(o.glow ?? '#ffc46b') },
      uGlow: { value: o.glowAmt ?? 0 },
      uWindows: { value: o.windows ?? 0 },
      uSun: world.uSun,
      uTime: world.uTime,
      uNight: world.uNight,
      uFogNear: world.uFogNear,
      uFogFar: world.uFogFar,
    },
  })
}

export function ink(width = 0.18, radial = false) {
  return new THREE.ShaderMaterial({
    vertexShader: INK_VERT,
    fragmentShader: INK_FRAG,
    side: THREE.BackSide,
    uniforms: {
      uWidth: { value: width },
      uRadial: { value: radial ? 1 : 0 },
      uInk: { value: new THREE.Color(C.ink) },
      uNight: world.uNight,
      uFogNear: world.uFogNear,
      uFogFar: world.uFogFar,
    },
  })
}

/** additive glow material for beams, rails and light: HDR so the bloom picks it up */
export function glow(color: string, strength = 2.5, opacity = 1) {
  const c = new THREE.Color(color).multiplyScalar(strength)
  return new THREE.MeshBasicMaterial({
    color: c,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  })
}

/** deterministic randomness, so the world is the same world on every visit */
export function rng(seed = 7) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const NOISE_GLSL = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; }
    return v;
  }
`
