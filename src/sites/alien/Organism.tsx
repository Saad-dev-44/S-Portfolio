'use client'
/**
 * The alien's machine has no case. What runs the OS is alive: a few thousand
 * points that hold a shape the way a swarm does, breathe on a slow heartbeat,
 * lean toward the pointer and flare whenever a process starts.
 */
import { Canvas, useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { AdditiveBlending, BufferAttribute, BufferGeometry, ShaderMaterial, type Points } from 'three'
import { isBuild, isTool, os, topWin, type WinId } from './os'

/** Each app asks the organism for a shape. */
function shapeFor(id: WinId | undefined): number {
  if (!id) return 0
  if (isBuild(id) || id === 'specimens') return 4
  if (isTool(id) || id === 'apps') return 1
  if (id === 'sequence') return 2
  if (id === 'exchange' || id === 'channels') return 3
  return 0
}

const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`

const VERT = /* glsl */ `
uniform float uTime; uniform float uPulse; uniform float uPx; uniform vec2 uPointer;
uniform float uForm; uniform float uShape; uniform float uPrev; uniform float uMorph;
attribute float aSeed;
varying float vA; varying vec3 vC;
${NOISE}
mat3 rotY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
/* the shapes it can hold: 0 organism, 1 torus, 2 double helix, 3 galaxy, 4 lattice */
vec3 shapeOf(float k, vec3 n, float t, float field, float fine, float beat){
  if (k < .5) {
    float r = 1. + field*.26 + fine*.05 + beat*.05;
    if (aSeed < .14) r = .34 + beat*.08 + fine*.04;
    if (aSeed > .9) { float q = fract(t*.11 + aSeed*13.); r += q*q*(1.6 + uPulse) * smoothstep(.0,.4,field+.3); }
    return n*r;
  }
  if (k < 1.5) {
    float u = atan(n.z, n.x);
    float v = asin(clamp(n.y, -1., 1.))*2. + t*.5;
    float R = .98 + field*.07; float r = .32 + fine*.04 + beat*.03;
    return vec3((R + r*cos(v))*cos(u), r*sin(v), (R + r*cos(v))*sin(u));
  }
  if (k < 2.5) {
    float h = n.y; float a = h*6.5 + t*.7 + (aSeed > .5 ? 3.14159 : 0.);
    float rr = .52 + fine*.04;
    if (aSeed > .46 && aSeed < .54) { float m = fract(aSeed*97.)*2. - 1.; return vec3(cos(a)*rr*m, h*1.45, sin(a)*rr*m); }
    return vec3(cos(a)*rr, h*1.45, sin(a)*rr) + n*.035;
  }
  if (k < 3.5) {
    float rad = pow(fract(aSeed*7.31), .55)*1.55;
    float arm = floor(fract(aSeed*3.7)*3.);
    float a = arm*2.0944 + rad*2.7 + t*.16;
    if (aSeed < .14) return n*(.22 + beat*.05);
    return vec3(cos(a)*rad, fine*.07, sin(a)*rad) + n*.07*(1.6 - rad);
  }
  vec3 c = n / max(max(abs(n.x), abs(n.y)), abs(n.z));
  return c*(.74 + beat*.03) + n*fine*.025;
}

void main(){
  vec3 n = normalize(position);
  float t = uTime;
  float beat = pow(sin(t*1.3)*.5+.5, 10.);
  float field = snoise(n*1.6 + vec3(0., t*.18, t*.11));
  float fine = snoise(n*5. + t*.35);
  vec3 a = shapeOf(uPrev, n, t, field, fine, beat);
  vec3 b = shapeOf(uShape, n, t, field, fine, beat);
  float m = smoothstep(0., 1., clamp(uMorph*1.5 - aSeed*.5, 0., 1.));
  vec3 p = mix(a, b, m);
  p += n * uPulse * .22 * sin(aSeed*40. + t*6.);
  // first contact: it gathers itself out of scattered dust
  vec3 drift = vec3(sin(aSeed*91.7), cos(aSeed*53.3), sin(aSeed*17.9 + 1.));
  vec3 scatter = normalize(n + drift) * (2.4 + fract(aSeed*13.1)*5.) + drift*sin(t*.3 + aSeed*9.)*.3;
  float f = smoothstep(0., 1., clamp(uForm*1.7 - fract(aSeed*7.7)*.7, 0., 1.));
  p = mix(scatter, p, f);
  p = rotY(t*.07 + uPointer.x*.6) * rotX(.25 - uPointer.y*.4) * p;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  float size = aSeed < .14 ? 2.6 : (aSeed > .9 ? 1.6 : 1.1 + aSeed*1.3);
  gl_PointSize = size * uPx * (11. / -mv.z);
  float face = dot(normalize(p), vec3(0.,0.,1.))*.5+.5;
  vA = (aSeed < .14 ? 1. : .35 + face*.75) * (1. + uPulse*.8) * (.25 + .75*f);
  vec3 mint = vec3(.24,1.,.82); vec3 violet = vec3(.56,.49,1.); vec3 hot = vec3(1.,.42,.86);
  vC = mix(mint, violet, smoothstep(-.4,.6,field));
  vC = mix(vC, hot, (aSeed > .9 ? .5 : 0.) + beat*(aSeed < .14 ? .6 : 0.));
}`

const FRAG = /* glsl */ `
varying float vA; varying vec3 vC;
void main(){
  float d = length(gl_PointCoord - .5);
  float a = smoothstep(.5, 0., d);
  gl_FragColor = vec4(vC * a, a * vA);
}`

function fibonacci(n: number) {
  const pos = new Float32Array(n * 3)
  const seed = new Float32Array(n)
  const g = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2
    const r = Math.sqrt(1 - y * y)
    pos[i * 3] = Math.cos(g * i) * r
    pos[i * 3 + 1] = y
    pos[i * 3 + 2] = Math.sin(g * i) * r
    // a cheap hash: deterministic, evenly spread, no visible banding
    seed[i] = (Math.sin(i * 12.9898) * 43758.5453) % 1
    if (seed[i] < 0) seed[i] += 1
  }
  return { pos, seed }
}

function Swarm({ count }: { count: number }) {
  const ref = useRef<Points>(null)
  const pulse = useRef(0)
  const seen = useRef(os.get().pulse)
  const { geo, mat } = useMemo(() => {
    const { pos, seed } = fibonacci(count)
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(pos, 3))
    geo.setAttribute('aSeed', new BufferAttribute(seed, 1))
    const mat = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPulse: { value: 0 },
        uPx: { value: 1 },
        uPointer: { value: [0, 0] },
        uForm: { value: 0 },
        uShape: { value: 0 },
        uPrev: { value: 0 },
        uMorph: { value: 1 },
      },
    })
    return { geo, mat }
  }, [count])

  useFrame((s, dt) => {
    const p = os.get().pulse
    if (p !== seen.current) {
      seen.current = p
      pulse.current = 1
    }
    pulse.current = Math.max(0, pulse.current - dt * 0.9)
    const m = ref.current?.material as ShaderMaterial | undefined
    if (!m) return
    const u = m.uniforms
    u.uTime.value = s.clock.elapsedTime
    const st = os.get()
    if (st.booted) u.uForm.value = Math.min(1, u.uForm.value + dt / 2.6)
    const want = shapeFor(topWin()?.id)
    if (want !== u.uShape.value) {
      u.uPrev.value = u.uMorph.value > 0.5 ? u.uShape.value : u.uPrev.value
      u.uShape.value = want
      u.uMorph.value = 0
    }
    u.uMorph.value = Math.min(1, u.uMorph.value + dt / 1.6)
    u.uPulse.value = pulse.current * pulse.current
    u.uPx.value = s.viewport.dpr
    const pt = u.uPointer.value as number[]
    pt[0] += (s.pointer.x - pt[0]) * Math.min(1, dt * 1.5)
    pt[1] += (s.pointer.y - pt[1]) * Math.min(1, dt * 1.5)
  })
  return <points ref={ref} geometry={geo} material={mat} />
}

export default function Organism({ low }: { low: boolean }) {
  return (
    <Canvas
      className="as-organism__gl"
      dpr={low ? [1, 1.25] : [1, 2]}
      camera={{ position: [0, 0, 3.7], fov: 45 }}
      gl={{ antialias: false, alpha: true, powerPreference: 'high-performance' }}
      eventSource={typeof document === 'undefined' ? undefined : document.body}
      eventPrefix="client"
    >
      <Swarm count={low ? 9000 : 22000} />
    </Canvas>
  )
}
