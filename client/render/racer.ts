// Corredor: malla única (chasis + piloto) con animación procedural.
import * as THREE from 'three'
import { MeshoptDecoder } from 'meshoptimizer'
import { B, NB } from '../../shared/rig'
import { CHARS, type Loadout } from '../../shared/types'
import type { Engine } from './engine'
import { LIGHT_PARS, NOISE, s2l } from './shaders'
import { Rig, Spring } from './rig'

export interface RigFile { kind: string; j: number[][]; steer: number[]; ex?: number[][]; exR?: number; wr?: number[]; lods: { pos: Float32Array; nor: Int8Array; col: Uint8Array; mat: Uint8Array; si: Uint8Array; sw: Uint8Array; uv: Uint16Array; idx: Uint32Array }[] }
const cache = new Map<string, Promise<RigFile>>()
export function loadRig(id: string): Promise<RigFile> {
  let p = cache.get(id); if (!p) cache.set(id, p = (async () => {
    await MeshoptDecoder.ready; const r = await fetch(`/gen/${id}.rig`); if (!r.ok) throw new Error(id + ' ' + r.status); const buf = new Uint8Array(await r.arrayBuffer()), jl = new DataView(buf.buffer).getUint32(4, true), h = JSON.parse(new TextDecoder().decode(buf.subarray(8, 8 + jl))), b0 = 8 + jl
    h.lods = h.lods.map((l: any) => {
      const S = 28, vb = new Uint8Array(l.v * S), ib = new Uint8Array(l.i * 4); MeshoptDecoder.decodeVertexBuffer(vb, l.v, S, buf.subarray(b0 + l.V[0], b0 + l.V[0] + l.V[1])); MeshoptDecoder.decodeIndexBuffer(ib, l.i, 4, buf.subarray(b0 + l.X[0], b0 + l.X[0] + l.X[1]))
      const n = l.v, i16 = new Int16Array(vb.buffer), i8 = new Int8Array(vb.buffer), u16 = new Uint16Array(vb.buffer), o = { pos: new Float32Array(n * 3), nor: new Int8Array(n * 4), col: new Uint8Array(n * 4), mat: new Uint8Array(n * 4), si: new Uint8Array(n * 4), sw: new Uint8Array(n * 4), uv: new Uint16Array(n * 2), idx: new Uint32Array(ib.buffer) }
      for (let i = 0; i < n; i++) { const q = i * S; for (let k = 0; k < 3; k++) o.pos[i * 3 + k] = i16[q / 2 + k] / 8192; let x = i8[q + 6] / 127, y = i8[q + 7] / 127; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const a = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = a } const L = 127 / Math.hypot(x, y, z); o.nor[i * 4] = x * L; o.nor[i * 4 + 1] = y * L; o.nor[i * 4 + 2] = z * L; for (let k = 0; k < 4; k++) { o.col[i * 4 + k] = vb[q + 8 + k]; o.mat[i * 4 + k] = vb[q + 12 + k]; o.si[i * 4 + k] = vb[q + 16 + k]; o.sw[i * 4 + k] = vb[q + 20 + k] } o.uv[i * 2] = u16[q / 2 + 12]; o.uv[i * 2 + 1] = u16[q / 2 + 13] }
      return o
    }); return h
  })()); return p
}
function mergeGeo(a: RigFile['lods'][0], b: RigFile['lods'][0]) {
  const cat = <T extends Float32Array | Int8Array | Uint8Array | Uint16Array>(x: T, y: T): T => { const o = new (x.constructor as any)(x.length + y.length); o.set(x); o.set(y, x.length); return o }, g = new THREE.BufferGeometry(), n = a.pos.length / 3
  const A = (k: string, arr: any, s: number, nm = false) => g.setAttribute(k, new THREE.BufferAttribute(arr, s, nm))
  A('position', cat(a.pos, b.pos), 3); A('normal', cat(a.nor, b.nor), 4, true); A('aCol', cat(a.col, b.col), 4, true); A('aMat', cat(a.mat, b.mat), 4, true); A('aSi', cat(a.si, b.si), 4); A('aSw', cat(a.sw, b.sw), 4, true); A('aUv', cat(a.uv, b.uv), 2, true)
  const t = n + b.pos.length / 3, idx = new (t < 65536 ? Uint16Array : Uint32Array)(a.idx.length + b.idx.length); idx.set(a.idx); for (let i = 0; i < b.idx.length; i++) idx[a.idx.length + i] = b.idx[i] + n; g.setIndex(new THREE.BufferAttribute(idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .8, 0), 2.1); return g
}
const SKIN = /* glsl */`
in vec4 aSi,aSw;uniform vec4 uB[${NB * 3}];
void skin(inout vec3 p,inout vec3 n){vec4 a=vec4(0.),b=vec4(0.),c=vec4(0.);for(int i=0;i<4;i++){float w=aSw[i];if(w>0.){int k=int(aSi[i]+.5)*3;a+=uB[k]*w;b+=uB[k+1]*w;c+=uB[k+2]*w;}}vec4 q=vec4(p,1.);p=vec3(dot(a,q),dot(b,q),dot(c,q));n=vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n));}
`
const KV = /* glsl */`
in vec4 aCol,aMat;in vec2 aUv;out vec3 vP,vR,vRn;centroid out vec3 vN;centroid out vec4 vC;out vec2 vUv;flat out vec4 vM;uniform vec3 uP1,uP2,uP3;
${s2l}
${SKIN}
void main(){vec3 p=position,n=normal;vR=p;vRn=n;skin(p,n);vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*n;vC=vec4(s2l(aCol.rgb),aCol.a);vM=aMat;vUv=aUv;int l=int(aMat.w*255.+.5);if(l==1)vC.rgb*=uP1;else if(l==2)vC.rgb*=uP2;else if(l==3)vC.rgb*=uP3;gl_Position=projectionMatrix*viewMatrix*w;}`
const KD = /* glsl */`${SKIN}void main(){vec3 p=position,n=normal;skin(p,n);gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.);}`
const KF = /* glsl */`
in vec3 vP,vR,vRn;centroid in vec3 vN;centroid in vec4 vC;in vec2 vUv;flat in vec4 vM;layout(location=0) out vec4 o;
uniform sampler2D uNum;uniform vec4 uNumR;uniform vec3 uGlow;uniform float uHeat,uBrake,uStar,uFlash,uGhost,uCharge,uLamp;
${LIGHT_PARS}
${NOISE}
vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}
void main(){
  int l=int(vM.w*255.+.5);
  vec3 N=normalize(vN),V=normalize(uCam-vP),alb=vC.rgb;float ro=vM.x,me=vM.y,ao=vC.a;vec3 em=vC.rgb*vM.z*vM.z*8.;
  float coat=0.,fuzz=0.,sss=0.;
  if(l==4){vec2 u=vUv*uNumR.zw+uNumR.xy;vec4 t=texture(uNum,u);float disc=vC.r>.5?t.r:0.;float a=max(disc,max(t.g,t.b));if(a<.5)discard;alb=mix(vec3(.9,.82,.66),vec3(.012,.01,.03),t.g);if(vC.r<.5)alb=t.g>.5?vec3(.9,.82,.66):vec3(.012,.01,.03);coat=1.;ro=.3;}
  else if(l>=1&&l<=3||l==7){coat=1.;if(l<4){float fl=h31(floor(vR*420.));N=normalize(N+(vec3(fl,fract(fl*7.3),fract(fl*13.7))-.5)*.03);alb*=.86;}}
  else if(l==5){float d=vn3(vR*22.);alb=mix(alb,vec3(.10,.075,.06),smoothstep(.35,.8,d)*.45);ro=.9;}
  else if(l==6){vec3 q=vR*vec3(150.,60.,150.);float f=vn3(q)*.6+vn3(q*2.3)*.4;alb*=.8+.4*f;N=normalize(N+(vec3(vn3(q+3.),vn3(q+9.),vn3(q+17.))-.5)*.42);fuzz=1.;}
  else if(l==8){sss=1.;}
  else if(l==12){vec3 q=vR*260.;float w=sin(q.x+q.z)*sin(q.y);alb*=.94+.07*w;fuzz=.35;}
  else if(l==16){float sl=.72+.28*sin(vR.y*520.+uTime*9.);float vg=1.-.35*dot(vR.xy-vec2(0.,1.262),vR.xy-vec2(0.,1.262))*14.;em=vec3(.012,.085,.085)*sl*vg*2.2;}
  else if(l==13){em=vec3(3.,2.7,2.1)*(.25+uLamp);}
  else if(l==14){em=vec3(2.2,.11,.05)*(.35+uBrake*2.6);}
  else if(l==15){em=vec3(4.5,1.35,.3)*uHeat*uHeat*uHeat*2.4;}
  float sh=shadow(vP,normalize(vN));
  float nv=max(dot(N,V),1e-3),nl=dot(N,uSunDir);
  vec3 c=shade(alb,N,V,ro,me,ao,sh);
  if(coat>0.){vec3 Ng=normalize(vN),R=reflect(-V,Ng);float n2=max(dot(Ng,V),1e-3),fr=.04+.96*pow(1.-n2,5.);vec3 H=normalize(uSunDir+V);float nh=max(dot(Ng,H),0.);vec3 gx=dFdx(Ng),gy=dFdy(Ng);float a2=.0012+min(.6*(dot(gx,gx)+dot(gy,gy)),.35),d=nh*nh*(a2-1.)+1.;
    c+=(envS(R,.03)*fr*mix(.35,1.,ao)+uSunCol*sh*min(a2/(3.1416*d*d)*.25,6.)*(.04+.5*pow(1.-max(dot(uSunDir,H),0.),5.))*max(dot(Ng,uSunDir),0.)*2.)*(l==4?.6:1.);}
  if(sss>0.){float w=clamp((nl+.45)/1.45,0.,1.),w0=max(nl,0.);c+=alb*uSunCol*(w*w-w0*.0)*.0+alb*alb*uSunCol*vec3(1.,.45,.35)*max(w-w0,0.)*.55*mix(.35,1.,sh)*ao;c+=alb*ambient(N)*pow(1.-nv,3.)*.5*ao;}
  if(fuzz>0.){float rim=pow(1.-nv,2.6);c+=alb*(ambient(N)*1.3+uSunCol*(.25+.75*max(dot(-V,uSunDir)*.5+.5,0.))*.35*mix(.3,1.,sh))*rim*fuzz*ao*1.4;}
  if(l==10){vec3 vr=normalize((viewMatrix*vec4(reflect(-V,normalize(vN)),0.)).xyz);float h=smoothstep(.965,.985,dot(vr,normalize(vec3(-.42,.62,.66))))+.45*smoothstep(.985,.996,dot(vr,normalize(vec3(.4,-.35,.85))));c=mix(c,vec3(2.1),clamp(h,0.,1.));}
  // luz de contorno: separa la silueta del fondo
  float rm=pow(1.-nv,3.5)*clamp(N.y*.6+.55,0.,1.);c+=(uAmbUp*.55+uFogSun*.12)*rm*ao*(1.-me)*.8;
  c+=em;
  c+=uGlow*(rm*2.4+.10+max(-N.y,0.)*.4)*(.6+.4*sin(uTime*24.));
  if(uStar>0.){vec3 h=hue(vR.y*.35+vR.z*.3-uTime*1.3);c=mix(c,c*.35+h*(.35+1.7*pow(1.-nv,1.6))*1.5,uStar);}
  c=mix(c,vec3(2.4,2.2,1.9),uFlash);
  o=vec4(fogIt(c,vP)*uGhost,uGhost);
}`
let numTex: THREE.Texture | null = null
function numbers(): THREE.Texture {
  if (numTex) return numTex; const S = 256, cv = document.createElement('canvas'); cv.width = S * 4; cv.height = S * 2; const x = cv.getContext('2d')!
  const draw = () => { x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, cv.width, cv.height); CHARS.forEach((c, i) => { const X = (i % 4) * S + S / 2, Y = (i >> 2) * S + S / 2; x.save(); x.translate(X, Y); x.globalCompositeOperation = 'lighter'; x.fillStyle = '#f00'; x.beginPath(); x.arc(0, 0, S * .47, 0, 7); x.fill(); x.font = `italic 900 ${S * .62}px "Anybody", "Arial Black", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; const w = x.measureText(c.num).width; x.scale(Math.min(1.12, S * .8 / w), 1.12); x.fillStyle = '#0f0'; x.strokeStyle = '#00f'; x.lineWidth = S * .1; x.lineJoin = 'round'; x.strokeText(c.num, 0, S * .035); x.fillText(c.num, 0, S * .035); x.restore() }) }
  draw(); numTex = new THREE.CanvasTexture(cv); numTex.colorSpace = THREE.NoColorSpace; numTex.anisotropy = 8; numTex.flipY = false; const t = numTex; document.fonts?.load?.(`italic 900 100px "Anybody"`).then(() => { draw(); t.needsUpdate = true }).catch(() => { }); return numTex
}
const lin = (h: string) => { const f = (i: number) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c * (c * (c * .305306011 + .682171111) + .012522878) }; return new THREE.Vector3(f(1), f(3), f(5)) }
const Q0 = new Float32Array(4), Q1 = new Float32Array(4)
/** a = a * b (los cuatro primeros) */
const qMul = (a: Float32Array, b: Float32Array) => { const x = a[0], y = a[1], z = a[2], w = a[3], X = b[0], Y = b[1], Z = b[2], W = b[3]; a[0] = w * X + x * W + y * Z - z * Y; a[1] = w * Y - x * Z + y * W + z * X; a[2] = w * Z + x * Y - y * X + z * W; a[3] = w * W - x * X - y * Y - z * Z }
const cl = (v: number, a = 0, b = 1) => v < a ? a : v > b ? b : v, sm = (a: number, b: number, v: number) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t) }

export type Pose = 'race' | 'win' | 'lose' | 'menu'
/** Entrada de la animación (la rellena el juego cada fotograma) */
export interface RState { speed: number; steer: number; drift: number; driftYaw: number; driftLv: number; ground: boolean; air: number; boost: number; boostKind: number; trick: number; trickT: number; trickId: number; spinT: number; spinKind: number; shrink: number; star: boolean; brake: boolean; lookBack: boolean; ghost: number; inv: boolean; idleRev: number }
export const newRState = (): RState => ({ speed: 0, steer: 0, drift: 0, driftYaw: 0, driftLv: 0, ground: true, air: 0, boost: 0, boostKind: 0, trick: 0, trickT: 0, trickId: 0, spinT: 0, spinKind: 0, shrink: 0, star: false, brake: false, lookBack: false, ghost: 0, inv: false, idleRev: 0 })
const LV = [[0, 0, 0], [.1, .55, 1.6], [1.7, .6, .08], [1.25, .25, 1.9]]

export class Racer {
  root = new THREE.Object3D(); lods: THREE.Mesh[] = []; mat: THREE.ShaderMaterial; dm: THREE.ShaderMaterial; rig: Rig
  st = newRState(); pose: Pose = 'race'; ex: number[][]; exR: number; wr: number[]
  u: Record<string, THREE.IUniform>
  /** transformación visual extra del conjunto (trucos, golpes) */
  private t = Math.random() * 10; private blink = 1; private blinkT = 1 + Math.random() * 3; private wheelA = [0, 0]
  private heave = new Spring(4.2, .28); private pitch = new Spring(3.1, .32); private roll = new Spring(3.0, .34); private lean = new Spring(3.2, .55); private nod = new Spring(3.6, .42); private hy = new Spring(3.4, .6); private hr = new Spring(3, .5); private sqS = new Spring(5.5, .26); private st2 = new Spring(5, .7); private yawS = new Spring(4.5, .75)
  private arm = [new Spring(3.5, .55), new Spring(3.5, .55)]; private jaw = new Spring(5, .5); private lid = new Spring(8, .8)
  private ch = Array.from({ length: 4 }, (_, i) => ({ a: new Spring([2.4, 2.4, 1.5, 3.4][i], [.18, .18, .22, .16][i]), b: new Spring([2.0, 2.0, 1.2, 3][i], [.16, .16, .2, .16][i]), a2: new Spring(2.0, .15), b2: new Spring(1.8, .15) }))
  private pv = 0; private wasGround = true; private ps = 0; private eyeX = 0; private eyeXT = 0; private eyeT = 0; tauntT = 0; hitT = 0
  /** objetivo de mirada en espacio local del kart, o NaN */
  look = NaN; excite = 0; shake = 0
  char: number; kart: number

  constructor(private e: Engine, public load: Loadout, c: RigFile, k: RigFile, colors: [string, string], o: { lod?: number; shadow?: boolean } = {}) {
    this.char = load.char; this.kart = load.kart
    const j = new Float32Array(NB * 3), KB = new Set<number>([B.ROOT, B.WFL, B.WFR, B.WRL, B.WRR]); for (let b = 0; b < NB; b++) for (let q = 0; q < 3; q++) j[b * 3 + q] = (KB.has(b) ? k : c).j[b]?.[q] ?? 0
    for (let q = 0; q < 3; q++) { j[B.BODY * 3 + q] = [0, .25, 0][q]; j[B.STEER * 3 + q] = k.j[B.STEER][q] }
    this.rig = new Rig(j); this.steerOff = [c.steer[0] - k.j[B.STEER][0], c.steer[1] - k.j[B.STEER][1], c.steer[2] - k.j[B.STEER][2]]; if (this.steerOff[2]) for (const h of [B.HL, B.HR]) { j[h * 3 + 1] -= this.steerOff[1] * 0; }
    this.ex = k.ex!; this.exR = k.exR!; this.wr = k.wr!
    this.u = { uB: { value: this.rig.m }, uP1: { value: lin(colors[0]) }, uP2: { value: lin(colors[1]) }, uP3: { value: lin(colors[0].toLowerCase() === '#ffb01f' ? '#1B1A2E' : '#FFB01F') }, uNum: { value: numbers() }, uNumR: { value: new THREE.Vector4((load.char % 4) / 4, (load.char >> 2) / 2, .25, .5) }, uGlow: { value: new THREE.Vector3() }, uHeat: { value: 0 }, uBrake: { value: 0 }, uStar: { value: 0 }, uFlash: { value: 0 }, uGhost: { value: 1 }, uCharge: { value: 0 }, uLamp: { value: .4 } }
    this.mat = e.shader(KV, KF, this.u, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }); this.dm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: KD, fragmentShader: 'void main(){}', uniforms: this.u, colorWrite: false, side: THREE.DoubleSide })
    // la malla del volante de Rexa se desplaza: sus manos en reposo están relativas a su volante
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(mergeGeo(k.lods[i], c.lods[i]), this.mat); m.visible = i === (o.lod ?? 0); m.userData.dm = this.dm; this.lods.push(m); this.root.add(m); if (o.shadow !== false) e.addCaster(m, 'k') }
    // solo profundidad: con el kart entero translúcido no se ven sus tripas
    if (e.q.tier < 2) this.lods[0].userData.sg = this.lods[1].geometry // la sombra se conforma con menos triángulos
    this.pm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: KD, fragmentShader: 'void main(){}', uniforms: this.u, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }); this.pre = new THREE.Mesh(this.lods[0].geometry, this.pm); this.pre.renderOrder = 14; this.pre.visible = false; this.root.add(this.pre)
    e.scene.add(this.root); this.update(1 / 60)
  }
  private steerOff: number[]; private pre: THREE.Mesh; private pm: THREE.ShaderMaterial
  /** opacidad del kart entero (0..1): rivales pegados a la cámara y fantasma */
  alpha = 1
  setColors(c: [string, string]) { this.u.uP1.value.copy(lin(c[0])); this.u.uP2.value.copy(lin(c[1])); this.u.uP3.value.copy(lin(c[0].toLowerCase() === '#ffb01f' ? '#1B1A2E' : '#FFB01F')) }
  setLod(i: number) { for (let k = 0; k < 3; k++) this.lods[k].visible = k === i }
  dispose() { this.e.scene.remove(this.root); for (const m of this.lods) { m.geometry.dispose(); const i = this.e.casters.indexOf(m); if (i >= 0) this.e.casters.splice(i, 1) } this.mat.dispose(); this.dm.dispose(); this.pm.dispose() }
  land(v: number) { this.heave.kick(-v * 2.6); this.sqS.kick(-v * 9); this.nod.kick(v * 5) }
  sq() { this.sqS.kick(2.4) }
  hop() { this.sqS.kick(4.5); this.heave.kick(.6) }
  bump(v: number) { this.roll.kick((Math.random() - .5) * v * 3); this.nod.kick(v * 2) }

  private flips = [{ id: 0, t: 9 }, { id: 0, t: 9 }]
  /** root.position/quaternion los fija el juego antes de llamar */
  update(dt: number) {
    dt = Math.min(dt, .05); const r = this.rig, s = this.st, S = r.scl, O = r.off; this.t += dt; const t = this.t
    const acc = cl((s.speed - this.pv) / Math.max(dt, .004) / 40, -1.4, 1.4); this.pv = s.speed; const sp = cl(s.speed / 41, 0, 1.6), idle = this.pose !== 'race' ? .4 : 1 - cl(sp * 6)
    if (!s.ground && this.wasGround) this.sqS.kick(2.2); this.wasGround = s.ground
    // ---- conjunto: trucos y golpes ----
    let rx = 0, ry = -s.driftYaw, rz = 0, oy = 0
    this.yawS.step(s.driftYaw, dt)
    // volteretas: dos huecos, la actual y la anterior. Si se encadena o se aterriza a medias, la vuelta se termina deprisa en vez de saltar a la pose final
    const T = this.flips, flying = s.trick > 0 && !s.ground
    if (flying) { if (T[0].id !== s.trickId) { T[1].id = T[0].id; T[1].t = T[0].t; T[0].id = s.trickId } T[0].t = s.trickT; this.excite = Math.max(this.excite, .9) } else { T[0].t += dt * 2.4; if (T[0].t >= .62) T[0].id = 0 }
    T[1].t += dt * 1.7; if (T[1].t >= .62) T[1].id = 0
    let flip = false, tf = 0, tr = 0; Q0[0] = Q0[1] = Q0[2] = 0; Q0[3] = 1
    for (let i = 1; i >= 0; i--) if (T[i].id && T[i].t < .62) {
      const id = T[i].id & 15, a = cl(T[i].t / .62), e = a < .5 ? 1.6 * a * a + .3 * a : 1 - Math.pow(1 - a, 1.7) * 1.46, A = Math.min(1, e) * Math.PI * 2, k = Math.sin(a * Math.PI); flip = true
      if (id === 0) { ry += A; rz += k * .5; rx -= k * .3 }
      else { const w = (id - 1) * Math.PI / 4, f = Math.cos(w), r = Math.sin(w), sn = Math.sin(A / 2); Q1[0] = f * sn; Q1[1] = 0; Q1[2] = r * sn; Q1[3] = Math.cos(A / 2); qMul(Q0, Q1); ry -= r * k * .25; if (!i) { tf = f * k; tr = r * k } }
      oy += k * (s.ground ? .5 : .3)
    }
    if (s.spinT > 0) { const T = s.spinKind === 2 ? 1.55 : 1.15, a = 1 - cl(s.spinT / T); if (s.spinKind === 1) { ry += (1 - Math.pow(1 - a, 2)) * Math.PI * 4; rz += Math.sin(a * 14) * .12 * (1 - a) } else if (s.spinKind === 2) { rx -= (1 - Math.pow(1 - a, 1.6)) * Math.PI * 4; rz += Math.sin(a * 5) * .7 * (1 - a) } this.hitT = .5 }
    this.hitT = Math.max(0, this.hitT - dt)
    // el giro es alrededor del centro de masas
    r.euler(B.ROOT, rx, ry, rz); if (flip) qMul(r.q, Q0); { const h = .55, q = r.q; const x = q[0], y = q[1], z = q[2], w = q[3]; O[0] = -(2 * (x * y - z * w)) * h; O[1] = h - (1 - 2 * (x * x + z * z)) * h + oy; O[2] = -(2 * (y * z + x * w)) * h; if (!flip && rx === 0 && rz === 0) { O[0] = O[2] = 0; O[1] = oy } }
    const shr = s.shrink; const k0 = 1 - shr * .45; S[0] = k0; S[1] = k0 * (s.spinKind === 3 && s.spinT > 0 ? .35 : 1); S[2] = k0
    // ---- carrocería ----
    const vib = (idle * (.5 + s.idleRev) + sp * .35) * (s.ground ? 1 : .2) * (this.pose === 'race' ? 1 : .35)
    this.heave.step(0, dt); this.pitch.step(cl(-acc * .055 - s.boost * .05, -.12, .12) + (s.ground ? 0 : cl(s.air * .16, 0, .14)), dt)
    this.roll.step(cl(s.steer * sp * .075 + s.drift * .10, -.2, .2), dt)
    this.sqS.step(0, dt); const sq = cl(this.sqS.x, -.28, .3)
    O[B.BODY * 3 + 1] = cl(this.heave.x, -.09, .16) + Math.sin(t * 61) * .0035 * vib; O[B.BODY * 3] = Math.sin(t * 47) * .002 * vib
    r.euler(B.BODY, this.pitch.x + Math.sin(t * 53) * .0025 * vib, 0, this.roll.x + Math.sin(t * 43) * .003 * vib)
    S[B.BODY * 3 + 1] = 1 + sq; S[B.BODY * 3] = S[B.BODY * 3 + 2] = 1 - sq * .45
    // ruedas
    const ws = s.spinT > 0 ? s.speed * .3 : s.speed; this.wheelA[0] = (this.wheelA[0] + ws * dt / this.wr[0]) % 6.28318; this.wheelA[1] = (this.wheelA[1] + (ws + (s.idleRev > .3 && s.speed < 2 ? 30 * s.idleRev : 0) + (s.boost > .5 ? 8 : 0)) * dt / this.wr[1]) % 6.28318
    this.st2.step(cl(s.steer * .42 - s.drift * .62, -.75, .75), dt); const sa = this.st2.x, drop = s.ground ? 0 : -cl(s.air * .5, 0, .085)
    for (let i = 0; i < 4; i++) { const b = B.WFL + i, fr = i < 2, left = i % 2 === 0; r.euler(b, this.wheelA[fr ? 0 : 1], fr ? -sa : 0, 0); O[b * 3 + 1] = drop + Math.sin(t * (31 + i * 7) + i) * .006 * sp * (s.ground ? 1 : 0) + (s.ground && s.drift ? (left === (s.drift > 0) ? 0 : fr ? .05 : .015) : 0); S[b * 3 + 1] = S[b * 3 + 2] = 1 + (s.boost > 0 && !fr ? .04 : 0) }
    // YXZ: rueda gira en X local después de girar en Y
    // ---- piloto ----
    const race = this.pose === 'race', steerV = race ? s.steer : Math.sin(t * .9) * .12
    this.lean.step(race ? s.steer * .24 + s.drift * .20 + tr * .5 : 0, dt); this.nod.step(race ? cl(acc * .22 + s.boost * .20 - (s.brake ? .25 : 0) - tf * .55, -.5, .4) : 0, dt)
    let back = s.lookBack ? 1 : 0; const lk = isNaN(this.look) ? 0 : cl(this.look, -1.1, 1.1)
    this.hy.step(back ? 2.2 : race ? s.steer * .42 + s.drift * .38 + lk * .6 : Math.sin(t * .55) * .28 + lk, dt); this.hr.step(s.steer * .16 + s.drift * .14, dt)
    r.euler(B.STEER, 0, 0, 0); { const a = cl(sa * -1.9 + (race ? 0 : steerV), -1.5, 1.5), ta = -.55; const c = Math.cos(a / 2), q = Math.sin(a / 2), i = B.STEER * 4; r.q[i] = 0; r.q[i + 1] = q * Math.cos(1.02); r.q[i + 2] = -q * Math.sin(1.02); r.q[i + 3] = c; void ta }
    for (let q = 0; q < 3; q++) O[B.STEER * 3 + q] = this.steerOff[q]
    const br = Math.sin(t * 2.1) * .012, win = this.pose === 'win' ? 1 : 0, lose = this.pose === 'lose' ? 1 : 0, bob = win ? Math.abs(Math.sin(t * 5.6)) : 0
    r.euler(B.HIPS, 0, -this.lean.x * .25, this.lean.x * .35); O[B.HIPS * 3 + 1] = win ? bob * .13 : (s.trick && !s.ground ? .06 : 0) + Math.max(0, -this.sqS.x) * .1
    r.euler(B.CHEST, -this.nod.x * .8 + br + lose * .34 - win * .1, -this.lean.x * .55 + (back ? -.5 : 0), this.lean.x * .8 + (win ? Math.sin(t * 5.6) * .1 : 0)); S[B.CHEST * 3 + 1] = 1 + br * 1.1
    r.euler(B.HEAD, -this.nod.x * .9 + (win ? -.18 + Math.sin(t * 11.2) * .08 : 0) + lose * (.38 + Math.sin(t * 1.3) * .04) + (s.air > .3 && !s.trick ? .12 : 0) + Math.sin(t * 57) * .006 * vib, -this.hy.x + (lose ? Math.sin(t * 2.4) * .3 : 0), -this.hr.x - this.lean.x * .55 + (win ? Math.sin(t * 5.6 + .6) * .12 : 0))
    // cara
    this.excite = Math.max(0, this.excite - dt * 1.4); const ex = Math.max(this.excite, s.boost * .8, win), hurt = this.hitT > 0 ? 1 : 0
    this.jaw.step(hurt ? .55 : ex * .42 + (win ? .1 : 0) + (race ? 0 : .04 + .04 * Math.sin(t * 1.7)), dt)
    if (this.char === 2) { r.euler(B.JAW, 0, 0, 0); S[B.JAW * 3 + 1] = 1 + this.jaw.x * 3 - lose * 1.9; S[B.JAW * 3] = 1 - this.jaw.x * .4 } else r.euler(B.JAW, this.jaw.x, 0, 0)
    this.blinkT -= dt; if (this.blinkT < 0) { this.blink = 0; this.blinkT = 1.6 + Math.random() * 3.6; if (Math.random() < .2) this.blinkT = .28 } this.blink = Math.min(1, this.blink + dt * 6.5); const bl = Math.abs(this.blink * 2 - 1) // 1 abierto
    this.lid.step(hurt ? -.35 : ex > .3 ? -.3 : s.drift ? .34 : lose ? .55 : s.brake ? .2 : .06, dt); const lidA = cl(this.lid.x + (1 - bl) * 1.25, -.4, 1.32)
    this.eyeT -= dt; if (this.eyeT < 0) { this.eyeT = .5 + Math.random() * 1.8; this.eyeXT = (Math.random() - .5) * .3 } this.eyeX += ((race ? cl(s.steer * .3 + s.drift * .22 + lk * .5, -.4, .4) : this.eyeXT) - this.eyeX) * Math.min(1, dt * 16)
    if (this.char === 2) { for (const b of [B.EYEL, B.EYER]) { r.euler(b, 0, 0, hurt ? t * 9 : 0); S[b * 3 + 1] = Math.max(.08, bl * (1 - Math.max(0, this.lid.x) * .9)) * (hurt ? .4 : 1); S[b * 3] = 1 + (1 - bl) * .3; O[b * 3] = -this.eyeX * .1 } }
    else { const ey = -this.eyeX; r.euler(B.EYEL, hurt ? Math.sin(t * 19) * .3 : 0, ey + (hurt ? Math.cos(t * 19) * .3 : 0), 0); r.euler(B.EYER, hurt ? Math.sin(t * 19 + 2) * .3 : 0, ey + (hurt ? Math.cos(t * 19 + 2) * .3 : 0), 0); const ang = s.drift || s.brake ? .22 : lose ? -.25 : 0; r.euler(B.LIDL, lidA, 0, ang); r.euler(B.LIDR, lidA, 0, -ang) }
    // brazos libres
    this.tauntT = Math.max(0, this.tauntT - dt); const trk = s.trick && !s.ground ? ((s.trickId >> 4) % 2 ? 1 : .0) : 0
    const fl = this.arm[0].step(win || (s.trick && !s.ground && (s.trickId & 15) !== 1) ? 1 : 0, dt), fr = this.arm[1].step(win || trk || this.tauntT > 0 || (s.trick && !s.ground && (s.trickId & 15) === 0) ? 1 : 0, dt)
    r.freeL = cl(fl); r.freeR = cl(fr); const J = r.j, reach = this.char === 3 ? .5 : 1, w1 = Math.sin(t * 11.2) * .07
    r.tgt[0] = J[B.AL * 3] - J[B.CHEST * 3] + .26 * reach; r.tgt[1] = J[B.AL * 3 + 1] - J[B.CHEST * 3 + 1] + (.36 + w1) * reach; r.tgt[2] = J[B.AL * 3 + 2] - J[B.CHEST * 3 + 2] + .08
    r.tgt[3] = -r.tgt[0]; r.tgt[4] = J[B.AR * 3 + 1] - J[B.CHEST * 3 + 1] + (.36 - w1 + (this.tauntT > 0 ? Math.sin(t * 17) * .08 : 0)) * reach; r.tgt[5] = r.tgt[2]
    // ---- cadenas: orejas, cola, copete ----
    const wind = sp * sp * .22 + s.boost * .22, gz = acc * .5 + (s.boost ? .2 : 0), gx = s.steer * sp * .35 + s.drift * .32, gy = cl(-this.heave.v * .10, -.7, .7) + (s.ground ? 0 : .22), fl2 = Math.sin(t * (9 + sp * 9)) * (.03 + .06 * sp)
    for (let i = 0; i < 4; i++) {
      const c = this.ch[i], ph = i * 1.7, wob = Math.sin(t * (2.3 + i * .3) + ph) * .06 + Math.sin(t * (13 + sp * 8) + ph) * .045 * sp
      if (i < 2) { const sd = i ? -1 : 1; c.a.step(-(wind * .9 + gz * .55) + wob, dt); c.b.step((gx * .6 + wob * .6) - sd * (gy * .5), dt); c.a2.step(c.a.x * 1.25 + fl2 * .5, dt); c.b2.step(c.b.x * 1.3, dt); const a = i ? B.ER0 : B.EL0; r.euler(a, c.a.x, 0, c.b.x); r.euler(a + 1, c.a2.x * .9, 0, c.b2.x * .9) }
      else if (i === 2) { c.a.step(gy * .55 + gz * .28 - wind * .2 + wob * .8 + (win ? Math.sin(t * 9) * .2 : 0), dt); c.b.step(-gx * 1.0 + Math.sin(t * 2.6) * (.16 * (1 - sp * .6)) + fl2 * .7, dt); c.a2.step(c.a.x * 1.2 + fl2 * .4, dt); c.b2.step(c.b.x * 1.25 + Math.sin(t * (11 + sp * 8) + 1) * .09 * sp, dt); r.euler(B.T0, c.a.x * .6, c.b.x * .7, 0); r.euler(B.T1, c.a2.x * .7, c.b2.x * .8, 0); r.euler(B.T2, c.a2.x * .8 + fl2, c.b2.x * .9 - fl2, 0) }
      else { c.a.step(-(wind * .8 + gz * .8) + gy * .4 + wob * .5, dt); c.b.step(gx * .8 + wob * .4, dt); if (this.char === 2) r.euler(B.X, 0, 0, t * (1.2 + sp * 7)); else if (this.char === 4) { r.euler(B.X, c.a.x * .55, 0, c.b.x * .5); S[B.X * 3 + 1] = 1 + sq * .8 } else r.euler(B.X, c.a.x * .6, 0, c.b.x * .6) }
    }
    r.compute()
    // ---- material ----
    const g = LV[s.driftLv]; const U = this.u, k = s.drift && s.driftLv ? .16 : 0; U.uGlow.value.set(g[0] * k, g[1] * k, g[2] * k)
    U.uHeat.value += ((s.boost > 0 ? 1 : .08 + .18 * sp + s.idleRev * .35) - U.uHeat.value) * Math.min(1, dt * 8); U.uBrake.value = s.brake ? 1 : 0; U.uStar.value += ((s.star ? 1 : 0) - U.uStar.value) * Math.min(1, dt * 6)
    { const a = Math.min(this.alpha, s.ghost > 0 ? s.ghost : s.inv && Math.sin(t * 40) > .1 ? .5 : 1), f = a < .995, V = this.lods[0].visible ? 0 : this.lods[1].visible ? 1 : 2; U.uGhost.value = f ? a : 1; if (this.pre.visible !== f) { this.pre.visible = f; for (const m of this.lods) m.renderOrder = f ? 15 : 0 } if (f) this.pre.geometry = this.lods[V].geometry } U.uFlash.value = Math.max(0, U.uFlash.value - dt * 4)
  }
}
export async function makeRacer(e: Engine, load: Loadout, colors: [string, string], o: { lod?: number; shadow?: boolean } = {}) { const [c, k] = await Promise.all([loadRig('c' + load.char), loadRig('k' + load.kart)]); return new Racer(e, load, c, k, colors, o) }
