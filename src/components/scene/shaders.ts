/**
 * The monolith shader.
 *
 * Geometry: a unit icosphere is re-projected onto a superellipsoid (the `k`
 * exponent morphs it from a pebble at k = 2 to a near-cube monolith at k ≈ 8),
 * stretched into architectural proportions, twisted around Y and finally
 * displaced by two octaves of simplex noise — the "liquid" in liquid metal.
 * Normals are rebuilt in the vertex shader by finite differences, so lighting
 * stays exact however hard the surface is deformed.
 *
 * Shading: black chrome. No environment map — reflections sample a procedural
 * photo studio (a key softbox, a champagne rim strip, a top panel and a crisp
 * horizon line), so the look is fully art-directed and costs a handful of ALU.
 */

const simplex = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+10.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);
  const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;
  vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;
  vec4 s1=floor(b1)*2.0+1.0;
  vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  m=m*m;
  return 105.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
`

export const monolithVertex = /* glsl */ `
uniform float uTime;
uniform float uK;
uniform float uTwist;
uniform float uAmp;
uniform float uFreq;
uniform vec3 uProportion;

varying vec3 vNormalW;
varying vec3 vPosW;
varying float vRelief;

${simplex}

vec3 deform(vec3 n, out float relief){
  vec3 a = max(abs(n), vec3(1e-4));
  float len = pow(pow(a.x, uK) + pow(a.y, uK) + pow(a.z, uK), 1.0 / uK);
  vec3 p = (n / len) * uProportion;

  float ang = p.y * uTwist;
  float c = cos(ang), s = sin(ang);
  p.xz = mat2(c, -s, s, c) * p.xz;

  float t = uTime;
  float n1 = snoise(p * uFreq + vec3(0.0, t * 0.16, t * 0.07));
  float n2 = snoise(p * uFreq * 2.1 - vec3(t * 0.09)) * 0.1;
  relief = n1 + n2;
  return p + n * relief * uAmp;
}

void main(){
  vec3 n = normalize(position);
  vec3 helper = abs(n.y) < 0.98 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t = normalize(cross(n, helper));
  vec3 b = normalize(cross(n, t));

  float relief, r1, r2;
  const float e = 0.0035;
  vec3 p  = deform(n, relief);
  vec3 pt = deform(normalize(n + t * e), r1);
  vec3 pb = deform(normalize(n + b * e), r2);

  vec3 nrm = normalize(cross(pt - p, pb - p));
  if (dot(nrm, n) < 0.0) nrm = -nrm;

  vec4 world = modelMatrix * vec4(p, 1.0);
  vPosW = world.xyz;
  vNormalW = normalize(mat3(modelMatrix) * nrm);
  vRelief = relief;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

export const monolithFragment = /* glsl */ `
uniform float uTime;
uniform float uIntro;
uniform float uDim;
uniform vec2 uPointer;
uniform vec3 uAccent;

varying vec3 vNormalW;
varying vec3 vPosW;
varying float vRelief;

/* A procedural photo studio, sampled by reflection direction. */
vec3 studio(vec3 r){
  float az = atan(r.x, r.z);
  vec3 col = mix(vec3(0.004, 0.004, 0.006), vec3(0.03, 0.03, 0.036), smoothstep(-0.7, 0.9, r.y));

  // Key softbox — a tall strip front-right that drifts with the cursor.
  float kx = 0.85 + uPointer.x * 0.45;
  float key = smoothstep(0.2, 0.05, abs(az - kx)) * smoothstep(-0.45, 0.05, r.y) * smoothstep(0.92, 0.55, r.y);
  col += key * vec3(1.0, 0.985, 0.96) * 2.4;

  // Champagne rim strip — a razor line back-left.
  float rx = -2.05 + uPointer.x * 0.25;
  float rim = smoothstep(0.075, 0.012, abs(az - rx)) * smoothstep(-0.3, 0.35, r.y);
  col += rim * uAccent * 3.2;

  // Second, cooler strip far right for edge definition.
  float side = smoothstep(0.05, 0.01, abs(az - 2.3)) * smoothstep(-0.2, 0.5, r.y);
  col += side * vec3(0.75, 0.8, 0.9) * 1.1;

  // Top panel and a crisp horizon line.
  col += smoothstep(0.8, 0.97, r.y) * vec3(0.78, 0.8, 0.86) * (0.7 + uPointer.y * 0.25);
  col += exp(-abs(r.y - 0.02 - uPointer.y * 0.06) * 70.0) * vec3(0.55, 0.54, 0.52) * 0.45;

  // Warm floor bounce.
  col += smoothstep(-0.55, -0.95, r.y) * uAccent * 0.08;
  return col;
}

vec3 aces(vec3 x){
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main(){
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vPosW);
  float NdV = clamp(dot(N, V), 0.0, 1.0);
  vec3 R = reflect(-V, N);

  // Black chrome: low-albedo body, strongly view-dependent reflection.
  float F0 = 0.3;
  float fres = F0 + (1.0 - F0) * pow(1.0 - NdV, 5.0);
  vec3 refl = studio(R);

  vec3 body = vec3(0.010, 0.010, 0.013) + vec3(0.012, 0.011, 0.01) * smoothstep(-0.5, 1.0, vRelief);
  vec3 col = body + refl * mix(vec3(0.36), vec3(1.0), fres);

  // Champagne fresnel rim, kept thin.
  col += uAccent * pow(1.0 - NdV, 5.0) * 0.16;

  col = aces(col * 1.05) * uDim;
  col = pow(col, vec3(1.0 / 2.2));

  float alpha = smoothstep(0.0, 1.0, uIntro);
  gl_FragColor = vec4(col * alpha, alpha);
}
`

export const dustVertex = /* glsl */ `
uniform float uTime;
uniform float uSize;
uniform float uPixelRatio;
attribute float aSeed;
varying float vAlpha;

void main(){
  vec3 p = position;
  p.y += sin(uTime * 0.25 + aSeed * 6.2831) * 0.08;
  p.x += cos(uTime * 0.18 + aSeed * 12.0) * 0.05;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float twinkle = 0.55 + 0.45 * sin(uTime * (0.6 + aSeed) + aSeed * 40.0);
  vAlpha = twinkle * smoothstep(-16.0, -4.0, mv.z) * smoothstep(-1.2, -3.0, mv.z);
  gl_PointSize = uSize * uPixelRatio * (0.5 + aSeed) * (6.0 / -mv.z);
}
`

export const dustFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vAlpha;

void main(){
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(uColor, a * vAlpha * uOpacity);
}
`

export const haloVertex = /* glsl */ `
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

export const haloFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
void main(){
  float d = length(vUv - 0.5) * 2.0;
  float a = pow(smoothstep(1.0, 0.0, d), 2.4);
  gl_FragColor = vec4(uColor, a * uOpacity);
}
`
