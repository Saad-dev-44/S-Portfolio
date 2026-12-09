'use client'
/** The sea of cloud the whole world floats on: banded like a painted background, lit by the low sun. */
import { useMemo } from 'react'
import * as THREE from 'three'
import { FOG_GLSL, NOISE_GLSL, world } from './look'

const vert = /* glsl */ `
  varying vec3 vW;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`
const frag = /* glsl */ `
  uniform vec3 uSun;
  uniform float uTime;
  ${FOG_GLSL}
  ${NOISE_GLSL}
  varying vec3 vW;
  float field(vec2 p) {
    vec2 drift = vec2(uTime * 0.6, uTime * 0.25);
    float big = fbm((p + drift) * 0.0045);
    float small = fbm((p + drift * 1.6) * 0.022);
    return big * 0.85 + small * 0.18;
  }
  void main() {
    vec2 p = vW.xz;
    float h = field(p);
    float e = 1.5;
    vec3 n = normalize(vec3(field(p - vec2(e, 0.0)) - field(p + vec2(e, 0.0)), 0.03, field(p - vec2(0.0, e)) - field(p + vec2(0.0, e))));
    float l = dot(n, normalize(uSun + vec3(0.0, 0.25, 0.0)));
    // banded: lavender shadow, rose body, a peach crest where the sun hits
    vec3 deep = vec3(0.6, 0.52, 0.8);
    vec3 body = vec3(0.96, 0.75, 0.8);
    vec3 crest = vec3(1.0, 0.9, 0.82);
    float t = h * 1.1 + l * 0.9;
    vec3 c = t > 0.92 ? crest : t > 0.62 ? body : deep;
    c = mix(c, body, 0.3);
    // the road of light toward the sun
    vec3 v = normalize(vW - cameraPosition);
    float road = pow(max(dot(normalize(vec3(v.x, 0.0, v.z)), normalize(vec3(uSun.x, 0.0, uSun.z))), 0.0), 40.0);
    c += vec3(1.0, 0.78, 0.5) * road * step(0.7, t) * 0.6;
    // night: moonlit blue, crests faintly silver
    vec3 night = t > 0.92 ? vec3(0.3, 0.34, 0.62) : t > 0.62 ? vec3(0.2, 0.22, 0.45) : vec3(0.14, 0.15, 0.34);
    c = mix(c, night, uNight);
    gl_FragColor = vec4(withFog(toLin(c), length(cameraPosition - vW)), 1.0);
  }
`

export default function Sea() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        uniforms: {
          uSun: world.uSun,
          uTime: world.uTime,
          uNight: world.uNight,
          uFogNear: world.uFogNear,
          uFogFar: world.uFogFar,
        },
      }),
    [],
  )
  return (
    <mesh material={mat} rotation-x={-Math.PI / 2} position-y={-2}>
      <planeGeometry args={[4000, 4000, 1, 1]} />
    </mesh>
  )
}
