/* The boiler of the page in 3D. Model and light are our own (made by new_look_2026-12/live3d/bake.py); library: three.js, MIT, ../js/three.LICENSE.txt */
import * as THREE from '../js/three.module.min.js';

const COMMON = `precision highp float; precision highp int; precision highp sampler2DShadow;
uniform vec3 eye; uniform vec3 sunD, sunC, hor; uniform sampler2D envT, noiseT; uniform mat4 sunM; uniform sampler2DShadow shT; uniform float shPx;
vec3 show(vec3 c){ c *= .7084; c = clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14), 0., 1.); c = mix(12.92*c, 1.055*pow(max(c, 1e-6), vec3(.41667))-.055, step(.0031308, c));
  return c + (fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5)/255.; }
vec3 haze(vec3 c, float t){ return mix(hor, c, exp(-max(0., t-45.)/115.)); }
vec3 envl(vec3 d, float l){ float x = atan(d.x, d.z)*.15915494, y = clamp(asin(clamp(d.y, -1., 1.))/3.14159265+.5, .5/24., 1.-.5/24.); return textureLod(envT, vec2(x, (y+l)/5.), 0.).rgb*2.; }
vec3 env(vec3 d, float r){ float l = r < .42 ? (r-.32)/.1 : r < .55 ? 1.+(r-.42)/.13 : 2.+(r-.55)/.25; l = clamp(l, 0., 3.); float a = floor(l); return mix(envl(d, a), envl(d, min(3., a+1.)), l-a); }
float noise(vec2 p){ return texture(noiseT, p/64.).r; }
float fbm(vec2 p){ return texture(noiseT, p/8.).g; }
float hsh(vec2 p){ return fract(sin(dot(p, vec2(12.71, 31.17)))*437.585); }
float line(float e, float w, float f){ return clamp((w-e)/max(f, 1e-5)+.5, 0., 1.)*min(1., 2.*w/max(f, 1e-5)); }   // a thin line fades instead of flickering
float sunlit(vec3 p, vec3 n){ vec3 q = (sunM*vec4(p + n*.05 + sunD*.04, 1.)).xyz*.5+.5; if (q.x<0.||q.y<0.||q.x>1.||q.y>1.) return 1.;
  float v = 0.;
  v += texture(shT, vec3(q.xy+shPx*vec2(0.204, 0.000), q.z)); v += texture(shT, vec3(q.xy+shPx*vec2(-0.261, 0.239), q.z)); v += texture(shT, vec3(q.xy+shPx*vec2(0.040, -0.455), q.z)); v += texture(shT, vec3(q.xy+shPx*vec2(0.329, 0.429), q.z)); v += texture(shT, vec3(q.xy+shPx*vec2(-0.603, -0.107), q.z)); v += texture(shT, vec3(q.xy+shPx*vec2(0.571, -0.363), q.z)); v += texture(shT, vec3(q.xy+shPx*vec2(-0.191, 0.711), q.z)); v += texture(shT, vec3(q.xy+shPx*vec2(-0.364, -0.702), q.z)); v += texture(shT, vec3(q.xy+shPx*vec2(0.791, 0.289), q.z)); v += texture(shT, vec3(q.xy+shPx*vec2(-0.822, 0.340), q.z)); v += texture(shT, vec3(q.xy+shPx*vec2(0.396, -0.847), q.z)); v += texture(shT, vec3(q.xy+shPx*vec2(0.293, 0.934), q.z)); return v/12.; }
vec3 shade(vec3 alb, float me, float ro, vec3 n, vec3 v, vec3 amb, float sun){       // same formulas as the tracer; amb = baked share of the surrounding light
  float nv = max(1e-3, dot(n, v)), al = max(.03, ro*ro), fr = .04+.96*pow(1.-nv, 5.)*(1.-.7*ro); vec3 r = reflect(-v, n);
  vec3 o = amb*((1.-me)*(1.-fr)*alb*envl(n, 4.) + env(r, ro)*(me*(alb+(1.-alb)*pow(1.-nv, 5.)*(1.-.6*ro))+(1.-me)*fr));
  float nl = dot(n, sunD); if (nl > 0. && sun > 0.) { vec3 h = normalize(sunD+v); float nh = max(0., dot(n, h)), hv = max(0., dot(h, sunD)), A = max(al*al, 4.4e-4), D = A/pow(nh*nh*(A-1.)+1., 2.), k = al/2.;
    float sp = D*.25/((nl*(1.-k)+k)*(nv*(1.-k)+k))*nl; vec3 f0 = mix(vec3(.04), alb, me); o += sun*sunC*min(vec3(12.), (1.-me)*alb*nl + sp*(f0+(1.-f0)*pow(1.-hv, 5.))); }
  return o; }
`;
const VS = `precision highp float; precision highp int; in vec3 position; in vec2 nrm; in vec3 light; in float mat; in vec2 uv; uniform mat4 VP; uniform vec3 lo; uniform float sc;
uniform vec4 mA[31]; uniform vec2 mB[31]; out vec3 P, N, L; out vec2 T; flat out vec4 A; flat out vec3 B;
void main(){ P = lo + position*sc; vec3 n = vec3(nrm, 1.-abs(nrm.x)-abs(nrm.y)); if (n.z < 0.) n.xy = (1.-abs(n.yx))*vec2(n.x < 0. ? -1. : 1., n.y < 0. ? -1. : 1.); N = n; L = light*light*light*8.; T = uv*2.;
  int m = int(mat+.5); A = mA[m]; B = vec3(mB[m], mat); gl_Position = VP*vec4(P, 1.); }`;
