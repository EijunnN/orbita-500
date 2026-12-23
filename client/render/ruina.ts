// Destrucción en pantalla. Nada está pregenerado: al romperse una celda se arrancan los triángulos reales de lo que haya ahí (calzada, muro, valla, edificio…),
// se pintan con su propio material y vuelan como trozos rígidos; la malla original descarta esa celda. Al acabar el tiempo cada trozo vuelve exactamente a su sitio.
// Todo el movimiento sale de una fórmula en el sombreador: la CPU solo trabaja en el instante del golpe, y repartida en varios fotogramas.
import * as THREE from 'three'
import type { Engine } from './engine'
import type { Track } from '../../shared/track'
import { Track as Tk } from '../../shared/track'
import { type Celda, CEL, type Golpe, JIT, queda, ranura, RM, Ruina, TAM } from '../../shared/ruina'
import { LIGHT_PARS } from './shaders'

export interface RuinaCol { dentro: [number, number, number]; brasa: [number, number, number] }
const f1 = (v: number) => { const s = String(+v.toFixed(8)); return /[.e]/.test(s) ? s : s + '.' }
const NEV = 32
/** celda de un punto y su estado: idéntico a shared/ruina.ts */
const COMUN = /* glsl */`
uniform highp usampler2D uRuT;uniform highp float uRt;uniform vec3 uRuI[2];
const mat3 ruM=mat3(${[0, 3, 6, 1, 4, 7, 2, 5, 8].map(i => f1(RM[i])).join()});
uint ruH(ivec3 c){uint h=uint(c.x)*0x8da6b343u^uint(c.y)*0xd8163841u^uint(c.z)*0xcb1ab31fu;h=(h^(h>>15))*0x2c1b3c6du;return h^(h>>12);}
vec3 ruJ(uint h){return (vec3(h&1023u,(h>>10)&1023u,(h>>20)&1023u)/1023.-.5)*${f1(2 * JIT)};}
uint ruK(ivec3 c){uvec3 u=uvec3(c+512)&1023u;return u.x|(u.y<<10)|(u.z<<20);}
uvec4 ruB(uint k){uint h=k*0x9e3779b1u;h^=h>>16;for(uint i=0u;i<8u;i++){uint s=h+i;uvec4 t=texelFetch(uRuT,ivec2(int(s&${TAM - 1}u),int((s>>${Math.log2(TAM)})&${TAM - 1}u)),0);if(t.x==k+1u)return t;if(t.x==0u)break;}return uvec4(0u);}
bool ruF(uvec4 t){return t.x!=0u&&uRt>=uintBitsToFloat(t.y)&&uRt<uintBitsToFloat(t.z);}
ivec3 ruC(vec3 p,out ivec3 c2,out float e){vec3 q=ruM*p/${f1(CEL)}-.5,g=floor(q),f=q-g;ivec3 i0=ivec3(g),c1=i0;c2=i0;float a=9.,b=9.;
  for(int i=0;i<8;i++){ivec3 d=ivec3(i&1,(i>>1)&1,i>>2),c=i0+d;vec3 v=vec3(d)+ruJ(ruH(c))-f;float l=dot(v,v);if(l<a){b=a;c2=c1;a=l;c1=c;}else if(l<b){b=l;c2=c;}}e=sqrt(b)-sqrt(a);return c1;}
float ruN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h;vec2 z=vec2(0.,1.);
  #define RH(o) fract(sin(dot(i+o,vec3(12.9898,78.233,37.719)))*43758.5453)
  return mix(mix(mix(RH(z.xxx),RH(z.yxx),f.x),mix(RH(z.xyx),RH(z.yyx),f.x),f.y),mix(mix(RH(z.xxy),RH(z.yxy),f.x),mix(RH(z.xyy),RH(z.yyy),f.x),f.y),f.z);}
/** masa interior: roca con vetas al rojo */
vec3 ruD(vec3 p,float q){float n=ruN(p*1.3)*.55+ruN(p*3.7)*.3+ruN(p*9.)*.15;vec3 c=uRuI[0]*(.35+1.1*n*n);float v=smoothstep(.055,.0,abs(ruN(p*2.1+4.)-.5))*smoothstep(.45,.75,ruN(p*.7+9.));return c+uRuI[1]*(v*.34+q);}
`
const FR = /* glsl */`${COMUN}
vec3 ruE=vec3(0.);float ruG=0.;
bool ruV(vec3 p){ivec3 c,k;float e;c=ruC(p,k,e);uvec4 t=ruB(ruK(c));bool nada=ruF(t);
  if(!nada&&t.x!=0u){float tr=uintBitsToFloat(t.z);
    float g=float(t.w&255u)/255.,cu=uRt>=tr?clamp(1.-(uRt-tr)/1.1,0.,1.):0.;float w=fwidth(e);
    if(g>.03){float an=.015+.10*g*(.55+.45*ruN(p*4.));float l=smoothstep(an+w,an*.4,e)*smoothstep(.03,.2,g);ruG=max(ruG,l*.93);ruE+=uRuI[1]*l*g*g*.55;}
    if(cu>0.)ruE+=uRuI[1]*(smoothstep(.10+w,.0,e)*2.2+.10)*cu*cu;}
  if(!nada&&e<.20){uvec4 u=ruB(ruK(k));if(ruF(u)){float a=uRt-uintBitsToFloat(u.y);ruE+=uRuI[1]*pow(1.-e/.20,3.)*(.45+1.6*exp(-a*1.6));ruG=max(ruG,smoothstep(.2,.02,e)*.55);}}
  return nada;}
`
const VT = /* glsl */`${COMUN}
in uvec3 aPz;flat out uvec3 vPz;out float vCa;uniform vec4 uEv[${NEV * 2}];bool ruO=false;
vec3 ruRo(vec3 p,vec3 k,float a){float c=cos(a),s=sin(a);return p*c+cross(k,p)*s+k*dot(k,p)*(1.-c);}
void ruPo(inout vec3 p,inout vec3 n){
  vPz=aPz;uint k=aPz.x;ivec3 c=ivec3(int(k&1023u),int((k>>10)&1023u),int(k>>20))-512;uvec4 t=ruB(k);vCa=0.;if(!ruF(t)){ruO=true;return;}
  float a=uRt-uintBitsToFloat(t.y),re=uintBitsToFloat(t.z)-uRt;
  if((aPz.y&0x80000000u)!=0u){if(aPz.z!=0u&&ruF(ruB(aPz.z-1u)))ruO=true;vCa=.12+1.1*exp(-a*1.5);return;}   // canto quieto del agujero
  uint h=ruH(c);vec3 ce=((vec3(c)+.5+ruJ(h))*${f1(CEL)})*ruM;int e=int(aPz.y&255u);vec4 E=uEv[e*2],F=uEv[e*2+1];
  p-=n*float((aPz.y>>8)&3u)*.13;
  uint g=(h^(h>>13))*0x5bd1e995u;vec3 rn=vec3(g&255u,(g>>8)&255u,(g>>16)&255u)/127.5-1.;float u=float(g>>24)/255.;
  vec3 d=ce-E.xyz;float ce0=clamp(length(d)/E.w,0.,1.);float hu=dot(d,F.xyz);d=normalize(d+F.xyz*(hu>-.9?E.w*.75:-E.w*.3)+rn*E.w*.45);
  float ex=1.-exp(-a*2.3),v=F.w>1.5&&F.w<2.5?2.2:F.w>2.5?6.5:7.5;v*=(.45+1.1*u)*(1.25-.6*ce0);
  float lib=F.w>1.5&&F.w<2.5?.45:1.;vec3 of=d*v*ex*.62+(d-F.xyz*dot(d,F.xyz))*(1.5+2.5*u)*ex*lib+F.xyz*(3.4+5.*u*u-max(hu,-1.)*.5)*smoothstep(.05,1.5+.8*u,a)*lib+rn*.10*min(a,9.)+rn.zxy*sin(uRt*.7+u*40.)*.22*ex;
  if(F.w>.5&&F.w<1.5){float w=a*2.6+u*6.28;vec3 x=normalize(cross(F.xyz,rn+.01)),y=cross(F.xyz,x);float R=E.w*(.25+.6*u)*(.35+.65*exp(-a*.5));of=mix(of,E.xyz+F.xyz*(2.6+1.6*rn.x)+(x*cos(w)+y*sin(w))*R-ce,smoothstep(0.,.9,a));}
  float q=clamp(1.-re/(1.05+.5*u),0.,1.);q=q*q*(3.-2.*q);of*=1.-q;
  vec3 ax=normalize(rn.yzx+.02);float an=((2.+7.*u)*ex*1.4+(.25+.5*u)*a)*(1.-q);float es=mix(1.,.52+.2*u,smoothstep(.0,1.5,a)*(1.-q));
  p=ce+of+ruRo((p-ce)*es,ax,an);n=ruRo(n,ax,an);vCa=1.5*exp(-a*1.5)+q*q*.9+.05;}
`
const FT = /* glsl */`${COMUN}flat in uvec3 vPz;in float vCa;vec3 ruE=vec3(0.);
bool ruX(vec3 p){ivec3 k;float e;ivec3 c=ruC(p,k,e);if(ruK(c)!=vPz.x)return true;ruE=uRuI[1]*pow(clamp(1.-e/.16,0.,1.),2.)*vCa;return false;}
`
const finMain = (s: string, add: string) => { const i = s.lastIndexOf('}'); return s.slice(0, i) + add + s.slice(i) }
const V_RE = /gl_Position=projectionMatrix\*viewMatrix\*([^;]+);/

