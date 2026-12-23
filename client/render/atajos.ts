// Atajos en pantalla: abre paso entre el decorado, dibuja la cinta con sus barandillas y señala el muro que hay que reventar.
import * as THREE from 'three'
import type { Atajo } from '../../shared/atajo'
import { Track } from '../../shared/track'
import type { World } from './load'
import type { Engine } from './engine'
import type { Ruina } from '../../shared/ruina'
import { LIGHT_PARS } from './shaders'

const sm = (t: number) => t * t * (3 - 2 * t)
const CE = 7, TA = 7                                                          // celda de búsqueda y ancho del talud
/** quita del mundo lo que estorba en el hueco de los atajos: ejemplares sueltos enteros y, de las mallas, los triángulos que lo cruzan. `simula` solo cuenta */
export function despeja(w: World, ats: Atajo[], simula = false) {
  const out = { area: 0, inst: 0, tris: 0, por: {} as Record<string, number> }; if (!ats.length) return out
  interface P { x: number; y: number; z: number; f: number[]; r: number[]; u: number[]; l: number; q: number; sd: number; m: number[] | null }
  const rej = new Map<string, P[]>(), fr = Track.frame(), caja = new THREE.Box3(), key = (x: number, y: number, z: number) => Math.floor(x / CE) + ',' + Math.floor(y / CE) + ',' + Math.floor(z / CE)
  for (const a of ats) for (let s = 0; s <= a.length; s += 1.5) {
    const j = a.junta(s), f = a.at(s, Track.frame()), i = a.idx(s); let m: number[] | null = null, sd = 0
    if (j >= 0) { const ms = a.principal(s), g = a.tr.at(ms, fr), k = a.tr.idx(ms); sd = a.lado(j); const lim = (sd < 0 ? a.tr.limL(k) : a.tr.limR(k)) + 1.3; m = [g.px, g.py, g.pz, g.rx * sd, g.ry * sd, g.rz * sd, lim] }
    const p: P = { x: f.px, y: f.py, z: f.pz, f: [f.fx, f.fy, f.fz], r: [f.rx, f.ry, f.rz], u: [f.ux, f.uy, f.uz], l: a.limL(i) + 1, q: a.limR(i) + 1, sd, m }; caja.expandByPoint(new THREE.Vector3(p.x, p.y, p.z))
    const vs = new Set<string>(); for (const la of [-p.l - TA, -p.l, 0, p.q, p.q + TA]) for (const h of [-1, 4, 9]) vs.add(key(p.x + f.rx * la + f.ux * h, p.y + f.ry * la + f.uy * h, p.z + f.rz * la + f.uz * h)); for (const k of vs) { let l = rej.get(k); if (!l) rej.set(k, l = []); l.push(p) }
  }
  caja.expandByScalar(12); const eje = new Set<P>(); for (const l of rej.values()) for (const p of l) eje.add(p)
  /** cuánto hay que bajar un punto del terreno para que no asome por la cinta: trinchera con taludes */
  const baja = (x: number, y: number, z: number) => { const l = rej.get(key(x, y, z)); if (!l) return 0; let b: P | null = null, bd = 1e9; for (const p of l) { const a = Math.abs((x - p.x) * p.f[0] + (y - p.y) * p.f[1] + (z - p.z) * p.f[2]); if (a < bd) { bd = a; b = p } } if (!b || bd > 2.5) return 0
    const dx = x - b.x, dy = y - b.y, dz = z - b.z, la = dx * b.r[0] + dy * b.r[1] + dz * b.r[2], h = dx * b.u[0] + dy * b.u[1] + dz * b.u[2], fu = Math.max(0, la > 0 ? la - b.q : -la - b.l); if (fu > TA || h > 10) return 0
    return Math.max(0, h - (-1.7 + Math.max(0, fu - 1.5) * 1.15)) / Math.max(.4, b.u[1]) }
  const dentro = (x: number, y: number, z: number, mg = 0) => { const l = rej.get(key(x, y, z)); if (!l) return false; for (const p of l) { const dx = x - p.x, dy = y - p.y, dz = z - p.z, a = dx * p.f[0] + dy * p.f[1] + dz * p.f[2]; if (a < -1 || a > 1) continue; const la = dx * p.r[0] + dy * p.r[1] + dz * p.r[2], h = dx * p.u[0] + dy * p.u[1] + dz * p.u[2]; if (la < -p.l - mg || la > p.q + mg || h < -.75 || h > 5) continue; if (p.m && (x - p.m[0]) * p.m[3] + (y - p.m[1]) * p.m[4] + (z - p.m[2]) * p.m[5] < p.m[6]) continue; return true } return false }
  const fuera: THREE.Box3[] = [], sp = new THREE.Sphere(), c = new THREE.Vector3(), radio = new Map<string, number>()
  for (const p of w.parts) {
    if (p.name.startsWith('proto:')) { const n = p.name.split(':')[1], b = p.geo.boundingSphere!; radio.set(n, Math.max(radio.get(n) ?? 0, b.radius)); continue }
    if (p.mat === 'road' || p.mat === 'pad') continue
    const b = p.geo.boundingSphere!; sp.center.set(b.center.x / p.q + p.c[0], b.center.y / p.q + p.c[1], b.center.z / p.q + p.c[2]); sp.radius = b.radius / p.q; if (!caja.intersectsSphere(sp)) continue
    const A = p.geo.attributes.position, pos = A.array as any, st = A.itemSize, I = p.geo.index!.array as any, nu: number[] = [], mal: number[] = []; let q = 0; const X = (i: number, k: number) => pos[i * st + k] / p.q + p.c[k]
    if (p.mat === 'terrain') {
      for (let i = 0; i < A.count; i++) { const x = X(i, 0), y = X(i, 1), z = X(i, 2); if (!caja.containsPoint(c.set(x, y, z))) continue; const d = baja(x, y, z); if (d > 0) { q++; if (d > 2.2) { const k = p.name.endsWith('~1') ? 0 : d; out.por.cava = (out.por.cava ?? 0) + k } if (!simula) pos[i * st + 1] -= d * p.q } }
      out.tris += q; if (q && !simula) A.needsUpdate = true; continue
    }
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t], b = I[t + 1], d = I[t + 2], ax = X(a, 0), ay = X(a, 1), az = X(a, 2), bx = X(b, 0), by = X(b, 1), bz = X(b, 2), dx = X(d, 0), dy = X(d, 1), dz = X(d, 2); let fu = false
      if (Math.max(ax, bx, dx) > caja.min.x && Math.min(ax, bx, dx) < caja.max.x && Math.max(ay, by, dy) > caja.min.y && Math.min(ay, by, dy) < caja.max.y && Math.max(az, bz, dz) > caja.min.z && Math.min(az, bz, dz) < caja.max.z) {
        const l = Math.max(Math.hypot(ax - bx, ay - by, az - bz), Math.hypot(ax - dx, ay - dy, az - dz), Math.hypot(bx - dx, by - dy, bz - dz)), N = Math.max(1, Math.min(24, Math.ceil(l / 1.2)))
        for (let i = 0; i <= N && !fu; i++) for (let j = 0; j <= N - i; j++) { const u = i / N, v = j / N, k = 1 - u - v; if (dentro(ax * k + bx * u + dx * v, ay * k + by * u + dy * v, az * k + bz * u + dz * v)) { fu = true; break } }
        if (fu) { q++; const ar = Math.hypot((by - ay) * (dz - az) - (bz - az) * (dy - ay), (bz - az) * (dx - ax) - (bx - ax) * (dz - az), (bx - ax) * (dy - ay) - (by - ay) * (dx - ax)) / 2; if (!p.name.endsWith('~1')) { out.area += ar; out.por[p.mat] = (out.por[p.mat] ?? 0) + ar } }
      }
      if (fu) mal.push(t); else nu.push(a, b, d)
    }
    // un cartel o un poste cortado por la mitad queda peor que ninguno: si la pieza es pequeña se va entera
    if (mal.length) {
      const id = new Map<string, number>(), vi = new Int32Array(A.count), pa: number[] = [], raiz = (i: number) => { while (pa[i] !== i) i = pa[i] = pa[pa[i]]; return i }
      for (let i = 0; i < A.count; i++) { const k = Math.round(X(i, 0) * 50) + ',' + Math.round(X(i, 1) * 50) + ',' + Math.round(X(i, 2) * 50); let v = id.get(k); if (v === undefined) { id.set(k, v = pa.length); pa.push(v) } vi[i] = v }
      for (let t = 0; t < I.length; t += 3) { const a = raiz(vi[I[t]]); pa[raiz(vi[I[t + 1]])] = a; pa[raiz(vi[I[t + 2]])] = a }
      const cj = new Map<number, THREE.Box3>(); for (const t of mal) cj.set(raiz(vi[I[t]]), new THREE.Box3()); for (let t = 0; t < I.length; t++) { const b = cj.get(raiz(vi[I[t]])); if (b) b.expandByPoint(c.set(X(I[t], 0), X(I[t], 1), X(I[t], 2))) }
      for (const [k, b] of cj) if (b.min.distanceTo(b.max) > 18) cj.delete(k); else fuera.push(b.expandByScalar(.7))
      if (cj.size) { const m: number[] = []; for (let t = 0; t < nu.length; t += 3) if (!cj.has(raiz(vi[nu[t]]))) m.push(nu[t], nu[t + 1], nu[t + 2]); nu.length = 0; for (const v of m) nu.push(v) }
    }
    out.tris += q; if (q && !simula) p.geo.setIndex(new THREE.BufferAttribute(I instanceof Uint16Array ? new Uint16Array(nu) : new Uint32Array(nu), 1))
  }
  // y los rótulos pegados a lo que se ha quitado
  if (!simula && fuera.length) for (const p of w.parts) { if (p.mat !== 'decal' && !p.name.startsWith('txt')) continue; const b = p.geo.boundingSphere!, A = p.geo.attributes.position, pos = A.array as any, st = A.itemSize, I = p.geo.index!.array as any, X = (i: number, k: number) => pos[i * st + k] / p.q + p.c[k]; sp.center.set(b.center.x / p.q + p.c[0], b.center.y / p.q + p.c[1], b.center.z / p.q + p.c[2]); sp.radius = b.radius / p.q; const ce = fuera.filter(f => f.intersectsSphere(sp)); if (!ce.length) continue
    const nu: number[] = []; for (let t = 0; t < I.length; t += 3) { c.set(0, 0, 0); for (let k = 0; k < 3; k++) { c.x += X(I[t + k], 0) / 3; c.y += X(I[t + k], 1) / 3; c.z += X(I[t + k], 2) / 3 } if (!ce.some(f => f.containsPoint(c))) nu.push(I[t], I[t + 1], I[t + 2]) } if (nu.length < I.length) p.geo.setIndex(new THREE.BufferAttribute(I instanceof Uint16Array ? new Uint16Array(nu) : new Uint32Array(nu), 1)) }
  for (const n in w.meta.inst ?? {}) { const a = w.meta.inst[n] as number[], r = radio.get(n) ?? 1, b: number[] = []; let mov = false; for (let i = 0; i < a.length; i += 6) { const s = a[i + 4], R = r * s; let fu = false; for (let h = 0; h <= 2 * R && !fu; h += 1.5) { fu = dentro(a[i], a[i + 1] + h, a[i + 2], Math.min(3.4, R * .8)); for (let q = 0; q < 6 && !fu && R > .8; q++) fu = dentro(a[i] + Math.cos(q * 1.047) * R * .7, a[i + 1] + h, a[i + 2] + Math.sin(q * 1.047) * R * .7) } if (fu) { out.inst++; if (R > 1.2) out.por['i:' + n] = (out.por['i:' + n] ?? 0) + 1 } else { const d = baja(a[i], a[i + 1], a[i + 2]); mov ||= d > 0; for (let k = 0; k < 6; k++) b.push(a[i + k] - (k === 1 ? d : 0)) } } if (!simula && (mov || b.length < a.length)) w.meta.inst[n] = b }
  // edificios y demás piezas con matriz propia (Kuiper): si una cara cruza el hueco, fuera la pieza entera
  for (const n in w.meta.ins ?? {}) {
    const a = w.meta.ins[n] as number[], g = w.parts.find(p => p.name === `proto:${n}:a`)?.geo; if (!g) continue; const b: number[] = [], A = g.attributes.position, I = g.index!.array, S = g.boundingSphere!, T = new Float32Array(A.count * 3)
    for (let i = 0; i < a.length; i += 13) {
      const M = a.slice(i, i + 13), X = (x: number, y: number, z: number, k: number) => M[k] * x + M[k + 1] * y + M[k + 2] * z + M[k + 3], cx = X(S.center.x, S.center.y, S.center.z, 0), cy = X(S.center.x, S.center.y, S.center.z, 4), cz = X(S.center.x, S.center.y, S.center.z, 8), R = S.radius * Math.max(Math.hypot(M[0], M[4], M[8]), Math.hypot(M[1], M[5], M[9]), Math.hypot(M[2], M[6], M[10])) + 7; let fu = false, ce = false
      for (const p of eje) if ((p.x - cx) ** 2 + (p.y - cy) ** 2 + (p.z - cz) ** 2 < R * R) { ce = true; break }
      if (ce) { for (let v = 0; v < A.count; v++) { const x = A.getX(v), y = A.getY(v), z = A.getZ(v); T[v * 3] = X(x, y, z, 0); T[v * 3 + 1] = X(x, y, z, 4); T[v * 3 + 2] = X(x, y, z, 8) }
        for (let t = 0; t < I.length && !fu; t += 3) { const q = I[t] * 3, r = I[t + 1] * 3, s = I[t + 2] * 3; if (Math.max(T[q], T[r], T[s]) < caja.min.x || Math.min(T[q], T[r], T[s]) > caja.max.x || Math.max(T[q + 2], T[r + 2], T[s + 2]) < caja.min.z || Math.min(T[q + 2], T[r + 2], T[s + 2]) > caja.max.z || Math.max(T[q + 1], T[r + 1], T[s + 1]) < caja.min.y) continue
          const l = Math.max(Math.hypot(T[q] - T[r], T[q + 1] - T[r + 1], T[q + 2] - T[r + 2]), Math.hypot(T[q] - T[s], T[q + 1] - T[s + 1], T[q + 2] - T[s + 2]), Math.hypot(T[r] - T[s], T[r + 1] - T[s + 1], T[r + 2] - T[s + 2])), N = Math.max(1, Math.min(40, Math.ceil(l / 1.6)))
          for (let i = 0; i <= N && !fu; i++) for (let j = 0; j <= N - i; j++) { const u = i / N, v = j / N, k = 1 - u - v; if (dentro(T[q] * k + T[r] * u + T[s] * v, T[q + 1] * k + T[r + 1] * u + T[s + 1] * v, T[q + 2] * k + T[r + 2] * u + T[s + 2] * v)) { fu = true; break } } } }
      if (fu) { out.inst++; out.por['i:' + n] = (out.por['i:' + n] ?? 0) + 1 } else b.push(...M)
    }
    if (!simula && b.length < a.length) w.meta.ins[n] = b
  }
  // y el público que se quedaría sentado en la cinta (o en el aire, sin su puesto)
  { const a = w.meta.crowd as number[] | undefined; if (a && !simula) { const b: number[] = []; for (let i = 0; i < a.length; i += 4) if (!dentro(a[i], a[i + 1], a[i + 2], 2.5) && !dentro(a[i], a[i + 1] + 1.6, a[i + 2], 2.5)) b.push(a[i], a[i + 1], a[i + 2], a[i + 3]); if (b.length < a.length) w.meta.crowd = b } }
  // chorros y nieblas que quedarían justo encima
  for (const [n, r] of [['geis', 6], ['niebla', 16]] as const) { const a = w.meta[n] as number[] | undefined; if (!a || simula) continue; const b: number[] = []; for (let i = 0; i < a.length; i += 4) { let d = 1e9; for (const l of rej.values()) for (const p of l) d = Math.min(d, (p.x - a[i]) ** 2 + (p.z - a[i + 2]) ** 2); if (d > r * r) b.push(a[i], a[i + 1], a[i + 2], a[i + 3]) } w.meta[n] = b }
  return out
}

