'use client'
/**
 * A white studio and one black object: your profile, grown from the way you
 * move. Faster hands make sharper edges; hesitation makes it restless.
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import { useEffect, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import type { Traits } from './traits'

const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`

/** The form: one displaced icosphere and a scanning ring, driven by the traits. */
class Form {
  uniforms = { uTime: { value: 0 }, uAmp: { value: 0.12 }, uFreq: { value: 1.4 }, uSpike: { value: 0 } }
  amp = 0.12
  freq = 1.4
  spike = 0
  root = new THREE.Group()
  mesh: THREE.Mesh
  ring: THREE.Mesh
  constructor() {
    const m = new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: 0.22, metalness: 0.35, flatShading: true })
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.uniforms)
      sh.vertexShader = sh.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uTime; uniform float uAmp; uniform float uFreq; uniform float uSpike;
${NOISE}`,
        )
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed = position;
float n = snoise(position * uFreq + vec3(0.0, uTime * 0.25, 0.0));
float s = pow(max(0.0, snoise(position * 3.1 + uTime * 0.1)), 3.0) * uSpike;
transformed += normal * (n * uAmp + s);`,
        )
    }
    this.mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 48), m)
    this.mesh.position.set(0, 1.55, 0)
    this.mesh.castShadow = true
    this.ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.006, 6, 120),
      new THREE.MeshBasicMaterial({ color: '#e10600', toneMapped: false }),
    )
    this.ring.rotation.x = Math.PI / 2
    this.root.add(this.mesh, this.ring)
  }
  update(T: Traits, time: number, dt: number) {
    T.tick()
    const k = Math.min(1, dt * 1.5)
    this.amp += (0.1 + Math.min(0.32, T.speed / 4000) + Math.min(0.1, T.pauses * 0.01) - this.amp) * k
    this.freq += (1.2 + Math.min(2.6, T.jitter * 0.45) - this.freq) * k
    this.spike += (Math.min(0.6, T.clicks * 0.06 + T.scrollSpeed / 12000) - this.spike) * k
    const u = this.uniforms
    u.uTime.value = time
    u.uAmp.value = this.amp
    u.uFreq.value = this.freq
    u.uSpike.value = this.spike
    this.mesh.rotation.y += dt * (0.12 + Math.min(0.8, T.speed / 3000))
    this.mesh.rotation.x = Math.sin(time * 0.2) * 0.15
    const y = 1.55 + Math.sin(time * 0.9) * 1.05
    this.ring.position.y = y
    this.ring.scale.setScalar(Math.sqrt(Math.max(0.05, 1.2 ** 2 - (y - 1.55) ** 2)) + 0.18)
  }
  dispose() {
    this.mesh.geometry.dispose()
    ;(this.mesh.material as THREE.Material).dispose()
    this.ring.geometry.dispose()
    ;(this.ring.material as THREE.Material).dispose()
  }
}

function Sculpture({ t }: { t: RefObject<Traits> }) {
  const f = useRef<Form>(null)
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    const F = new Form()
    f.current = F
    scene.add(F.root)
    return () => {
      scene.remove(F.root)
      F.dispose()
      f.current = null
    }
  }, [scene])
  useFrame((state, dt) => {
    if (f.current && t.current) f.current.update(t.current, state.clock.elapsedTime, Math.min(dt, 0.1))
  })
  return null
}

const want = new THREE.Vector3()
function Rig({ wide }: { wide: boolean }) {
  useFrame((state, dt) => {
    const cam = state.camera as THREE.PerspectiveCamera
    want.set(state.pointer.x * 0.5, 1.9 + state.pointer.y * 0.25, wide ? 6.6 : 9.4)
    cam.position.lerp(want, Math.min(1, dt * 2))
    cam.lookAt(0, wide ? 1.45 : 1.15, 0)
    const { width: w, height: h } = state.size
    // desktop: the form sits right of the text column; narrow: above the cards
    cam.setViewOffset(w, h, wide ? -w * 0.2 : 0, wide ? 0 : h * 0.22, w, h)
  })
  return null
}

export default function SubjectScene({ t, wide }: { t: RefObject<Traits>; wide: boolean }) {
  return (
    <Canvas dpr={[1, 1.75]} camera={{ position: [0, 1.9, 6.4], fov: 34 }} shadows="percentage" gl={{ antialias: true }}>
      <color attach="background" args={['#f2f2f0']} />
      <fog attach="fog" args={['#f2f2f0', 9, 22]} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[3, 6, 4]} intensity={2.2} castShadow shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[-4, 2, -3]} intensity={1.2} color="#ffffff" />
      <spotLight position={[0, 6, -3]} angle={0.5} penumbra={1} intensity={30} color="#ff2a1a" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#f2f2f0" roughness={1} />
      </mesh>
      <ContactShadows position={[0, 0.002, 0]} opacity={0.55} scale={8} blur={2.4} far={3} />
      <Sculpture t={t} />
      <Rig wide={wide} />
    </Canvas>
  )
}