interface Pool { m: THREE.Mesh; g: THREE.BufferGeometry; cap: number; n: number; fin: number; at: [string, THREE.BufferAttribute][]; ini: number }
interface Losas { rot: Celda[]; ks: Set<number>; s: number; ev: number; fin: number; i: number }
interface Trab { m: THREE.Mesh; g: Golpe; ks: Set<number>; ev: number; fin: number; i: number }

export class RuinaVista {
  ru = new Ruina(); activa = false
  private tab = new Uint32Array(TAM * TAM * 4); private tf = new Float32Array(this.tab.buffer); private tex: THREE.DataTexture
  private u: Record<string, THREE.IUniform>; private ev: THREE.Vector4[] = Array.from({ length: NEV * 2 }, () => new THREE.Vector4()); private evN = 0
  private roto = new Map<THREE.Material, THREE.ShaderMaterial>(); private pools = new Map<THREE.Material, Pool>(); private canto!: Pool; private road: THREE.ShaderMaterial | null = null
  private fijas: THREE.Mesh[] = []; private fuera = new Map<THREE.Mesh, { mat: THREE.Material; fin: number }>(); private cola: Trab[] = []; private colaL: Losas[] = []; private dmR: THREE.ShaderMaterial | null = null
  private sph = new THREE.Sphere(); private inv = new THREE.Matrix4(); private c = new THREE.Vector3(); private f = Tk.frame(); private tG = 0; private max: number