const FS = COMMON + `in vec3 P, N, L; in vec2 T; flat in vec4 A; flat in vec3 B; uniform sampler2D manT; out vec4 col;
void main(){ vec3 n = normalize(N), v = eye-P; float t = length(v); v /= t; int kind = int(B.y+.5);
  if (kind == 9) { col = vec4(show(vec3(3.2, 1.25, .36)), 1.); return; }
  if (dot(n, v) < 0.) n = -n; vec3 g = n; vec3 c = A.rgb; float me = A.a, ro = B.x, q = 1.; vec3 fp = fwidth(P); vec3 ag = abs(g);
  if (kind >= 1 && kind <= 4) { float uu, vv, pw = 1.22, ph = 2.35, fu, fv, fx, fy, tu = 0., tv = 0.;
    if (kind == 4) { uu = P.x; vv = P.y; pw = 1.15; ph = 99.; fx = fp.x; fy = fp.y; } else if (kind == 3) { uu = P.y; vv = P.x*.7+P.z; pw = 1.5; ph = 99.; fx = fp.y; fy = fp.x+fp.z; }
    else { bool a = ag.z > .5 || ag.y > .5; uu = a ? P.x : P.z; fx = a ? fp.x : fp.z; vv = ag.y < .5 ? P.y : P.z; fy = ag.y < .5 ? fp.y : fp.z; }
    float iu = floor(uu/pw), iv = floor(vv/ph+.13); fu = uu-iu*pw; fv = (vv/ph+.13-iv)*ph;
    q = .93+.11*hsh(vec2(iu+B.z*3., iv+5.)); ro *= .85+.3*hsh(vec2(iu+9., iv+B.z*7.)); float e = min(fu, pw-fu), ev = min(fv, ph-fv);
    tu = (noise(vec2(uu*1.3+iu*9., vv*1.1+iv*7.))-.5)*.05; tv = (noise(vec2(uu*1.1+iu*5.+40., vv*1.4+iv*3.))-.5)*.05;
    float a = line(e, .02, fx), b = line(ev, .02, fy); tu += .28*a*(fu < pw*.5 ? 1. : -1.); tv += .28*b*(fv < ph*.5 ? 1. : -1.); q *= (1.-.28*a)*(1.-.28*b);
    if (kind == 2) { float z = fract(uu/.2), k = clamp(1.5-fx/.04, 0., 1.); if (z < .12) tu += .75*k; else if (z > .38 && z < .5) tu -= .75*k; }
    if (kind <= 2 && e > .03 && e < .052 && fract(vv/.3) < .08) q *= mix(.45, 1., clamp(fx/.02-.3, 0., 1.));
    float z = fbm(vec2(uu*7., vv*.45)), s = max(0., z-.46); q *= 1.-s; ro += .25*s; float zz = max(0., 1.-P.y/1.1)*fbm(vec2(uu*3., vv*3.)); c.g *= 1.-.25*zz; c.b *= 1.-.45*zz; q *= 1.-.35*zz;
    if (kind == 4) n.x += tu; else if (kind == 3) n.y += tu; else if (ag.z > .5) { n.x += tu; n.y += tv; } else if (ag.x > .5) { n.z += tu; n.y += tv; } }
  else if (kind == 5) { float z = fbm(vec2(P.x*3.+P.z*2., P.y*3.+P.z)); q = .9+.2*z; ro *= .8+.5*z; }
  else if (kind == 6) { float z = fract(P.y/.05); q = mix(z < .45 ? .5 : 1.15, .86, clamp(fp.y/.03-.35, 0., 1.)); q *= .85+.3*hsh(floor(P.xz*5.)); }
  else if (kind == 8) q = .7+.5*fbm(vec2(P.x*9.+P.z*5., P.y*9.));
#ifdef MAN
  c = pow(texture(manT, T).rgb, vec3(2.2)); me = 0.; ro = .7;
#endif
  c *= q; n = normalize(n); if (dot(n, v) < .02) n = g; vec3 o = shade(c, me, clamp(ro, .2, 1.), n, v, L, dot(g, sunD) > 0. ? sunlit(P, g) : 0.);
  col = vec4(show(haze(o, t)), 1.); }`;