export interface AtajoCol { base: string; luz: string; filo: string }
const V = /* glsl */`in vec4 aQ;in vec4 aT;out vec3 vP,vN;out vec4 vQ;flat out vec4 vT;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normal;vQ=aQ;vT=aT;gl_Position=projectionMatrix*viewMatrix*w;}`
// aQ: lateral, s, media anchura, sin usar · aT.x: 0 calzada, 1 casco, 2 luz, 3 turbo, 4 rampa
const F = /* glsl */`in vec3 vP,vN;in vec4 vQ;flat in vec4 vT;layout(location=0) out vec4 o;uniform vec3 uAC[3];uniform float uAb;
void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);float w=1./gl_FragCoord.w,sh=shadow(vP,N),k=vT.x;vec3 c,e=vec3(0.);float ro=.35;
  vec2 fw=fwidth(vQ.xy)+1e-4;float x=vQ.x,s=vQ.y,hw=vQ.z,ax=abs(x);
  if(k<.5||k>3.5){
    vec2 g=abs(fract(vec2(x/2.25,s/3.)+.5)-.5)*vec2(2.25,3.);float jn=max(smoothstep(.035+fw.x,.02,g.x),smoothstep(.035+fw.y,.02,g.y))*smoothstep(90.,30.,w);
    float h=fract(sin(dot(floor(vec2(x/2.25+.5,s/3.+.5)),vec2(12.9,78.2)))*43758.5);c=uAC[0]*(.72+.5*h);ro=.3+.3*h;c*=1.-.55*jn;
    float ch=(s+ax*.9)/7.,q=fract(ch);float aa=fw.y/7.+.004,m=smoothstep(0.,aa,q)*smoothstep(.34+aa,.34,q)*smoothstep(hw*.62+.1,hw*.62-.1,ax);
    float on=pow(max(0.,1.-abs(fract(s/64.-uTime*1.15)-.5)*2.),6.);if(k>3.5)m=smoothstep(0.,.05,fract(ch*3.))*smoothstep(.55,.5,fract(ch*3.));
    e+=uAC[1]*m*(k>3.5?.9:.42+1.9*on);c=mix(c,uAC[1]*.12,m);
    float f=smoothstep(.11+fw.x,.11,abs(ax-hw+.42));e+=uAC[2]*f*(.8+1.2*on);
  }else if(k<1.5){float rb=smoothstep(.1,.0,abs(fract(s/4.)-.5)-.42);c=uAC[0]*(.55+.25*rb);e+=uAC[1]*smoothstep(.12,.03,abs(vQ.w-.45))*.5*step(.2,vQ.w);}
  else if(k<2.5){float r=fract(s/9.-uTime*2.2);e=uAC[2]*(.5+1.5*pow(r,6.));c=vec3(.02);}
  else{hw=k>3.2?hw:2.6;float u=x/hw,l=(s+abs(x)*.8)/2.1-uTime*2.6,q=fract(l);float m=smoothstep(.0,.06,q)*smoothstep(.56,.48,q);c=uAC[0]*.2;e=uAC[1]*m*3.2+uAC[2]*smoothstep(.86,.93,abs(u))*3.;}
  vec3 L=c*(ambient(N)+uSunCol*max(dot(N,uSunDir),0.)*sh);vec3 R=reflect(-V,N);float fr=.05+.7*pow(1.-max(dot(N,V),0.),5.);L+=texture(uEnv,R).rgb*uEnvInt*fr*(1.-ro);
  o=vec4(fogIt(L+e,vP),1.);}`