  constructor(private e: Engine, private grupo: THREE.Group, private tr: Track, col: RuinaCol, private own: (...d: { dispose(): void }[]) => void) {
    this.tex = new THREE.DataTexture(this.tab, TAM, TAM, THREE.RGBAIntegerFormat, THREE.UnsignedIntType); this.tex.internalFormat = 'RGBA32UI'; this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.needsUpdate = true; own(this.tex)
    this.u = { uRuT: { value: this.tex }, uRt: { value: 0 }, uRuI: { value: [new THREE.Vector3(...col.dentro), new THREE.Vector3(...col.brasa)] }, uEv: { value: this.ev } }; this.max = [2600, 5000, 9000, 12000][e.q.tier]
    // variantes de cada material: agujereado (malla original) y trozo (piezas sueltas)
    const vistos = new Map<THREE.Material, THREE.Mesh>()
    grupo.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || !m.geometry.attributes.position) return; const k = m.material as THREE.ShaderMaterial; if (!k.isShaderMaterial || k.userData.eterno || (m.geometry as any).isInstancedBufferGeometry || !/\bin (highp )?vec3 [\w,]*\bvP\b/.test(k.fragmentShader) || !V_RE.test(k.vertexShader)) return; if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); this.fijas.push(m); if (!vistos.has(k)) vistos.set(k, m) })
    const mudos = new THREE.Group(); mudos.name = 'ruina'; grupo.add(mudos)
    for (const [k0, m] of vistos) {
      const k = k0 as THREE.ShaderMaterial, dos = k.side === THREE.DoubleSide, tr0 = k.transparent, us = Object.assign(Object.create(null), k.uniforms, this.u), macizo = !dos && !tr0
      const opc = { glslVersion: THREE.GLSL3, uniforms: us, transparent: tr0, depthWrite: k.depthWrite, blending: k.blending, blendSrc: k.blendSrc, blendDst: k.blendDst, blendSrcAlpha: k.blendSrcAlpha, blendDstAlpha: k.blendDstAlpha, side: THREE.DoubleSide, polygonOffset: k.polygonOffset, polygonOffsetFactor: k.polygonOffsetFactor, polygonOffsetUnits: k.polygonOffsetUnits } as THREE.ShaderMaterialParameters
      const fin = tr0 ? '' : 'o.rgb=mix(o.rgb,uRuI[0]*.10,ruG)+ruE;'
      const r = new THREE.ShaderMaterial({ ...opc, defines: { ...k.defines }, vertexShader: k.vertexShader, fragmentShader: finMain(k.fragmentShader.replace(/void main\(\)\s*\{/, FR + `void main(){if(ruV(vP))discard;${macizo ? 'if(!gl_FrontFacing){o=vec4(ruD(vP,0.)*.22,1.);return;}' : ''}`), fin) }); this.roto.set(k, r)
      const esR = m.name.startsWith('road'); if (esR) this.road = r
      const vs = (m as any).isInstancedMesh ? '#define instanceMatrix mat4(1.)\n' : ''
      const t = new THREE.ShaderMaterial({ ...opc, defines: { ...k.defines }, vertexShader: vs + k.vertexShader.replace(/void main\(\)\s*\{/, VT + 'void main(){').replace(V_RE, (_, x) => `vec4 ruW=${x};{vec3 q=ruW.xyz,w=${/\bvN\b/.test(k.vertexShader) ? 'vN' : 'vec3(0.,1.,0.)'};ruPo(q,w);ruW.xyz=q;${/\bvN\b/.test(k.vertexShader) ? 'vN=w;' : ''}}gl_Position=projectionMatrix*viewMatrix*ruW;if(ruO)gl_Position=vec4(2.,2.,2.,1.);`), fragmentShader: finMain(k.fragmentShader.replace(/void main\(\)\s*\{/, FT + `void main(){${esR ? '' : 'if(ruX(vP))discard;'}if(${macizo ? '!gl_FrontFacing||' : ''}((vPz.y>>8)&3u)!=0u){o=vec4(ruD(vP,.05*vCa)+ruE,1.);return;}`), tr0 ? '' : 'o.rgb+=ruE;') })
      own(r, t); this.pools.set(k, this.pool(m, t, mudos, m.name.startsWith('terreno') || k.defines?.MACRO ? 1 : 0))
      const d = new THREE.Mesh(m.geometry, r); if ((m as any).isInstancedMesh) { const im = new THREE.InstancedMesh(m.geometry, r, 0); im.instanceMatrix = (m as any).instanceMatrix; im.visible = false; mudos.add(im) } else { d.matrixAutoUpdate = false; d.matrix.copy(m.matrix); d.visible = false; mudos.add(d) }
    }
    // cantos: la masa de la calzada, en los trozos y en el borde del agujero
    const mc = e.shader(`out vec3 vP,vN;${VT}void main(){vP=position;vN=normal;vec3 q=position,w=normal;ruPo(q,w);vN=w;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);if(ruO)gl_Position=vec4(2.,2.,2.,1.);}`, `in vec3 vP,vN;layout(location=0) out vec4 o;${LIGHT_PARS}${FT}void main(){vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 c=ruD(vP,0.);c=c*(.45+.9*max(dot(N,uSunDir),0.)*uSunCol*.35+ambient(N))+uRuI[1]*vCa*.22*(.2+ruN(vP*2.6));o=vec4(fogIt(c,vP),1.);}`, this.u, { side: THREE.DoubleSide }); own(mc)
    this.canto = this.pool(null, mc, mudos, 0)
    if (e.q.tier) { this.dmR = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, colorWrite: false, uniforms: this.u, vertexShader: 'out vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `in vec3 vP;${COMUN}void main(){ivec3 k;float e;if(ruF(ruB(ruK(ruC(vP,k,e)))))discard;}` }); own(this.dmR) }
  }
  private pool(m: THREE.Mesh | null, mat: THREE.Material, g0: THREE.Group, _t: number): Pool {
    const cap = Math.round((m ? /world|ciudad/.test(m.name) ? 1.6 : 1 : 1.6) * this.max) * 3, g = new THREE.BufferGeometry(), at: [string, THREE.BufferAttribute][] = [], put = (n: string, a: THREE.BufferAttribute) => { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); at.push([n, a]) }
    put('position', new THREE.BufferAttribute(new Float32Array(cap * 3), 3)); put('normal', new THREE.BufferAttribute(new Int8Array(cap * 4), 4, true)); const pz = new THREE.BufferAttribute(new Uint32Array(cap * 3), 3); (pz as any).gpuType = THREE.IntType; put('aPz', pz)
    if (m) for (const k in m.geometry.attributes) { if (k === 'position' || k === 'normal') continue; const a = m.geometry.attributes[k] as THREE.BufferAttribute, C = a.array.constructor as any; put(k, new THREE.BufferAttribute(new C(cap * a.itemSize), a.itemSize, a.normalized)) }
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); g.setDrawRange(0, 0); const o = new THREE.Mesh(g, mat); o.frustumCulled = false; o.matrixAutoUpdate = false; o.visible = false; if (m) o.renderOrder = m.renderOrder; g0.add(o); this.own(g); return { m: o, g, cap, n: 0, fin: -1e9, at, ini: 0 }
  }
  private reserva(p: Pool, nt: number, fin: number): number { if (this.ru.t > p.fin) p.n = 0; if (p.n + nt * 3 > p.cap) return -1; p.fin = Math.max(p.fin, fin); return p.n }
  private subir(p: Pool, a: number, b: number) { p.n = b; for (const [, q] of p.at) { q.addUpdateRange(a * q.itemSize, (b - a) * q.itemSize); q.needsUpdate = true } p.g.setDrawRange(0, b); p.m.visible = true }

  /** un golpe ya numerado por la sala */
  golpe(g: Golpe): Celda[] {
    const rot = this.ru.golpear(g); this.activa = true; this.tG = 0; this.tabla()
    const fin = g.t + g.d + 2.9, P = this.c.set(g.x, g.y, g.z)
    for (const m of this.fijas) {   // las mallas tocadas pasan a su versión agujereada
      if ((m as any).isInstancedMesh) { if (!this.tocaInst(m as THREE.InstancedMesh, P, g.r)) continue } else { this.sph.copy(m.geometry.boundingSphere!).applyMatrix4(m.matrixWorld); if (this.sph.center.distanceTo(P) > this.sph.radius + g.r + .5) continue }
      const q = this.fuera.get(m); if (q) q.fin = Math.max(q.fin, fin); else { this.fuera.set(m, { mat: m.material as THREE.Material, fin }); m.material = this.roto.get(m.material as THREE.Material)!; if (this.dmR && m.userData.dk === 's') m.userData.dm = this.dmR }
      if (rot.length && m.visible && !m.name.endsWith('~1') && !(this.road && m.name.startsWith('road'))) this.cola.push({ m, g, ks: null as any, ev: this.evN, fin, i: 0 })
    }
    if (rot.length) {
      const ks = new Set(rot.map(c => c.k)); for (const q of this.cola) if (q.ev === this.evN && !q.ks) q.ks = ks
      const s = this.tr.nearest(g.x, g.y, g.z), F = this.tr.at(s, this.f); this.ev[this.evN * 2].set(g.x, g.y, g.z, g.r); this.ev[this.evN * 2 + 1].set(F.ux, F.uy, F.uz, g.k)
      if (this.road) this.colaL.push({ rot, ks, s, ev: this.evN, fin, i: 0 })
      this.evN = (this.evN + 1) % NEV
    }
    return rot
  }
  private mi = new THREE.Matrix4()
  private tocaInst(m: THREE.InstancedMesh, P: THREE.Vector3, r: number) { if (!m.count || !m.visible) return false; const A = m.instanceMatrix.array, b = m.geometry.boundingSphere!; for (let i = 0; i < m.count; i++) { const o = i * 16, x = b.center.x, y = b.center.y, z = b.center.z, s = Math.hypot(A[o], A[o + 1], A[o + 2]), X = A[o] * x + A[o + 4] * y + A[o + 8] * z + A[o + 12] - P.x, Y = A[o + 1] * x + A[o + 5] * y + A[o + 9] * z + A[o + 13] - P.y, Z = A[o + 2] * x + A[o + 6] * y + A[o + 10] * z + A[o + 14] - P.z; if (X * X + Y * Y + Z * Z < (b.radius * s + r) ** 2) return true } return false }
  private tabla() {
    const T = this.tab, F = this.tf; T.fill(0); const t = this.ru.t; let n = 0; if (this.ru.celdas.size > TAM * TAM * .8) for (const [k, c] of this.ru.celdas) if (c.tr + 1.5 < t && queda(c, t) < .3) this.ru.celdas.delete(k)
    for (const c of this.ru.celdas.values()) { const d = queda(c, t); if (d <= 0 && c.tr + 1.2 < t) continue; if (n++ > TAM * TAM * .85) break; const h = ranura(c.k); for (let i = 0; i < 8; i++) { const s = (h + i) & (TAM * TAM - 1), o = s * 4; if (T[o]) continue; T[o] = c.k + 1; F[o + 1] = c.tb; F[o + 2] = c.tr; T[o + 3] = Math.min(255, d * 255) | 0; break } }
    this.tex.needsUpdate = true; return n
  }
  /** arranca los triángulos de una malla que caen en las celdas rotas; devuelve true al terminar */
  private arranca(q: Trab, hasta: number): boolean {
    const { m, g, ks } = q, mat = this.fuera.get(m)?.mat; if (!mat || !ks) return true; const p = this.pools.get(mat)!, G = m.geometry, I = G.index?.array, A = G.attributes, pos = A.position.array as any, ps = A.position.itemSize, nt = (I ? I.length : A.position.count) / 3, im = (m as any).isInstancedMesh ? m as THREE.InstancedMesh : null, NI = im ? im.count : 1, ru = this.ru, capas = (mat as any).defines?.MACRO ? 3 : 1
    const K: number[] = []; let tri = q.i % 1e7, ins = Math.floor(q.i / 1e7), ini = this.reserva(p, 1, q.fin); if (ini < 0) return true; let n = ini; const lim = Math.min(p.cap, ini + this.max * 3)
    for (; ins < NI; ins++, tri = 0) {
      if (im) { im.getMatrixAt(ins, this.mi); this.mi.premultiply(m.matrixWorld) } else this.mi.copy(m.matrixWorld)
      const E = this.mi.elements, sc = Math.hypot(E[0], E[1], E[2]); if (sc < 1e-6) continue; this.c.set(g.x, g.y, g.z).applyMatrix4(this.inv.copy(this.mi).invert()); const { x: cx, y: cy, z: cz } = this.c, R = (g.r + .2) / sc; if (im && this.c.distanceTo(G.boundingSphere!.center) > G.boundingSphere!.radius + R) continue
      for (; tri < nt; tri++) {
        if ((tri & 1023) === 1023 && performance.now() > hasta) { if (n > ini) this.subir(p, ini, n); q.i = ins * 1e7 + tri; return false }
        const a = (I ? I[tri * 3] : tri * 3) * ps, b = (I ? I[tri * 3 + 1] : tri * 3 + 1) * ps, c = (I ? I[tri * 3 + 2] : tri * 3 + 2) * ps, ax = pos[a], ay = pos[a + 1], az = pos[a + 2], bx = pos[b], by = pos[b + 1], bz = pos[b + 2], dx = pos[c], dy = pos[c + 1], dz = pos[c + 2]
        if (ax < cx - R && bx < cx - R && dx < cx - R || ax > cx + R && bx > cx + R && dx > cx + R || ay < cy - R && by < cy - R && dy < cy - R || ay > cy + R && by > cy + R && dy > cy + R || az < cz - R && bz < cz - R && dz < cz - R || az > cz + R && bz > cz + R && dz > cz + R) continue
        const W = (x: number, y: number, z: number, o: number) => { V[o] = E[0] * x + E[4] * y + E[8] * z + E[12]; V[o + 1] = E[1] * x + E[5] * y + E[9] * z + E[13]; V[o + 2] = E[2] * x + E[6] * y + E[10] * z + E[14] }; W(ax, ay, az, 0); W(bx, by, bz, 3); W(dx, dy, dz, 6)
        const l = Math.max(Math.hypot(V[0] - V[3], V[1] - V[4], V[2] - V[5]), Math.hypot(V[0] - V[6], V[1] - V[7], V[2] - V[8]), Math.hypot(V[3] - V[6], V[4] - V[7], V[5] - V[8])), N = Math.max(1, Math.min(26, Math.ceil(l / .5))); K.length = 0
        for (let i = 0; i <= N; i++) for (let j = 0; j <= N - i; j++) { const u = i / N, v = j / N, w = 1 - u - v, k = ru.celda(V[0] * w + V[3] * u + V[6] * v, V[1] * w + V[4] * u + V[7] * v, V[2] * w + V[5] * u + V[8] * v); if (ks.has(k) && !K.includes(k)) K.push(k) }
        for (const k of K) for (let ca = 0; ca < capas; ca++) { if (n + 3 > lim) { this.subir(p, ini, n); return true } this.tri(p, n, G, a / ps, b / ps, c / ps, V, E, sc, k, q.ev | ca << 8, im, ins); n += 3 }
      }
    }
    if (n > ini) this.subir(p, ini, n); return true
  }
  private tri(p: Pool, n: number, G: THREE.BufferGeometry, a: number, b: number, c: number, V: Float64Array, E: number[], sc: number, k: number, ev: number, im: THREE.InstancedMesh | null, ins: number) {
    for (const [nm, d] of p.at) {
      const D = d.array as any, z = d.itemSize
      if (nm === 'position') for (let i = 0; i < 9; i++) D[n * 3 + i] = V[i]
      else if (nm === 'aPz') for (let i = 0; i < 3; i++) { D[(n + i) * 3] = k; D[(n + i) * 3 + 1] = ev; D[(n + i) * 3 + 2] = 0 }
      else { const s = G.attributes[nm]; if (!s) continue; const S = s.array as any, y = s.itemSize
        if (nm === 'normal') { const e = S instanceof Int8Array ? 1 / 127 : 1; [a, b, c].forEach((q, i) => { const x = S[q * y] * e, w = S[q * y + 1] * e, u = S[q * y + 2] * e, o = (n + i) * 4; D[o] = (E[0] * x + E[4] * w + E[8] * u) / sc * 127; D[o + 1] = (E[1] * x + E[5] * w + E[9] * u) / sc * 127; D[o + 2] = (E[2] * x + E[6] * w + E[10] * u) / sc * 127 }) }
        else if ((s as any).isInstancedBufferAttribute) for (let i = 0; i < 3; i++) for (let j = 0; j < z; j++) D[(n + i) * z + j] = S[ins * y + j]
        else for (let j = 0; j < z; j++) { D[n * z + j] = S[a * y + j]; D[(n + 1) * z + j] = S[b * y + j]; D[(n + 2) * z + j] = S[c * y + j] } }
    } void im
  }
  /** la calzada se rompe en losas macizas: polígono exacto de cada celda, con grosor, y el canto del agujero */
  private losas(q0: Losas, hasta: number): boolean {
    const { rot, ks, s: s0, ev, fin } = q0
    const tr = this.tr, f = this.f, rp = this.pools.get([...this.roto.entries()].find(e => e[1] === this.road)![0])!, cp = this.canto, o = [0, 0, 0], q = [0, 0, 0], ini = this.reserva(rp, 1, fin), ini2 = this.reserva(cp, 1, fin); if (ini < 0 || ini2 < 0) return true; let n = ini, m = ini2
    const RA = rp.g.attributes.aRoad?.array as Float32Array, CA = rp.g.attributes.aCol?.array as any, P1 = rp.g.attributes.position.array as any, N1 = rp.g.attributes.normal.array as any, Z1 = rp.g.attributes.aPz.array as any, P2 = cp.g.attributes.position.array as any, N2 = cp.g.attributes.normal.array as any, Z2 = cp.g.attributes.aPz.array as any
    const v2 = (p: number[], nx: number, ny: number, nz: number, k: number, e: number, z: number) => { P2[m * 3] = p[0]; P2[m * 3 + 1] = p[1]; P2[m * 3 + 2] = p[2]; N2[m * 4] = nx * 127; N2[m * 4 + 1] = ny * 127; N2[m * 4 + 2] = nz * 127; Z2[m * 3] = k; Z2[m * 3 + 1] = e; Z2[m * 3 + 2] = z; m++ }
    for (; q0.i < rot.length; q0.i++) {
      const c = rot[q0.i]; if ((q0.i & 7) === 7 && performance.now() > hasta) break
      if (n + 30 > rp.cap || m + 140 > cp.cap) { q0.i = 1e9; break }
      Ruina.centro(c.i, c.j, c.l, o); const s = tr.project(o[0], o[1], o[2], s0), i = tr.idx(s); if (!tr.solid[i]) continue; tr.at(s, f)
      const x = o[0] - f.px, y = o[1] - f.py, z = o[2] - f.pz, lat = x * f.rx + y * f.ry + z * f.rz, L = tr.limL(i), Rr = tr.limR(i), sh = tr.surfH(s, lat), hh = x * f.ux + y * f.uy + z * f.uz - sh; if (Math.abs(hh) > CEL * 1.25 || lat < -L - 1.2 || lat > Rr + 1.2) continue
      // plano local: origen bajo el centro de la celda; se recorta con las mediatrices de las vecinas
      const O = [f.px + f.rx * lat + f.ux * sh, f.py + f.ry * lat + f.uy * sh, f.pz + f.rz * lat + f.uz * sh]; let pg: number[][] = [[-2, -2, 0], [2, -2, 0], [2, 2, 0], [-2, 2, 0]]   // [avance, lateral, vecina del lado que empieza aquí]
      const corta = (a: number, b: number, d: number, w: number) => { const r: number[][] = []; for (let u = 0; u < pg.length; u++) { const A = pg[u], B = pg[(u + 1) % pg.length], da = A[0] * a + A[1] * b - d, db = B[0] * a + B[1] * b - d; if (da <= 0) r.push(A); if (da <= 0 !== db <= 0) { const t = da / (da - db); r.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, da <= 0 ? w : A[2]]) } } pg = r }
      for (let e = 0; e < 27 && pg.length > 2; e++) { if (e === 13) continue; const I = c.i + e % 3 - 1, J = c.j + (e / 3 | 0) % 3 - 1, H = c.l + (e / 9 | 0) - 1; Ruina.centro(I, J, H, q); const dx = q[0] - o[0], dy = q[1] - o[1], dz = q[2] - o[2], d = (q[0] * q[0] + q[1] * q[1] + q[2] * q[2] - o[0] * o[0] - o[1] * o[1] - o[2] * o[2]) / 2 - (O[0] * dx + O[1] * dy + O[2] * dz); corta(dx * f.fx + dy * f.fy + dz * f.fz, dx * f.rx + dy * f.ry + dz * f.rz, d, (((I + 512) & 1023) | ((J + 512) & 1023) << 10 | ((H + 512) & 1023) << 20) + 1) }
      if (pg.length > 2) corta(0, 1, Rr - lat, 0); if (pg.length > 2) corta(0, -1, L + lat, 0); if (pg.length < 3) continue
      const K = tr.K[i], sup: number[][] = pg.map(v => { const sv = s + v[0] / Math.max(.35, 1 + K * lat), lv = lat + v[1]; tr.at(sv, f); const h = tr.surfH(sv, lv); return [f.px + f.rx * lv + f.ux * h, f.py + f.ry * lv + f.uy * h, f.pz + f.rz * lv + f.uz * h, lv, sv, f.ux, f.uy, f.uz] })
      tr.at(s, f); const ux = f.ux, uy = f.uy, uz = f.uz, baja = (p: number[], d: number) => [p[0] - ux * d, p[1] - uy * d, p[2] - uz * d], G = .62
      const top = (p: number[]) => { P1[n * 3] = p[0]; P1[n * 3 + 1] = p[1]; P1[n * 3 + 2] = p[2]; N1[n * 4] = p[5] * 127; N1[n * 4 + 1] = p[6] * 127; N1[n * 4 + 2] = p[7] * 127; Z1[n * 3] = c.k; Z1[n * 3 + 1] = ev; Z1[n * 3 + 2] = 0; if (RA) { RA[n * 4] = p[3]; RA[n * 4 + 1] = p[4]; RA[n * 4 + 2] = tr.W[i] / 2; RA[n * 4 + 3] = tr.line[i] + tr.surf[i] * 100 } if (CA) CA[n * 4 + 3] = CA[n * 4] = 255; n++ }
      for (let u = 1; u < sup.length - 1; u++) { top(sup[0]); top(sup[u + 1]); top(sup[u]); for (const w of [sup[0], sup[u], sup[u + 1]]) v2(baja(w, G), -ux, -uy, -uz, c.k, ev, 0) }
      for (let u = 0; u < sup.length; u++) { const A = sup[u], B = sup[(u + 1) % sup.length], w = pg[u][2]; let nx = (B[1] - A[1]) * uz - (B[2] - A[2]) * uy, ny = (B[2] - A[2]) * ux - (B[0] - A[0]) * uz, nz = (B[0] - A[0]) * uy - (B[1] - A[1]) * ux; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l
        const cara = (g: number, sg: number, e: number, z: number) => { const a = baja(A, g), b = baja(B, g); for (const p of [A, B, b, A, b, a]) v2(p, nx * sg, ny * sg, nz * sg, c.k, e, z) }; cara(G, 1, ev, 0)
        if (w && !ks.has(w - 1)) cara(1.5, -1, (ev | 0x80000000) >>> 0, w) }
    }
    if (n > ini) this.subir(rp, ini, n); if (m > ini2) this.subir(cp, ini2, m); return q0.i >= rot.length
  }
  /** calienta el código y los sombreadores durante la carga, para que el primer golpe no dé tirón */
  ensayo() { for (const k of [.13, .37, .61, .83]) { const p = this.tr.point(this.tr.length * k, 0, 0); this.golpe({ x: p.x, y: p.y, z: p.z, r: 4.9, p: 3, m: 9, t: 0, d: 10, k: 0 }); while (this.colaL.length) if (this.losas(this.colaL[0], 1e12)) this.colaL.shift(); while (this.cola.length) { this.arranca(this.cola[0], 1e12); this.cola.shift() } } }
  /** cada fotograma, con el reloj de la carrera */
  update(t: number, dt: number) {
    if (!this.activa) return; this.ru.t = t; this.u.uRt.value = t
    if (this.cola.length || this.colaL.length) { const fin = performance.now() + (this.e.q.tier ? 2.2 : 1.6); while (this.colaL.length && performance.now() < fin) if (this.losas(this.colaL[0], fin)) this.colaL.shift(); else break
      while (this.cola.length && performance.now() < fin) if (this.arranca(this.cola[0], fin)) this.cola.shift(); else break }
    for (const [m, q] of this.fuera) if (t > q.fin) { m.material = q.mat; if (m.userData.dm === this.dmR) delete m.userData.dm; this.fuera.delete(m) }
    let viva = this.cola.length + this.colaL.length > 0 || this.fuera.size > 0; for (const p of [...this.pools.values(), this.canto]) { if (p.m.visible && t > p.fin) { p.m.visible = false; p.n = 0; p.g.setDrawRange(0, 0) } viva ||= p.m.visible }
    if ((this.tG += dt) > .4) { this.tG = 0; this.tabla() } if (!viva) this.activa = false
  }
  reset() { this.ru.reset(); for (const [m, q] of this.fuera) { m.material = q.mat; if (m.userData.dm === this.dmR) delete m.userData.dm } this.fuera.clear(); this.cola.length = this.colaL.length = 0; for (const p of [...this.pools.values(), this.canto]) { p.m.visible = false; p.n = 0; p.fin = -1e9 } this.activa = false }
}
const V = new Float64Array(9)