const GV = `precision highp float; in vec3 position; uniform mat4 VP; out vec3 P; void main(){ P = position; gl_Position = VP*vec4(P, 1.); }`;
const GF = COMMON + `in vec3 P; uniform sampler2D sT, aT; uniform vec3 gA, wA; out vec4 col;
void main(){ vec3 v = eye-P; float t = length(v); v /= t; vec3 c, n = vec3(0., 1., 0.), amb = vec3(1.); float sun = 1., ro = .8, q; vec2 f = fwidth(P.xz);
  vec2 u = (P.xz-vec2(-42., -32.))/vec2(80., 46.), b = smoothstep(vec2(0.), vec2(.02), u)*smoothstep(vec2(0.), vec2(.02), 1.-u); float k = b.x*b.y; u = clamp(u, 0., 1.); u.y = 1.-u.y;
  sun = mix(1., texture(sT, u).r, k); vec3 a = texture(aT, u).rgb; amb = mix(vec3(1.), a*a*1.5, k);
  if (P.z < -51.8) { c = wA*(P.z > -52. ? 2.6 : .65+.7*fbm(vec2(P.x*1.7+P.z, P.z*2.3+.5))); ro = .95; }
  else { float z = fbm(P.xz*.35+vec2(1.7, 4.2)), zz = fbm(P.xz*4.); q = .72+.35*z+.2*zz; vec2 e = abs(fract((P.xz+vec2(1.5, .7))/5.)-.5)*5.; q *= 1.-.5*max(line(e.x, .018, f.x), line(e.y, .018, f.y));
    ro = .55+.4*z; zz = fbm(P.xz*vec2(.13, .2)+vec2(9., 3.)); if (zz > .55) q *= 1.-min(.28, (zz-.55)*2.2); c = gA*q; }
  col = vec4(show(haze(shade(c, 0., ro, n, v, amb, sun), t)), 1.); }`;
const SV = `precision highp float; in vec3 position; uniform vec4 ray; uniform vec3 fw, rt; out vec3 D; void main(){ D = fw + rt*(ray.x+position.x*ray.y); D.y += ray.z+position.y*ray.w; gl_Position = vec4(position.xy, 1., 1.); }`;
const SF = COMMON + `in vec3 D; uniform sampler2D skT; out vec4 col; void main(){ vec3 d = normalize(D); if (d.y <= 0.) { col = vec4(show(hor), 1.); return; }
  col = vec4(texture(skT, vec2(atan(d.x, -d.z)/3.8+.5, asin(d.y)/1.15)).rgb + (fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))-.5)/255., 1.); }`;
/* trees: one traced picture each, always turned to the camera; they stand 60 to 110 m behind the boiler */
const TV = `precision highp float; precision highp int; in vec3 position; in vec4 at; uniform mat4 VP; uniform vec3 rt; out vec2 T; out vec3 P; void main(){ float s = at.z/8.; P = vec3(at.x, .1, at.y) + rt*position.x*5.2*s + vec3(0., (position.y*9.4-.08)*s, 0.);
  float v = at.w; T = vec2((mod(v, 3.)+position.x*.5+.5)/3., 1.-(floor(v/3.)+1.-position.y)/2.); gl_Position = VP*vec4(P, 1.); }`;