// Señal de entrada, pensada para leerse a 300 m: cartel de cara a la pista, columna de luz, aros sobre la boca, flechas en el suelo que llevan hasta el muro y el muro pintado.
// aK: 0 muro, 1 cartel, 2 flechas del suelo, 3 columna de luz, 4 aro
const SV = /* glsl */`uniform vec3 uCam;in vec2 aUv;in vec4 aK;in vec3 aC;out vec2 vU;out vec3 vP;flat out vec4 vK;void main(){vec4 w=modelMatrix*vec4(position,1.);
  if(aK.x>.5&&aK.x<1.5)w.xyz=aC+(w.xyz-aC)*clamp(length(aC-uCam)/120.,1.,2.1); // el cartel crece con la distancia: a 250 m se lee igual
  if(aK.x>2.5&&aK.x<3.5){vec3 u=normalize(aK.yzw),d=w.xyz-uCam;vec3 r=normalize(cross(u,d));w.xyz+=r*aUv.x*max(6.5,length(d)*.026);}
  vP=w.xyz;vU=aUv;vK=aK;if(aK.x>.5&&aK.x<1.5)w.xyz=mix(uCam,w.xyz,.6); // mismo sitio en pantalla, más cerca en profundidad: ni un árbol ni una torre lo tapan
  gl_Position=projectionMatrix*viewMatrix*w;}`
