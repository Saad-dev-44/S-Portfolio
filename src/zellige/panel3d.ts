/**
 * The panel as reusable parts: one tile geometry (every piece, one draw call),
 * the glaze material with the assembly / exploded-view vertex shader, and the
 * brass frame + lime bed. Used by the standalone instrument (Assembly) and by
 * the palace (World), where the panel is the gate you walk through.
 */
import * as THREE from 'three'
import { archPolygon, buildSolid, offsetConvex, type Arch } from './solid'
import type { Palette } from './geometry'

export const NIGHT: Palette = {
  id: 'night',
  name: 'Nuit',
  ground: '#0e0e10',
  c1: '#8f2116',
  c2: '#ddd5c4',
  c3: '#b8913f',
  strip: '#050506',
  grout: '#1d1b18',
}

export const ARCH: Arch = { hw: 4.6, spring: 4.4, rise: 5.9, y0: -6.2 }
export const GAP = 4.4 // layer separation in the exploded view
export const FRAME_W = 0.95
export const MID_Y = (ARCH.y0 + ARCH.spring + ARCH.rise) / 2

export type PanelUniforms = { intro: { value: number }; split: { value: number }; open?: { value: number } }

export function makeSolid() {
  return buildSolid({ tiling: '488', palette: NIGHT, arch: ARCH })
}

export function makePanelGeometry(solid: ReturnType<typeof makeSolid>) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(solid.position, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(solid.normal, 3))
  g.setAttribute('color', new THREE.BufferAttribute(solid.color, 3))
  g.setAttribute('aCenter', new THREE.BufferAttribute(solid.center, 3))
  g.setAttribute('aSeed', new THREE.BufferAttribute(solid.seed, 2))
  // bounds must cover the exploded state or the panel gets culled mid-flight
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, MID_Y, 6), 40)
  return g
}

export function makeTileMaterial(u: PanelUniforms) {
  const m = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.3,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    ior: 1.52,
    specularIntensity: 0.6,
  })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uIntro = u.intro
    sh.uniforms.uSplit = u.split
    sh.uniforms.uGap = { value: GAP }
    sh.uniforms.uOpen = u.open ?? { value: 0 }
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        attribute vec3 aCenter;
        attribute vec2 aSeed;
        uniform float uIntro;
        uniform float uSplit;
        uniform float uGap;
        uniform float uOpen;
        mat3 rotAxis(vec3 a, float t) {
          float s = sin(t), c = cos(t), o = 1.0 - c;
          return mat3(
            o*a.x*a.x + c,     o*a.x*a.y + a.z*s, o*a.z*a.x - a.y*s,
            o*a.x*a.y - a.z*s, o*a.y*a.y + c,     o*a.y*a.z + a.x*s,
            o*a.z*a.x + a.y*s, o*a.y*a.z - a.x*s, o*a.z*a.z + c);
        }`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        /* glsl */ `
        float tl = clamp(uIntro * 1.7 - aSeed.y * 0.7, 0.0, 1.0);
        float settle = 1.0 - pow(1.0 - tl, 4.0);
        float e = 1.0 - settle;
        vec3 axis = normalize(vec3(sin(aSeed.x * 71.0), cos(aSeed.x * 37.0), 0.5 * sin(aSeed.x * 13.0) + 0.001));
        mat3 R = rotAxis(axis, e * (2.5 + aSeed.x * 4.0) + uOpen * (0.9 + aSeed.x * 1.8));
        vec3 objectNormal = R * vec3(normal);`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        vec3 c0 = vec3(aCenter.xy, 0.0);
        vec3 transformed = R * (position - c0) + c0;
        vec2 away = aCenter.xy - vec2(0.0, ${MID_Y.toFixed(3)});
        transformed.xy += away * e * (0.35 + aSeed.x * 0.5);
        transformed.z += e * (7.0 + aSeed.x * 11.0);
        transformed.z += uSplit * aCenter.z * uGap;
        // the panel opens for the walker: every piece parts from the centre line
        transformed.xy += normalize(away + vec2(0.0001)) * uOpen * (6.5 + aSeed.x * 6.0);
        transformed.z += uOpen * aSeed.x * 4.0;`,
      )
  }
  return m
}

export function shapeOf(pts: [number, number][]) {
  const s = new THREE.Shape()
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
  s.closePath()
  return s
}

export function makeFrameParts() {
  const outline = archPolygon(ARCH, 40)
  const outer = shapeOf(offsetConvex(outline, FRAME_W))
  outer.holes.push(new THREE.Path(offsetConvex(outline, -0.1).map(([x, y]) => new THREE.Vector2(x, y))))
  const frame = new THREE.ExtrudeGeometry(outer, {
    depth: 0.5,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.09,
    bevelSegments: 3,
  })
  const bed = new THREE.ExtrudeGeometry(shapeOf(offsetConvex(outline, FRAME_W * 0.7)), {
    depth: 0.45,
    bevelEnabled: false,
  })
  bed.translate(0, 0, -0.45)
  const loop = new THREE.BufferGeometry().setFromPoints(
    offsetConvex(outline, 0.02).map(([x, y]) => new THREE.Vector3(x, y, 0.02)),
  )
  const draftMat = new THREE.LineBasicMaterial({ color: '#f0452e', transparent: true, opacity: 0, depthWrite: false })
  return { frame, bed, loop, draftMat, outline }
}