const TF = COMMON + `in vec2 T; in vec3 P; uniform sampler2D trT; out vec4 col; void main(){ vec4 a = texture(trT, T); if (a.a < .02) discard; vec3 c = pow(a.rgb, vec3(2.2)); col = vec4(show(haze(c, distance(eye, P))), a.a); }`;
const BV = `precision highp float; precision highp int; in vec3 position; in vec4 at; uniform mat4 VP; out vec2 T; out vec3 P; void main(){ float s = at.z; T = position.xy; vec2 d = vec2(.61, -.79), e = vec2(.79, .61);
  P = vec3(at.x, .02, at.y); P.xz += d*s*.86 + d*position.y*s*.62 + e*position.x*s*.46; gl_Position = VP*vec4(P, 1.); }`;
const BF = COMMON + `in vec2 T; in vec3 P; out vec4 col; void main(){ float r = length(T)+(fbm(P.xz*.45)-.48)*.9; float a = .62*smoothstep(.95, .55, r)*exp(-max(0., distance(eye, P)-45.)/115.); if (a < .004) discard; col = vec4(show(vec3(.03, .045, .06)+hor*.32), a); }`;
/* hot gas (kind 0) from the burner through the round shell, the neck and the transition into the open casing, and steam from the silencer of the start-up vent (kind 1, not shown on this page): soft clouds, position from time alone.
   wall = inner radius of the chamber at x; the measures are those of chamber() in round4/boiler.py. ex, ey = half length and half height of a cloud, kept so small that it never reaches through a wall (gas.py proves it) */
const PV = `precision highp float; in vec3 position; in vec4 at; uniform mat4 VP; uniform vec3 rt; uniform float time, kind; out vec2 T; out vec4 K; out vec3 P;
float wall(float x){ return x < -20.84 ? mix(1.25, 1.8, clamp((x+21.79)/.95, 0., 1.)) : x < -9.84 ? 1.8 : mix(1.8, 1.2, clamp((x+9.84)/1.04, 0., 1.)); }
void main(){ T = position.xy; float a; vec3 c; if (kind < .5) { a = fract(at.x+time*(.0207+.0083*at.w)); float x = -21.2+a*26.8, s = .55+.5*at.w, ex = min(max(.5, min(s*1.9, x+6.)), 5.95-x), ey = mix(.25, s*.42, smoothstep(-7., -5., x)), b = (x+5.6)/11.2;
    vec2 q = at.yz*2.-1., d = q*sqrt(1.-q.yx*q.yx*.5)*(min(wall(x-ex), wall(x+ex))-ey-.06), r = vec2(2.5, 1.6)*q+vec2(0., .2)+.12*vec2(sin(b*17.+at.w*40.), cos(b*13.+at.w*30.)); c = vec3(x, vec2(5.6, 0.)+mix(d, r, clamp((x-ex+7.85)/1.85, 0., 1.)));
    P = c + vec3(position.x*ex, position.y*ey, 0.); K = vec4(mix(vec3(1.5, .5, .1), vec3(.32, .34, .36), smoothstep(.0, .62, b)), smoothstep(0., .04, a)*smoothstep(1., .82, b)*mix(.22, .05, smoothstep(0., .6, b))); }
  else { a = fract(at.x+time*(.10+.03*at.w)); c = vec3(-5.05+(at.y-.5)*(.2+1.4*a)+a*a*2.6, 13.05+(at.z-.5)*.2+a*3.2, -1.5-2.*a*a); float s = .16+1.1*a; P = c + rt*position.x*s + vec3(0., position.y*s, 0.); K = vec4(vec3(1.75), smoothstep(0., .03, a)*pow(1.-a, 1.1)*.72); }
  gl_Position = VP*vec4(P, 1.); }`;
const PF = COMMON + `in vec2 T; in vec4 K; in vec3 P; out vec4 col; uniform float kind; void main(){ float r = 1.-dot(T, T); if (r <= 0.) discard; float w = fbm(P.xy*.55+K.a*2.+vec2(0., P.z*.2)); float a = K.a*r*r*(kind < .5 ? 1. : smoothstep(.36, .74, w+r*.22)*1.5); vec3 c = K.rgb*(kind < .5 ? 1. : .5+.55*clamp(.45*T.y-.35*T.x+w, 0., 1.)); col = vec4(show(haze(c, distance(eye, P))), a); }`;

