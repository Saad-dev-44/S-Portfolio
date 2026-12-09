'use client'
/**
 * The alien's machine has no case. What runs the OS is alive: a few thousand
 * points that hold a shape the way a swarm does, breathe on a slow heartbeat,
 * lean toward the pointer and flare whenever a process starts.
 */
import { Canvas, useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { AdditiveBlending, BufferAttribute, BufferGeometry, ShaderMaterial, type Points } from 'three'
import { os } from './os'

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
attribute float aSeed;
varying float vA; varying vec3 vC;
${NOISE}
mat3 rotY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
void main(){
  vec3 n = normalize(position);
  float t = uTime;
  float beat = pow(sin(t*1.3)*.5+.5, 10.);
  float field = snoise(n*1.6 + vec3(0., t*.18, t*.11));
  float fine = snoise(n*5. + t*.35);
  float r = 1. + field*.26 + fine*.05 + beat*.05 + uPulse*.22*sin(aSeed*40. + t*6.);
  // the nucleus: a dense core that beats
  if (aSeed < .14) r = .34 + beat*.08 + fine*.04;
  // filaments: a few points stream out along the field and fall back
  if (aSeed > .9) { float k = fract(t*.11 + aSeed*13.); r += k*k*(1.6 + uPulse) * smoothstep(.0,.4,field+.3); }
  vec3 p = n*r;
  p = rotY(t*.07 + uPointer.x*.6) * rotX(.25 - uPointer.y*.4) * p;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  float size = aSeed < .14 ? 2.6 : (aSeed > .9 ? 1.6 : 1.1 + aSeed*1.3);
  gl_PointSize = size * uPx * (11. / -mv.z);
  float face = dot(normalize(p), vec3(0.,0.,1.))*.5+.5;
  vA = (aSeed < .14 ? 1. : .35 + face*.75) * (1. + uPulse*.8);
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
