'use client'
/** The sky: a painted dusk with a low sun, streaks of high cloud, and stars when night comes. */
import { useMemo } from 'react'
import * as THREE from 'three'
import { LIN_GLSL, NOISE_GLSL, world } from './look'

const vert = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;
  }
`
const frag = /* glsl */ `
  uniform vec3 uSun;
  uniform float uNight;
  uniform float uTime;
  varying vec3 vDir;
  ${NOISE_GLSL}
  ${LIN_GLSL}
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    // dusk: gold at the horizon, rose, violet, then deep blue overhead
    vec3 c = mix(vec3(1.0, 0.72, 0.52), vec3(0.95, 0.55, 0.58), smoothstep(0.0, 0.08, h));
    c = mix(c, vec3(0.55, 0.42, 0.72), smoothstep(0.06, 0.22, h));
    c = mix(c, vec3(0.2, 0.22, 0.5), smoothstep(0.2, 0.55, h));
    c = mix(c, vec3(0.09, 0.11, 0.3), smoothstep(0.5, 1.0, h));
    // below the horizon: the haze over the sea of cloud
    c = mix(c, vec3(1.0, 0.7, 0.58), smoothstep(0.0, -0.08, h));
    float s = max(dot(d, uSun), 0.0);
    // the sun, its halo and the wash it throws across the horizon
    c += vec3(1.0, 0.62, 0.35) * pow(s, 6.0) * 0.55;
    c += vec3(1.0, 0.8, 0.55) * pow(s, 60.0) * 0.9;
    c += vec3(4.0, 3.6, 2.8) * smoothstep(0.9993, 0.9997, s);
    // high streaks of cirrus, lit from beneath
    vec2 q = d.xz / max(h + 0.18, 0.05);
    float cir = fbm(vec2(q.x * 0.9 + uTime * 0.004, q.y * 3.2));
    cir = smoothstep(0.52, 0.78, cir) * smoothstep(0.03, 0.18, h) * (1.0 - smoothstep(0.45, 0.8, h));
    vec3 cirCol = mix(vec3(1.0, 0.78, 0.66), vec3(1.0, 0.92, 0.75), pow(s, 3.0));
    c = mix(c, cirCol, cir * 0.55);
    // night
    vec3 n = mix(vec3(0.1, 0.12, 0.27), vec3(0.015, 0.025, 0.08), smoothstep(-0.02, 0.6, h));
    n += vec3(0.25, 0.2, 0.5) * pow(max(dot(d, uSun), 0.0), 3.0) * 0.4;
    vec2 g = d.xz / (abs(h) + 0.3) * 160.0;
    float star = step(0.9965, hash(floor(g))) * smoothstep(0.05, 0.3, h);
    float tw = 0.6 + 0.4 * sin(uTime * 3.0 + hash(floor(g) + 3.0) * 30.0);
    n += vec3(1.4, 1.35, 1.6) * star * tw;
    n = mix(n, vec3(0.35, 0.3, 0.6), cir * 0.25);
    c = mix(c, n, uNight);
    gl_FragColor = vec4(toLin(c), 1.0);
  }
`

export default function Sky() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { uSun: world.uSun, uNight: world.uNight, uTime: world.uTime },
      }),
    [],
  )
  return (
    <mesh material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[1500, 48, 24]} />
    </mesh>
  )
}