const zz = (n) => (n & 1 ? -(n + 1) / 2 : n / 2);
function unpack(h, u8, at) {
  const v = h.v, take = (n) => { const a = u8.subarray(at, at + n); at += n; return a; };
  const wide = (o, st, k, n) => { const a = take(n), b = take(n), c = take(n); let s = 0; for (let i = 0; i < n; i++) o[i * st + k] = s += zz(a[i] | b[i] << 8 | c[i] << 16); };
  const byte = (o, st, k) => { const a = take(v); let s = 0; for (let i = 0; i < v; i++) o[i * st + k] = s += a[i]; };
  const pos = new Uint16Array(v * 4), nrm = new Int8Array(v * 4), li = new Uint8Array(v * 4);
  for (let k = 0; k < 3; k++) wide(pos, 4, k, v); byte(nrm, 4, 0); byte(nrm, 4, 1); for (let k = 0; k < 3; k++) byte(li, 4, k);
  li.forEach((_, i) => { if (i % 4 === 3) li[i] = 0; }); const m = take(v); for (let i = 0; i < v; i++) li[i * 4 + 3] = m[i];
  let uv = null; if (h.uv) { uv = new Uint16Array(v * 2); wide(uv, 2, 0, v); wide(uv, 2, 1, v); }
  const a = take(h.i), b = take(h.i), c = take(h.i), ix = v > 65535 ? new Uint32Array(h.i) : new Uint16Array(h.i); let hi = 0;
  for (let i = 0; i < h.i; i++) { const d = a[i] | b[i] << 8 | c[i] << 16; ix[i] = hi - d; if (!d) hi++; }
  const g = new THREE.BufferGeometry(), P = new THREE.InterleavedBuffer(pos, 4), L = new THREE.InterleavedBuffer(li, 4), N = new THREE.InterleavedBuffer(nrm, 4);
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(P, 3, 0)); g.setAttribute('nrm', new THREE.InterleavedBufferAttribute(N, 2, 0, true)); g.setAttribute('light', new THREE.InterleavedBufferAttribute(L, 3, 0, true));
  g.setAttribute('mat', new THREE.InterleavedBufferAttribute(L, 1, 3)); if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return [g, at];
}
function noiseTexture() {
  const n = 512, d = new Uint8Array(n * n * 4), R = (s) => { const a = new Float32Array(n * n); let x = s; for (let i = 0; i < a.length; i++) { x = (x * 1664525 + 1013904223) >>> 0; a[i] = x / 4294967296; } return a; };
  const lay = (out, cells, amp, tab) => { const k = n / cells; for (let y = 0; y < n; y++) { const b = y / k | 0, b1 = (b + 1) % cells * n, v = y / k - b, w = v * v * (3 - 2 * v); for (let x = 0; x < n; x++) { const a = x / k | 0, a1 = (a + 1) % cells, u = x / k - a, t = u * u * (3 - 2 * u);
    out[y * n + x] += amp * ((tab[b * n + a] * (1 - t) + tab[b * n + a1] * t) * (1 - w) + (tab[b1 + a] * (1 - t) + tab[b1 + a1] * t) * w); } } };
  const A = new Float32Array(n * n), B = new Float32Array(n * n); lay(A, 64, 1, R(5)); [8, 16, 32, 64, 128].forEach((c, i) => lay(B, c, .5 / (1 << i), R(11 + i * 7)));
  for (let i = 0; i < n * n; i++) { d[i * 4] = A[i] * 255; d[i * 4 + 1] = B[i] * 255; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export async function boiler(canvas, { small = false, base = './3d/' } = {}) {
  const S = small ? '_phone' : '', get = async (f) => { const r = await fetch(base + f); if (!r.ok) throw new Error(f + ' ' + r.status); return r; };
  const pic = async (f, o = {}) => { const b = await createImageBitmap(await (await get(f)).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); const t = new THREE.Texture(b); t.flipY = false; t.minFilter = o.mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = !!o.mip; t.anisotropy = o.mip ? 4 : 1; t.needsUpdate = true; return t; };
  const data = async () => new Uint8Array(await new Response((await get(small ? 'phone.bin' : 'computer.bin')).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const [u8, sky, sh, am, tr, man] = await Promise.all([data(), pic(`sky${S}.webp`), pic(`shadow${S}.webp`, { mip: true }), pic('ambient.webp'), pic('trees.webp', { mip: true }), pic('worker.webp', { mip: true })]);
  const len = new DataView(u8.buffer).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(u8.subarray(4, 4 + len)));
  let [gA, at] = unpack(H.a, u8, 4 + len), gB; [gB, at] = unpack(H.b, u8, at);
  const e16 = new Uint16Array(u8.slice(at, at + H.env[0] * H.env[1] * 6).buffer), e8 = new Uint16Array(H.env[0] * H.env[1] * 4); for (let i = 0; i < e16.length / 3; i++) for (let k = 0; k < 3; k++) e8[i * 4 + k] = THREE.DataUtils.toHalfFloat(e16[i * 3 + k] / 65535);
  const eT = new THREE.DataTexture(e8, H.env[0], H.env[1], THREE.RGBAFormat, THREE.HalfFloatType); eT.wrapS = THREE.RepeatWrapping; eT.magFilter = eT.minFilter = THREE.LinearFilter; eT.needsUpdate = true;

  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'default' }); gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.autoClear = false;
  const K = H.K, V3 = (a, b, c) => new THREE.Vector3(a, b, c), sunD = V3(K[6], K[7], K[8]).normalize();
  // the sun looks at the plant once; its depth picture then serves every frame
  const sc = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 120), px = small ? 2048 : 4096; sc.position.copy(sunD).multiplyScalar(60); sc.lookAt(0, 0, 0); sc.updateMatrixWorld(); const box = new THREE.Box3(), inv = sc.matrixWorld.clone().invert();
  for (const x of [-35, 14]) for (const y of [0, 26.6]) for (const z of [-15, 7]) if (!(y > 14 && x < 0)) box.expandByPoint(V3(x, y, z).applyMatrix4(inv));
  sc.left = box.min.x; sc.right = box.max.x; sc.bottom = box.min.y; sc.top = box.max.y; sc.near = -box.max.z - 2; sc.far = -box.min.z + 2; sc.updateProjectionMatrix(); const sunM = sc.projectionMatrix.clone().multiply(inv);
  const sT = new THREE.WebGLRenderTarget(px, px, { depthTexture: new THREE.DepthTexture(px, px, THREE.UnsignedIntType) }); sT.depthTexture.compareFunction = THREE.LessEqualCompare; sT.depthTexture.magFilter = sT.depthTexture.minFilter = THREE.LinearFilter;
  const U = { eye: { value: V3() }, sunD: { value: sunD }, sunC: { value: V3(K[9], K[10], K[11]) }, hor: { value: V3(K[0], K[1], K[2]) }, envT: { value: eT }, noiseT: { value: noiseTexture() }, sunM: { value: sunM }, shT: { value: sT.depthTexture }, shPx: { value: small ? .0012 : .0010 },
    VP: { value: new THREE.Matrix4() }, rt: { value: V3() }, fw: { value: V3() }, ray: { value: new THREE.Vector4() }, time: { value: 3 }, manT: { value: man }, sT: { value: sh }, aT: { value: am }, skT: { value: sky }, trT: { value: tr },
    mA: { value: H.mats.map((m) => new THREE.Vector4(m[0], m[1], m[2], m[3])) }, mB: { value: H.mats.map((m) => new THREE.Vector2(m[4], m[5])) }, gA: { value: V3(...H.mats[8]) }, wA: { value: V3(...H.mats[30]) } };
  const mat = (vs, fs, more = {}, uni = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...U, ...uni }, side: THREE.DoubleSide, ...more });
  const scene = new THREE.Scene(), cam = new THREE.Camera(), add = (g, m, o) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = o; scene.add(q); return q; };
  const buf = (a, n = 3) => new THREE.BufferAttribute(new Float32Array(a), n), quad = (x0) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', buf([-1, x0, 0, 1, x0, 0, 1, 1, 0, -1, 1, 0])); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
  const at_ = (h) => ({ lo: { value: V3(...h.lo) }, sc: { value: h.s } }), body = [add(gA, mat(VS, FS, {}, at_(H.a)), 1), add(gB, mat(VS, FS, { defines: { MAN: 1 } }, at_(H.b)), 1)];
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', buf([-900, 0, 200, 900, 0, 200, 900, 0, -900, -900, 0, -900])); gg.setIndex([0, 1, 2, 0, 2, 3]); const ground = add(gg, mat(GV, GF), 2);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', buf([-1, -1, 0, 3, -1, 0, -1, 3, 0])); add(sg, mat(SV, SF, { depthWrite: false, depthFunc: THREE.LessEqualDepth }), 3);
  const soft = { transparent: true, depthWrite: false }, inst = (g, a) => { g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.instanceCount = a.length / 4; return g; };
  add(inst(quad(-1), H.trees.flat()), mat(BV, BF, soft), 3.5);
  add(inst(quad(0), H.trees.flatMap((t) => [t[0], t[1], t[2], t[3]])), mat(TV, TF, soft), 4);
  let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, many = (n) => Array.from({ length: n * 4 }, rnd);
  add(inst(quad(-1), many(small ? 40 : 70)), mat(PV, PF, soft, { kind: { value: 1 } }), 5).visible = false;   // no steam from the start-up vent (Praveen, 26-12-2026): it is closed in normal running. The cloud stays here because the WHRB payback estimator takes its shader
  add(inst(quad(-1), many(small ? 146 : 266)), mat(PV, PF, soft, { kind: { value: 0 } }), 6);

  // depth picture of the sun
  const dm = mat(`precision highp float; in vec3 position; uniform mat4 sunM; uniform vec3 lo; uniform float sc; out vec3 P; void main(){ P = lo+position*sc; gl_Position = sunM*vec4(P, 1.); }`,
    `precision highp float; in vec3 P; out vec4 c; void main(){ if (P.y > 8.98 && P.y < 9.0204 && P.z > 2.53 || P.y > 10.01 && P.y < 10.0504 && abs(P.x) > 4.19 && abs(P.x) < 5.61) discard; c = vec4(1.); }`, { colorWrite: false });
  { const s2 = new THREE.Scene(); [[gA, H.a], [gB, H.b]].forEach(([g, h]) => { const m = dm.clone(); m.uniforms = { sunM: U.sunM, ...at_(h) }; const q = new THREE.Mesh(g, m); q.frustumCulled = false; s2.add(q); }); gl.setRenderTarget(sT); gl.clear(); gl.render(s2, cam); gl.setRenderTarget(null); }

  const lerp = (a, b, k) => a + (b - a) * k, P = new THREE.Matrix4(), W = new THREE.Matrix4(); let w = 0, h = 0;
  return {
    gl, uniforms: U,
    size(a, b, dpr) { w = a; h = b; gl.setPixelRatio(dpr); gl.setSize(a, b, false); },
    /* s = place on the way, 0 to 7; views = one camera per chapter from index.html: position, point looked at (x, z), log of f, pixel where that point lands; turn, lift = what the visitor adds by dragging (radians, metres); time in seconds */
    draw(s, turn, lift, time, views) {
      const i = Math.min(6, Math.floor(s)), k = s - i, a = views[i], b = views[i + 1], q = a.map((x, j) => lerp(x, b[j], k)); let [x, y, z, tx, tz, f, cx, cy] = q; f = Math.exp(f);
      let dx = x - tx, dz = z - tz; const r = Math.hypot(dx, dz), an = Math.atan2(dx, dz) + turn; x = tx + r * Math.sin(an); z = tz + r * Math.cos(an); y += lift; cy -= f * lift / r;
      const fw = V3(-Math.sin(an), 0, -Math.cos(an)), rt = V3(Math.cos(an), 0, -Math.sin(an)), n = 1.5, e = 1600;
      W.set(rt.x, 0, rt.z, -(rt.x * x + rt.z * z), 0, 1, 0, -y, -fw.x, 0, -fw.z, fw.x * x + fw.z * z, 0, 0, 0, 1);
      P.set(2 * f / w, 0, 1 - 2 * cx / w, 0, 0, 2 * f / h, 2 * cy / h - 1, 0, 0, 0, -(e + n) / (e - n), -2 * e * n / (e - n), 0, 0, -1, 0);
      U.VP.value.multiplyMatrices(P, W); U.eye.value.set(x, y, z); U.rt.value.copy(rt); U.fw.value.copy(fw); U.ray.value.set((w / 2 - cx) / f, w / 2 / f, (cy - h / 2) / f, h / 2 / f); U.time.value = time;
      gl.clear(); gl.render(scene, cam);
    },
  };
}