const SF = /* glsl */`in vec2 vU;in vec3 vP;flat in vec4 vK;layout(location=0) out vec4 o;uniform vec3 uAC[3];uniform sampler2D uTx;uniform float uAb,uTime;
void main(){float w=1./gl_FragCoord.w,k=vK.x,a=0.,al=0.,lat=.5+.5*sin(uTime*7.);vec3 c=uAC[1],b=mix(uAC[1],vec3(1.),.45);
  if(k<.5){ // bandas en cuña que corren hacia la boca, sobre el propio muro
    float s=vU.x*vK.y,q=fract((s+abs(vU.y-.5)*5.)/6.-uTime*1.6);float m=smoothstep(0.,.05,q)*smoothstep(.55,.5,q),e=smoothstep(.09,.03,min(vU.y,1.-vU.y));
    a=max(m*(.6+.4*lat),e)*smoothstep(0.,.05,vU.x)*smoothstep(1.,.95,vU.x);al=min(1.,a);c*=1.15;a*=1.-uAb;al*=1.-uAb;}
  else if(k<1.5){vec4 t=texture(uTx,vec2(vU.x,(vU.y+vK.y)*.5));float q=fract((vK.y<.5?1.-vU.x:vU.x)*5.-uTime*1.4);float f=t.g*(.35+1.5*smoothstep(0.,.1,q)*smoothstep(.65,.3,q));
    c=mix(uAC[1]*.05,b*1.9,t.r)+uAC[1]*(f*1.7+t.b*(1.1+.9*lat));a=1.;al=.88*step(.02,t.a);c*=al;}
  else if(k<2.5){ // u: metros, v: -1..1
    float ax=abs(vU.y),q=fract((vU.x+ax*2.6)/9.-uTime*1.9),aw=fwidth(vU.x)/9.+.01;float m=smoothstep(0.,aw,q)*smoothstep(.5+aw,.5,q)*smoothstep(1.,.9,ax);
    float on=pow(max(0.,1.-abs(fract(vU.x/60.-uTime*.62)-.5)*2.),3.);a=m*(.62+.75*on)*smoothstep(0.,30.,vU.x)*smoothstep(260.,140.,w);al=m*.9*smoothstep(0.,30.,vU.x);c=mix(c,b,on*.22);}
  else if(k<3.5){float x=abs(vU.x),h=vU.y;float n=exp(-x*x*22.)*1.5+exp(-x*x*3.5)*.5*(1.-x);float r=.75+.25*sin(h*46.-uTime*7.);
    a=n*pow(1.-h,1.5)*r*smoothstep(0.,.015,h)*.95*smoothstep(10.,45.,w);al=min(.8,a*.6);c=mix(uAC[1],b,exp(-x*x*22.)*.7);}
  else{float y=vU.y,e=max(smoothstep(.16,.02,y),smoothstep(.84,.98,y));float q=fract(vU.x*16.+uTime*.7);float m=smoothstep(.0,.06,q)*smoothstep(.62,.56,q);
    a=(e*1.6+m*.95)*(.75+.6*lat);al=min(1.,a);c=mix(uAC[1],uAC[2],vK.y)*1.25;}
  float f=smoothstep(2.5,9.,w);if(k>.5&&k<1.5||k>3.5)f*=smoothstep(700.,520.,w);else if(k<.5)f*=smoothstep(420.,300.,w);
  o=k>.5&&k<1.5?vec4(c*f,al*f):vec4(c*a*f,al*f);}`

/** textura del cartel: abajo la versión con flechas a la izquierda y arriba a la derecha. r: letras, g: flechas, b: marco */
let letra: THREE.CanvasTexture | null = null
const rotulo = () => { if (letra) return letra; const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d')!
  for (const [y0, d] of [[256, -1], [0, 1]]) { g.save(); g.translate(512, y0 + 128); g.beginPath(); g.roundRect(-500, -116, 1000, 232, 44); g.fillStyle = '#000'; g.fill(); g.lineWidth = 15; g.strokeStyle = '#00f'; g.stroke()
    g.fillStyle = '#f00'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 expanded 168px Anybody, sans-serif`; g.fillText('ATAJO', -118 * d, 12, 640)
    g.fillStyle = '#0f0'; for (let i = 0; i < 3; i++) { const x = (258 + i * 78) * d; g.beginPath(); g.moveTo(x - 26 * d, -72); g.lineTo(x + 34 * d, 0); g.lineTo(x - 26 * d, 72); g.lineTo(x + 12 * d, 72); g.lineTo(x + 72 * d, 0); g.lineTo(x + 12 * d, -72); g.fill() } g.restore() }
  letra = new THREE.CanvasTexture(c); letra.generateMipmaps = true; letra.minFilter = THREE.LinearMipmapLinearFilter; letra.anisotropy = 4; return letra }

export class AtajosVista {
  private abre: { value: number }[] = []
  constructor(e: Engine, grupo: THREE.Group, private tr: Track, col: AtajoCol, own: (...d: { dispose(): void }[]) => void) {
    if (!tr.atajos.length) return; const uAC = { value: [col.base, col.luz, col.filo].map((c, i) => { const q = new THREE.Color(c); return new THREE.Vector3(q.r, q.g, q.b).multiplyScalar(i ? 1.5 : 1) }) }
    const mat = e.shader(V, F.replace('uniform vec3 uAC', LIGHT_PARS + 'uniform vec3 uAC'), { uAC, uAb: { value: 0 } }); own(mat)
    for (const a of tr.atajos) {
      const f = Track.frame(), g = Track.frame(), T = 64
      for (let s0 = 0; s0 < a.length - 1; s0 += T) {
        const P: number[] = [], N: number[] = [], Q: number[] = [], K: number[] = [], I: number[] = [], s1 = Math.min(a.length, s0 + T), n = Math.ceil((s1 - s0) / 1.6)
        type S = { p: (la: number, h: number) => number[]; L: number; R: number; s: number; eL: boolean; eR: boolean; f: number[] }
        const sec: S[] = []; for (let k = 0; k <= n; k++) { const s = s0 + (s1 - s0) * k / n, i = a.idx(s); a.at(s, f); const b = { ...f }; let L = a.limL(i), R = a.limR(i); const j = a.junta(s)
          if (j >= 0) { const ms = a.principal(s), sd = a.lado(j), q = tr.idx(ms), lim = (sd < 0 ? tr.limL(q) : tr.limR(q)) + .95; tr.at(ms, g); const m = ((b.px - g.px) * g.rx + (b.py - g.py) * g.ry + (b.pz - g.pz) * g.rz) * sd, falta = lim - m; if (sd > 0) L = Math.min(L, Math.max(-R, -falta)); else R = Math.min(R, Math.max(-L, -falta)) }   // la cinta empieza justo detrás del muro
          sec.push({ p: (la, h) => [b.px + b.rx * la + b.ux * h, b.py + b.ry * la + b.uy * h, b.pz + b.rz * la + b.uz * h], L, R, s, eL: a.EL[i] === 0, eR: a.ER[i] === 0, f: [b.rx, b.ry, b.rz, b.ux, b.uy, b.uz] }) }
        const quad = (A: S, B: S, q: [number, number, number, number], q2: [number, number, number, number], nl: number, nu: number, k: number, t1 = 0, t2 = 0) => { const o = P.length / 3; for (const [S_, la, h, t] of [[A, q[0], q[1], t1], [A, q[2], q[3], t2], [B, q2[0], q2[1], t1], [B, q2[2], q2[3], t2]] as [S, number, number, number][]) { P.push(...S_.p(la, h)); const F_ = S_.f; N.push(F_[0] * nl + F_[3] * nu, F_[1] * nl + F_[4] * nu, F_[2] * nl + F_[5] * nu); Q.push(la, S_.s, a.ancho / 2, t); K.push(k, 0, 0, 0) } I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) }
        for (let k = 0; k < n; k++) { const A = sec[k], B = sec[k + 1]; if (A.L + A.R < .05 && B.L + B.R < .05) continue; const y = -.02
          for (let c = 0; c < 4; c++) { const l = (S_: S, u: number) => -S_.L + (S_.L + S_.R) * u; const hA = (la: number) => y + a.surfH(A.s, la), hB = (la: number) => y + a.surfH(B.s, la), u0 = c / 4, u1 = (c + 1) / 4, mid = (A.s + B.s) / 2, tu = a.boosts.some(b => mid > b.s && mid < b.s + b.len), ra = a.ramps.some(r => mid > r.s0 && mid < r.s0 + r.len); quad(A, B, [l(A, u0), hA(l(A, u0)), l(A, u1), hA(l(A, u1))], [l(B, u0), hB(l(B, u0)), l(B, u1), hB(l(B, u1))], 0, 1, tu && (c === 1 || c === 2) ? 3 : ra ? 4 : 0) }
          quad(A, B, [A.R * .72, -1.1, -A.L * .72, -1.1], [B.R * .72, -1.1, -B.L * .72, -1.1], 0, -1, 1)
          quad(A, B, [A.R, y, A.R * .72, -1.1], [B.R, y, B.R * .72, -1.1], .94, -.34, 1, 0, 1); quad(A, B, [-A.L * .72, -1.1, -A.L, y], [-B.L * .72, -1.1, -B.L, y], -.94, -.34, 1, 1, 0)
          for (const sd of [-1, 1]) { const wa = sd < 0 ? A.eL : A.eR, a0 = sd < 0 ? -A.L : A.R, b0 = sd < 0 ? -B.L : B.R, j = a.junta((A.s + B.s) / 2); if (j >= 0 && a.lado(j) !== sd) continue; const h = wa ? .62 : .1, e1 = .2 * sd
            const cara = (x0: number, h0: number, x1: number, h1: number, nl: number, nu: number, kk: number, t = 0) => sd * 1 > 0 ? quad(A, B, [a0 + x0, h0, a0 + x1, h1], [b0 + x0, h0, b0 + x1, h1], nl, nu, kk, t, t) : quad(A, B, [a0 + x1, h1, a0 + x0, h0], [b0 + x1, h1, b0 + x0, h0], nl, nu, kk, t, t)
            cara(0, y, 0, h, -sd, 0, 1, .45); cara(0, h, e1, h, 0, 1, 2); cara(e1, h, e1, -.5, sd, 0, 1, .45) } }
        if (!I.length) continue; const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); G.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(N.length / 3 * 4).map((_, i) => i % 4 === 3 ? 0 : N[(i >> 2) * 3 + i % 4] * 127), 4, true)); G.setAttribute('aQ', new THREE.BufferAttribute(new Float32Array(Q), 4)); G.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(K), 4)); G.setIndex(I); G.computeBoundingSphere(); own(G)
        const m = new THREE.Mesh(G, mat); m.name = 'atajo:' + a.i + ':' + s0; m.matrixAutoUpdate = false; grupo.add(m); m.updateMatrixWorld(); e.addCaster(m, 's', true, true)
      }
      // turbo de lanzamiento, sobre la propia pista
      { const b = a.lanza, P: number[] = [], N: number[] = [], Q: number[] = [], K: number[] = [], I: number[] = []; for (let k = 0; k <= 6; k++) { tr.at(b.s + b.len * k / 6, g); for (const x of [-1, 1]) { const la = b.lat + x * b.hw; P.push(g.px + g.rx * la + g.ux * .035, g.py + g.ry * la + g.uy * .035, g.pz + g.rz * la + g.uz * .035); N.push(g.ux * 127, g.uy * 127, g.uz * 127, 0); Q.push(x * b.hw, b.len * k / 6, b.hw, 0); K.push(3.3, 0, 0, 0) } if (k < 6) { const o = k * 2; I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) } }
        const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); G.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(N), 4, true)); G.setAttribute('aQ', new THREE.BufferAttribute(new Float32Array(Q), 4)); G.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(K), 4)); G.setIndex(I); G.computeBoundingSphere(); own(G); const q = new THREE.Mesh(G, mat); q.name = 'atajo:lanza' + a.i; q.matrixAutoUpdate = false; grupo.add(q); q.updateMatrixWorld() }
      { const J = a.a.junta ?? 78, sd = a.a.l0, d0 = J * .3, lg = J * .62, P: number[] = [], U: number[] = [], K: number[] = [], C: number[] = [], I: number[] = []; let o = 0, ce = [0, 0, 0]
        const v = (x: number, y: number, z: number, u: number, w: number, ...k: number[]) => { P.push(x, y, z); U.push(u, w); C.push(...ce); for (let i = 0; i < 4; i++) K.push(k[i] ?? 0); return o++ }, tira = (n: number, f: (k: number) => void) => { for (let k = 0; k <= n; k++) { const b = o; f(k); if (k < n) I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2) } }
        const borde = (s: number) => { const i = tr.idx(s); return sd < 0 ? tr.limL(i) : tr.limR(i) }, pt = (s: number, la: number, h: number, u: number, w: number, ...k: number[]) => { const p = tr.point(s, la, h); v(p.x, p.y, p.z, u, w, ...k) }
        // columna de luz y aros, centrados en la cinta justo cuando se despega de la pista
        const c0 = a.la * .93, fr = a.at(c0, Track.frame()), alto = 150; { const b = o; for (const y of [0, 1]) for (const x of [-1, 1]) v(fr.px + fr.ux * y * alto, fr.py + fr.uy * y * alto, fr.pz + fr.uz * y * alto, x, y, 3, fr.ux, fr.uy, fr.uz); I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2) }
        for (let q = 0; q < 4; q++) { const q0 = a.at(c0 + 6 + q * 17, Track.frame()), R1 = 7.4 - q * .35, R0 = R1 - 1.05; tira(40, k => { const an = k / 40 * 6.28319, c = Math.cos(an), s = Math.sin(an); for (const [r, w] of [[R0, 0], [R1, 1]]) v(q0.px + q0.rx * c * r + q0.ux * (s * r + 3), q0.py + q0.ry * c * r + q0.uy * (s * r + 3), q0.pz + q0.rz * c * r + q0.uz * (s * r + 3), k / 40, w, 4, q % 2) }) }
        // cartel de cara a quien llega, colgado sobre el borde de la pista
        { const s = a.s0 + d0 + 4, W = 22, H = W / 4, x0 = sd * (borde(s) + .5), b = o, q = tr.point(s, x0, 5.4); ce = [q.x, q.y, q.z]; for (const [x, y] of [[-.5, 0], [.5, 0], [-.5, 1], [.5, 1]]) pt(s, x0 + x * W, 5.6 + y * H, x + .5, y, 1, sd > 0 ? 1 : 0); I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2) }
        tira(28, k => { const s = a.s0 + d0 + lg * k / 28, la = sd * (borde(s) + .2); pt(s, la, 1.25, k / 28, 0, 0, lg); pt(s, la, 3.6, k / 28, 1, 0, lg) })
        // flechas en el suelo: del centro de la pista al muro
        { const L0 = 165, s0 = a.s0 + d0 + 14 - L0; const n = 82, mal = (s: number) => !tr.solid[tr.idx(s)]; for (let k = 0; k < n; k++) { const A = s0 + L0 * k / n, B = s0 + L0 * (k + 1) / n; if (mal(A) || mal(B)) continue; const b = o; for (const [s, u] of [[A, k / n], [B, (k + 1) / n]]) { const c = sd * (borde(s) - 3.4) * sm(Math.min(1, u * 1.25)); for (const x of [-1, 1]) { const la = c + x * 2.1; pt(s, la, .05 + tr.surfH(s, la), L0 * u, x, 2) } } I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2) } }
        const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); G.setAttribute('aUv', new THREE.BufferAttribute(new Float32Array(U), 2)); G.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(K), 4)); G.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(C), 3)); G.setIndex(I); G.computeBoundingSphere(); const uAb = { value: 0 }; this.abre.push(uAb)
        const m = e.shader(SV, SF, { uAC, uTx: { value: rotulo() }, uAb }, { transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); m.userData.eterno = true; own(G, m)
        const q = new THREE.Mesh(G, m); q.name = 'atajo:senal' + a.i; q.renderOrder = 6; q.matrixAutoUpdate = false; grupo.add(q); q.updateMatrixWorld() }
    }
  }
  /** apaga el letrero mientras el muro está abierto */
  update(ru: Ruina, dt: number) { this.tr.atajos.forEach((a, i) => { const sd = a.a.l0, J = a.a.junta ?? 78, s = a.s0 + J * .55, k = this.tr.idx(s), p = this.tr.point(s, sd * ((sd < 0 ? this.tr.limL(k) : this.tr.limR(k)) + 1.15), .5), ab = ru.hueco(p.x, p.y, p.z) ? 1 : 0, u = this.abre[i]; u.value += (ab - u.value) * Math.min(1, dt * 5) }) }
}
