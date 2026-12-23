// Efectos: partículas analíticas en GPU (una sola llamada), llamas, estelas, marcas, objetos, cajas y tuercas.
import * as THREE from 'three'
import type { Engine } from './engine'
import { LIGHT_PARS, NOISE } from './shaders'
import type { Track } from '../../shared/track'
import { ITEM } from '../../shared/types'
import type { Racer } from './racer'
import { B } from '../../shared/rig'

export const PT = { PUFF: 0, SPARK: 1, GLOW: 2, RING: 3, CONFETTI: 4, STAR: 5, FIRE: 6, LEAF: 7, STREAK: 8 } as const
const PV = /* glsl */`
in vec4 aP,aV,aS,aC,aG;out vec2 vQ;out vec4 vCo;flat out vec3 vT;out vec3 vP;out float vAge;uniform float uTime;uniform vec3 uCam;
void main(){float age=uTime-aP.w,k=age/aV.w;vQ=position.xy*2.;vCo=aC;vT=vec3(aS.w,aS.z,aP.w);vAge=k;
 if(k<0.||k>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
 float d=max(aG.y,.001),q=(1.-exp(-d*age))/d;vec3 c=aP.xyz+aV.xyz*q;c.y-=aG.x*.5*age*age;
 float s=mix(aS.x,aS.y,1.-(1.-k)*(1.-k));int ty=int(aS.w+.5);vec3 p;
 vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
 if(ty==1||ty==8){vec3 v=aV.xyz*exp(-d*age);v.y-=aG.x*age;float l=length(v)+1e-4;vec3 dir=v/l,vv=normalize(uCam-c),sd=normalize(cross(dir,vv)+1e-5);p=c+sd*position.x*s+dir*position.y*(s+l*aG.w);}
 else if(ty==3){float a=aS.z;vec3 n=normalize(aV.xyz+vec3(0.,1e-4,0.)),t=normalize(abs(n.y)<.95?cross(n,vec3(0.,1.,0.)):cross(n,vec3(1.,0.,0.))),b=cross(n,t);c=aP.xyz;p=c+(t*position.x+b*position.y)*s*2.;}
 else if(ty==4||ty==7){float a=aS.z+age*aG.z,b=a*1.7+aP.x;vec3 t=vec3(cos(a),sin(a)*.6,sin(a)),w=normalize(cross(t,vec3(sin(b),cos(b),.3)));p=c+(normalize(t)*position.x+w*position.y*.6)*s;vCo.rgb*=.55+.6*abs(sin(b));}
 else{float a=aS.z+age*aG.z,x=cos(a),y=sin(a);vec2 r=vec2(position.x*x-position.y*y,position.x*y+position.y*x);p=c+(R*r.x+U*r.y)*s;}
 vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
const PF = /* glsl */`
in vec2 vQ;in vec4 vCo;flat in vec3 vT;in vec3 vP;in float vAge;layout(location=0) out vec4 o;
${LIGHT_PARS}
${NOISE}
void main(){int t=int(vT.x+.5);float r=length(vQ),k=vAge,a=0.;vec3 c=vCo.rgb;float add=0.;
 if(t==0){float n=vn(vQ*1.6+vT.yz*7.)*.65+vn(vQ*3.7+vT.zy*5.-k)*.35;a=smoothstep(1.,.25,r+(n-.5)*.9)*(1.-k)*(1.-k)*min(1.,k*9.)*vCo.a;vec3 N=normalize(vec3(vQ.x,vQ.y,sqrt(max(0.,1.-r*r*.8)))+(n-.5)*.8);vec3 w=transpose(mat3(viewMatrix))*N;c*=ambient(w)*1.0+uSunCol*(max(dot(w,uSunDir),0.)*.42+.10);}
 else if(t==1){float e=pow(max(0.,1.-abs(vQ.x)),1.5)*smoothstep(-1.,.4,vQ.y)*smoothstep(1.,.75,vQ.y);a=e*(1.-k*k);c*=1.+2.*a;add=1.;}
 else if(t==8){float e=pow(max(0.,1.-abs(vQ.x)),2.)*(1.-vQ.y*vQ.y);a=e*sin(k*3.14)*vCo.a;add=.7;}
 else if(t==2){a=pow(max(0.,1.-r),2.2)*(1.-k)*vCo.a;add=1.;}
 else if(t==3){float w=mix(.32,.07,k);a=smoothstep(w,0.,abs(r-.92+w))*(1.-k)*vCo.a;add=.8;}
 else if(t==4){if(max(abs(vQ.x),abs(vQ.y))>1.)discard;a=min(1.,(1.-k)*5.);c*=ambient(vec3(0.,1.,0.))+uSunCol*.3;}
 else if(t==5){float an=atan(vQ.y,vQ.x),st=.5+.32*cos(an*5.);a=smoothstep(.04,-.04,r-st*(1.-k*.3))*min(1.,(1.-k)*3.);c*=1.35;add=.25;}
 else if(t==6){float n=vn(vQ*1.8+vec2(vT.z*9.,vT.y-k*2.))*.6+vn(vQ*4.1-k*3.)*.4;float e=smoothstep(1.,.1,r+(n-.5)*1.1);a=e*(1.-k*k)*vCo.a;float h=e*(1.-k);c=mix(vCo.rgb*vec3(.55,.18,.12),mix(vCo.rgb,vec3(1.9,1.5,.9),h*h),h)*2.6*(.35+h);add=smoothstep(.75,.1,k)*.85;}
 else if(t==7){a=smoothstep(1.,.8,abs(vQ.x)+vQ.y*vQ.y);if(a<.3)discard;a=1.;c*=ambient(vec3(0.,1.,0.))+uSunCol*.35;}
 if(a<.004)discard;c=t==0||t==4||t==7?fogIt(c,vP):c;o=vec4(c*a,a*(1.-add));}`
const PRE = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as THREE.ShaderMaterialParameters
const cl = (v: number, a = 0, b = 1) => v < a ? a : v > b ? b : v

export class Particles {
  N: number; private at: THREE.InstancedBufferAttribute[] = []; private i = 0; private lo = 1e9; private hi = -1; mesh: THREE.Mesh; rate = 1; private g: THREE.InstancedBufferGeometry
  constructor(private e: Engine, n: number) {
    this.N = n; this.rate = Math.min(1, e.q.particles); const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3])
    for (const k of ['aP', 'aV', 'aS', 'aC', 'aG']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); this.at.push(a) } (this.at[0].array as Float32Array).fill(-99)
    g.instanceCount = n; this.mesh = new THREE.Mesh(g, e.shader(PV, PF, {}, PRE)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; e.scene.add(this.mesh)
  }
  emit(ty: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, r: number, g: number, b: number, a = 1, grav = 0, drag = 0, rot = Math.random() * 6.28, rv = 0, st = .03) {
    const i = this.i * 4, A = this.at; let q = A[0].array as Float32Array; q[i] = x; q[i + 1] = y; q[i + 2] = z; q[i + 3] = this.e.time
    q = A[1].array as Float32Array; q[i] = vx; q[i + 1] = vy; q[i + 2] = vz; q[i + 3] = life; q = A[2].array as Float32Array; q[i] = s0; q[i + 1] = s1; q[i + 2] = rot; q[i + 3] = ty; q = A[3].array as Float32Array; q[i] = r; q[i + 1] = g; q[i + 2] = b; q[i + 3] = a; q = A[4].array as Float32Array; q[i] = grav; q[i + 1] = drag; q[i + 2] = rv; q[i + 3] = st
    if (this.i < this.lo) this.lo = this.i; if (this.i > this.hi) this.hi = this.i; this.i = (this.i + 1) % this.N
  }
  flush() { if (this.hi < 0) return; for (const a of this.at) { a.clearUpdateRanges(); a.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4); a.needsUpdate = true } this.lo = 1e9; this.hi = -1 }
}
export const LVC = [[1, 1, 1], [.25, .85, 2.6], [2.8, 1.0, .16], [2.2, .5, 2.9]]
const rnd = (a = 1) => (Math.random() - .5) * 2 * a
interface KFx { r: Racer; skid: number[]; acc: number; sacc: number; trail: Float32Array; tn: number; w: Float32Array; shield: THREE.Mesh | null; boostOn: number; lastTrail: number }

export class Fx {
  p: Particles; k: KFx[] = []; private m = new THREE.Matrix4(); private v = new THREE.Vector3(); private group = new THREE.Group()
  private flame: THREE.InstancedMesh; private fI: THREE.InstancedBufferAttribute; private blob: THREE.InstancedMesh; private bI: THREE.InstancedBufferAttribute
  private skid: THREE.Mesh; private skP: THREE.BufferAttribute; private skT: THREE.BufferAttribute; private skI = 0; private readonly SK: number
  private tr: THREE.Mesh; private trP: THREE.BufferAttribute; private trC: THREE.BufferAttribute; private readonly TS = 22; private readonly TV = 43; private gI!: THREE.InstancedBufferAttribute; private trOn = new Uint8Array(64)
  boxes: THREE.InstancedMesh; nuts: THREE.InstancedMesh; private bT: Float32Array; private nT: Float32Array
  private items: Record<number, THREE.Mesh[]> = {}; private itemUsed: Record<number, number> = {}; private shMat: THREE.ShaderMaterial
  private disp: { dispose(): void }[] = []
  dust = [.6, .56, .55]; /** humo de rueda sobre el asfalto */ smoke = [.63, .61, .63]; grassy = true
  constructor(public e: Engine, public track: Track, nK: number) {
    const q = e.q; this.p = new Particles(e, [900, 1500, 2600, 3400][q.tier]); e.scene.add(this.group)
    // ---- llamas de escape ----
    { const g = new THREE.CylinderGeometry(1, 1, 1, 12, 9, true); g.rotateX(-Math.PI / 2); g.translate(0, 0, -.5) // z 0..-1
      this.fI = new THREE.InstancedBufferAttribute(new Float32Array(nK * 2 * 4), 4); g.setAttribute('aI', this.fI)
      const m = e.shader(`in vec4 aI;out float vK;out vec4 vI;out vec3 vN,vP;out vec2 vA;uniform float uTime;${NOISE}
        void main(){vec3 p=position;float k=-p.z;vK=k;vI=aI;float f=vn(vec2(k*3.-uTime*22.+aI.w*9.,aI.w*5.))-.5,g=vn(vec2(k*2.6-uTime*19.,aI.w*3.+4.))-.5;float bo=smoothstep(.3,.9,aI.x);float r=(.5+(.75+.6*bo)*sin(min(1.,k*2.4+.25)*1.9))*pow(max(1.-k,0.),.7);r*=1.+.55*(vn(vec2(k*5.-uTime*24.,atan(position.y,position.x)*1.4+aI.w*4.))-.5)*smoothstep(.05,.4,k)*(.5+bo);p.xy*=r;p.xy+=vec2(f,g)*k*(1.1+bo);p.z*=1.+.25*(vn(vec2(uTime*26.,aI.w*8.))-.5);vA=vec2(atan(position.y,position.x),k);vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*vec3(position.xy,.2));gl_Position=projectionMatrix*viewMatrix*w;}`,
        `in float vK;in vec4 vI;in vec3 vN,vP;in vec2 vA;layout(location=0) out vec4 o;uniform vec3 uCam;uniform float uTime;${NOISE}
        void main(){float K=clamp(vK,0.,1.),f=clamp(abs(dot(normalize(vN),normalize(uCam-vP))),0.,1.);float n=vn(vec2(vA.x*1.6,vA.y*4.-uTime*17.)),n2=vn(vec2(vA.x*3.2+5.,vA.y*9.-uTime*29.));float dis=smoothstep(K*1.15-.35,K*1.15+.18,n*.6+n2*.4);float a=pow(f,1.2)*pow(1.-K,.8)*dis*smoothstep(0.,.16,K)*(.7+.6*n2)*vI.x;vec3 col=vI.y<.5?vec3(2.6,.72,.12):vI.y<1.5?vec3(.3,.95,2.8):vI.y<2.5?vec3(2.9,.95,.14):vec3(1.9,.5,3.);vec3 c=mix(mix(col*.5,col*.9,f),col*.75+vec3(1.3,1.05,.7),pow(f,2.)*smoothstep(.62,.05,K)*smoothstep(.35,1.,vI.x));o=vec4(c*a,min(1.,a*.75));}`, {}, { ...PRE, side: THREE.DoubleSide })
      this.flame = new THREE.InstancedMesh(g, m, nK * 2); this.flame.frustumCulled = false; this.flame.renderOrder = 19; this.group.add(this.flame); this.disp.push(g, m) }
    // ---- sombra de contacto ----
    { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); this.bI = new THREE.InstancedBufferAttribute(new Float32Array(nK * 4), 4); g.setAttribute('aA', this.bI); this.gI = new THREE.InstancedBufferAttribute(new Float32Array(nK * 4), 4); g.setAttribute('aG', this.gI)
      const m = e.shader(`in vec4 aA,aG;out vec2 q;flat out vec4 A,G;void main(){q=position.xz*2.*vec2(1.5,2.9)-vec2(0.,1.);A=aA;G=aG;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}`, `in vec2 q;flat in vec4 A,G;layout(location=0) out vec4 o;void main(){vec2 d=max(abs(q)-vec2(.42,.85),0.)/vec2(.62,.72);float r=1.-smoothstep(0.,1.,length(d));float s=r*r*.66;
        // un núcleo por rueda: es lo que lo asienta cuando no le da el sol
        vec2 f=(vec2(abs(q.x),q.y)-A.yz)/vec2(.27,.44),b=(vec2(abs(q.x),q.y)-A.yw)/vec2(.31,.46);s=1.-(1.-s)*(1.-.86*exp(-dot(f,f)*2.2))*(1.-.86*exp(-dot(b,b)*2.2));s*=A.x;
        float g=0.;if(G.w>0.){vec2 e=(q-vec2(0.,-2.1))/vec2(1.05,1.25);g=exp(-dot(e,e)*2.1)*G.w*smoothstep(1.5,1.1,abs(q.x))*smoothstep(-3.9,-3.2,q.y);}o=vec4(G.rgb*g,s);}`, {}, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })
      this.blob = new THREE.InstancedMesh(g, m, nK); this.blob.frustumCulled = false; this.blob.renderOrder = 2; this.group.add(this.blob); this.disp.push(g, m) }
    // ---- marcas de rueda ----
    { const N = this.SK = [300, 600, 1400, 1800][q.tier], g = new THREE.BufferGeometry(); this.skP = new THREE.BufferAttribute(new Float32Array(N * 12), 3); this.skT = new THREE.BufferAttribute(new Float32Array(N * 16).fill(-99), 4); for (const a of [this.skP, this.skT]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.skP); g.setAttribute('aT', this.skT); const id = new Uint16Array(N * 6); for (let i = 0; i < N; i++) id.set([0, 1, 2, 2, 1, 3].map(v => v + i * 4), i * 6); g.setIndex(new THREE.BufferAttribute(id, 1))
      const m = e.shader(`in vec4 aT;out vec4 t;uniform float uTime;out float a;void main(){t=aT;a=aT.y*clamp(1.-(uTime-aT.x)/9.,0.,1.);gl_Position=a>0.?projectionMatrix*viewMatrix*vec4(position,1.):vec4(2.);}`, `in vec4 t;in float a;layout(location=0) out vec4 o;void main(){float e=max(1.-pow(abs(t.z),4.),0.);float g=.75+.25*sin(t.z*14.);if(t.w>.5){float h=clamp(a*3.-1.6,0.,1.);vec3 c=t.w<1.5?vec3(.2,.8,2.4):t.w<2.5?vec3(2.4,.8,.1):vec3(1.9,.4,2.6);o=vec4(c*h*e*.9,a*e*.6*g);}else o=vec4(vec3(.02),1.)*a*e*.62*g;}`, {}, { ...PRE, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide })
      this.skid = new THREE.Mesh(g, m); this.skid.frustumCulled = false; this.skid.renderOrder = 3; this.group.add(this.skid); this.disp.push(g, m) }
    // ---- estelas ----
    { const n = nK * 2 * this.TV, g = new THREE.BufferGeometry(); this.trP = new THREE.BufferAttribute(new Float32Array(n * 6), 3); this.trC = new THREE.BufferAttribute(new Float32Array(n * 8), 4); this.trP.setUsage(THREE.DynamicDrawUsage); this.trC.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.trP); g.setAttribute('aC', this.trC); const id: number[] = []; for (let r = 0; r < nK * 2; r++) for (let i = 0; i < this.TV - 1; i++) { const a = (r * this.TV + i) * 2; id.push(a, a + 1, a + 2, a + 2, a + 1, a + 3) } g.setIndex(id)
      const m = e.shader(`in vec4 aC;out vec4 c;out float s;void main(){c=aC;s=float(gl_VertexID%2)*2.-1.;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, `in vec4 c;in float s;layout(location=0) out vec4 o;void main(){float e=pow(max(1.-abs(s),0.),1.2);o=vec4(c.rgb*c.a*e,c.a*e*.1);}`, {}, { ...PRE, side: THREE.DoubleSide }); this.tr = new THREE.Mesh(g, m); this.tr.frustumCulled = false; this.tr.renderOrder = 18; this.group.add(this.tr); this.disp.push(g, m) }
    // ---- cajas ----
    { const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d')!, T = new THREE.CanvasTexture(cv); const draw = () => { x.fillStyle = '#000'; x.fillRect(0, 0, S, S); x.fillStyle = '#fff'; x.font = `italic 900 ${S * .78}px "Anybody","Arial Black",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', S / 2, S * .54); T.needsUpdate = true }; draw(); document.fonts?.load?.('italic 900 90px "Anybody"').then(draw).catch(() => { }); T.colorSpace = THREE.NoColorSpace
      const g = new THREE.BoxGeometry(1.5, 1.5, 1.5, 1, 1, 1), n = track.boxes.length, a = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('aS', a); this.bT = a.array as Float32Array; this.bT.fill(1)
      const m = e.shader(`in float aS;out vec3 vP,vN;out vec2 vUv;out float vS;uniform float uTime;mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
        void main(){float id=float(gl_InstanceID);mat3 R=ry(uTime*1.4+id)*rx(.62+.12*sin(uTime*1.9+id));vec3 p=R*(position*aS),n=R*normal;p.y+=.14*sin(uTime*2.4+id*1.7);vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(instanceMatrix)*n;vUv=uv;vS=aS;gl_Position=projectionMatrix*viewMatrix*w;}`,
        `in vec3 vP,vN;in vec2 vUv;in float vS;layout(location=0) out vec4 o;uniform sampler2D uQ;${LIGHT_PARS}
        void main(){vec3 V=normalize(uCam-vP),N=normalize(vN);if(!gl_FrontFacing)N=-N;float f=1.-abs(dot(V,N));vec2 q=abs(vUv-.5)*2.;float e=max(q.x,q.y);float fr=smoothstep(.80,.84,e);vec2 ck=floor(vUv*10.);float ch=mod(ck.x+ck.y,2.);float g=gl_FrontFacing?texture(uQ,vUv).r:0.;
        vec3 hc=.55+.45*cos(6.283*(vP.y*.22+f*.9+uTime*.25+vec3(0.,.33,.67)));vec3 env=envS(reflect(-V,N),.08);vec3 c=hc*(.16+f*.6)+env*(.1+.9*f*f);float a=.16+.35*f;
        vec3 fc=mix(vec3(.9,.045,.018),vec3(1.,.78,.5),ch)*(ambient(N)+uSunCol*max(dot(N,uSunDir),0.)*.5+.25);c=mix(c,fc,fr);a=mix(a,1.,fr);c=mix(c,vec3(3.,2.1,.6),g);a=mix(a,1.,g);if(!gl_FrontFacing){c*=.6;}o=vec4(fogIt(c,vP)*a,a*.96);}`, { uQ: { value: T } }, { ...PRE, side: THREE.DoubleSide })
      this.boxes = new THREE.InstancedMesh(g, m, Math.max(1, n)); const M = new THREE.Matrix4(), f = track.at(0, (track as any).constructor.frame()); track.boxes.forEach((b, i) => { track.at(b.s, f); M.makeBasis(new THREE.Vector3(-f.rx, -f.ry, -f.rz), new THREE.Vector3(f.ux, f.uy, f.uz), new THREE.Vector3(f.fx, f.fy, f.fz)).setPosition(b.x, b.y, b.z); this.boxes.setMatrixAt(i, M) }); this.boxes.count = n; this.boxes.frustumCulled = false; this.boxes.renderOrder = 8; this.group.add(this.boxes); this.disp.push(g, m, T) }
    // ---- tuercas ----
    { const sh = new THREE.Shape(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28318; i ? sh.lineTo(Math.cos(a) * .34, Math.sin(a) * .34) : sh.moveTo(.34, 0) } const h = new THREE.Path(); h.absarc(0, 0, .17, 0, 6.28318, true); sh.holes.push(h); const g = new THREE.ExtrudeGeometry(sh, { depth: .11, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 1, curveSegments: 10 }); g.translate(0, 0, -.055)
      const n = track.nuts.length, a = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('aS', a); this.nT = a.array as Float32Array; this.nT.fill(1)
      const m = e.shader(`in float aS;out vec3 vP,vN;uniform float uTime;void main(){float id=float(gl_InstanceID),a=uTime*3.1+id*.5,c=cos(a),s=sin(a);mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c);vec3 p=R*position*aS;p.y+=.06*sin(uTime*3.+id*.7);vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(instanceMatrix)*(R*normal);gl_Position=projectionMatrix*viewMatrix*w;}`, `in vec3 vP,vN;layout(location=0) out vec4 o;${LIGHT_PARS} void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);vec3 c=shade(vec3(1.,.55,.11),N,V,.24,1.,1.,1.)+vec3(1.,.42,.05)*(.22+pow(1.-max(dot(N,V),0.),2.)*.5);o=vec4(fogIt(c,vP),1.);}`, {}, {})
      this.nuts = new THREE.InstancedMesh(g, m, Math.max(1, n)); const M = new THREE.Matrix4(), f = track.at(0, (track as any).constructor.frame()); track.nuts.forEach((b, i) => { track.at(b.s, f); M.makeBasis(new THREE.Vector3(-f.rx, -f.ry, -f.rz), new THREE.Vector3(f.ux, f.uy, f.uz), new THREE.Vector3(f.fx, f.fy, f.fz)).setPosition(b.x, b.y, b.z); this.nuts.setMatrixAt(i, M) }); this.nuts.count = n; this.nuts.frustumCulled = false; this.group.add(this.nuts); this.disp.push(g, m) }
    // ---- objetos lanzados ----
    const vs = `out vec3 vP,vN,vL;out vec2 vUv;void main(){vL=position;vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`, lit = `in vec3 vP,vN,vL;in vec2 vUv;layout(location=0) out vec4 o;${LIGHT_PARS}${NOISE}`
    const lathe = (p: number[][], n = 28) => new THREE.LatheGeometry(p.map(v => new THREE.Vector2(v[0], v[1])), n)
    const pool = (t: number, n: number, g: THREE.BufferGeometry, m: THREE.Material, ro = 6) => { this.items[t] = Array.from({ length: n }, () => { const x = new THREE.Mesh(g, m); x.visible = false; x.renderOrder = ro; this.group.add(x); return x }); this.disp.push(g, m) }
    pool(ITEM.DISCO, 10, lathe([[0, .13], [.12, .15], [.2, .1], [.42, .13], [.62, .07], [.72, .0], [.72, -.05], [.6, -.02], [0, .02]]), e.shader(vs, lit + `void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);if(!gl_FrontFacing)N=-N;float r=length(vL.xz),a=atan(vL.z,vL.x);vec3 al=vec3(.86,.88,.92);float me=1.;if(r>.5&&r<.63){al=mix(vec3(.85,.05,.02),vec3(.95,.82,.6),step(.5,fract(a*8./6.2831)));me=0.;}if(r<.13){al=vec3(1.,.4,.02);me=0.;}vec3 c=shade(al,N,V,.16,me,1.,1.)+al*.12;o=vec4(fogIt(c,vP),0.);}`, {}, { side: THREE.DoubleSide }))
    { const g = lathe([[0, .85], [.1, .72], [.2, .5], [.25, .2], [.25, -.35], [.2, -.5], [.12, -.52], [0, -.5]], 20); g.rotateX(Math.PI / 2); pool(ITEM.COMETA, 8, g, e.shader(vs, lit + `void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);float z=vL.z;vec3 al=z>.42?vec3(.9,.06,.02):vec3(.95,.8,.55);float an=atan(vL.y,vL.x);if(z<.3&&z>-.1)al=mix(vec3(.02,.015,.05),al,step(.5,fract(an*4./6.2831+floor((z+.1)/.2)*.5)));if(z>.5&&abs(abs(an-1.57)-.75)<.32&&z<.68)al=vec3(1.);vec3 c=shade(al,N,V,.25,0.,1.,1.);if(z<-.47)c=vec3(4.,1.6,.3);o=vec4(fogIt(c,vP),0.);}`, {}, { side: THREE.DoubleSide })) }
    { const g = new THREE.CircleGeometry(1.6, 40); g.rotateX(-Math.PI / 2); pool(ITEM.PLASMA, 24, g, e.shader(vs, lit + `void main(){vec2 p=vL.xz/1.6;float r=length(p),a=atan(p.y,p.x);float ed=.80+.10*sin(a*5.+uTime*1.3)+.06*sin(a*9.-uTime*2.);float m=smoothstep(ed,ed-.05,r);if(m<.01)discard;float n=vn(p*4.+uTime*.5),n2=vn(p*7.-uTime*.7);float bl=0.;for(int i=0;i<5;i++){float t=fract(uTime*.45+h11(float(i)+vP.x));vec2 q=(h22(vec2(float(i),floor(uTime*.45+h11(float(i)+vP.x))))-.5)*1.1;float d=length(p-q);bl+=smoothstep(.13*t,.13*t-.03,d)*(1.-t);}vec3 N=normalize(vN+vec3(n-.5,0.,n2-.5)*1.4);vec3 V=normalize(uCam-vP);vec3 c=mix(vec3(.12,1.6,.35),vec3(.75,.1,1.7),smoothstep(.3,.7,n));c=c*(.55+.7*n2)+bl*vec3(1.4,2.4,1.2);c+=envS(reflect(-V,N),.08)*.6;c+=smoothstep(ed-.16,ed-.03,r)*vec3(.5,2.2,.6);o=vec4(fogIt(c,vP)*m,m*.94);}`, {}, { ...PRE, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), 4) }
    { const g = new THREE.PlaneGeometry(9, 9); pool(ITEM.SINGULARIDAD, 5, g, e.shader(`out vec2 q;out vec3 vP;out float vS;void main(){q=position.xy/4.5;vec3 c=modelMatrix[3].xyz;vS=length(modelMatrix[0].xyz);vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vP=c+(R*position.x+U*position.y)*vS;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, `in vec2 q;in vec3 vP;in float vS;layout(location=0) out vec4 o;uniform float uTime;${NOISE}void main(){float r=length(q);if(r>1.)discard;float co=smoothstep(.265,.25,r);vec2 t=vec2(q.x,(q.y+q.x*.18)*3.4);float rr=length(t),a=atan(t.y,t.x);float sw=fbm(vec2(a*1.6+4./(rr+.12)+uTime*3.5,rr*7.));float sw2=fbm(vec2(-a*1.6+4./(rr+.12)+uTime*3.5+3.,rr*7.));sw=mix(sw,sw2,smoothstep(2.4,3.14,abs(a)));float disc=smoothstep(.95,.35,rr)*smoothstep(.24,.36,rr)*sw*2.2;float front=q.y+q.x*.18<0.?1.:1.-co;vec3 dc=mix(vec3(3.2,1.1,.3),vec3(.9,.35,2.8),smoothstep(.3,.9,rr));float hal=smoothstep(.05,0.,abs(r-.275))*2.6+smoothstep(.7,.25,r)*.25;vec3 c=dc*disc*front+vec3(2.2,1.2,2.6)*hal*(1.-co);float al=max(co,min(1.,disc*front*.5+hal*.1)),nf=smoothstep(1.5,9.,1./gl_FragCoord.w);o=vec4(c,al)*nf;}`, {}, PRE), 9) }
    // escudo
    { const g = new THREE.IcosahedronGeometry(1.75, 4); this.shMat = e.shader(vs, lit + `void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);float f=1.-abs(dot(N,V));float n=vn3(vL*1.3+uTime*.6);vec3 ir=.5+.5*cos(6.283*(f*1.6+n*.8+vec3(0.,.33,.67)));float hx=smoothstep(.75,1.,sin(vL.x*9.+uTime)*sin(vL.y*9.)*sin(vL.z*9.+uTime*.7)*1.6);vec3 c=ir*(pow(f,2.)*1.3+.05)+envS(reflect(-V,N),.05)*pow(f,3.)*1.2+hx*.12;float a=pow(f,2.2)*.55+.03;o=vec4(c*.9,a);}`, {}, PRE); this.disp.push(g, this.shMat); this.shG = g }
    { const w = new THREE.Mesh(this.shG, this.shMat); w.visible = false; this.group.add(w) } // para que se compile al cargar
  }
  private shG: THREE.BufferGeometry
  add(r: Racer) { this.k.push({ r, skid: [], acc: 0, sacc: 0, trail: new Float32Array(2 * this.TS * 3), tn: 0, w: new Float32Array(24), shield: null, boostOn: 0, lastTrail: 0 }); return this.k.length - 1 }
  dispose() { this.e.scene.remove(this.group); this.e.scene.remove(this.p.mesh); this.p.mesh.geometry.dispose(); (this.p.mesh.material as THREE.Material).dispose(); for (const d of this.disp) d.dispose() }
  /** punto de un hueso del corredor en mundo */
  bonePt(r: Racer, b: number, x: number, y: number, z: number, out: THREE.Vector3) { const m = r.rig.m, o = b * 12; out.set(m[o] * x + m[o + 1] * y + m[o + 2] * z + m[o + 3], m[o + 4] * x + m[o + 5] * y + m[o + 6] * z + m[o + 7], m[o + 8] * x + m[o + 9] * y + m[o + 10] * z + m[o + 11]); return out.applyMatrix4(r.root.matrixWorld) }

  /** efectos continuos de un kart. vel en mundo; near 0..1 reduce emisiones lejanas */
  kart(i: number, dt: number, vx: number, vy: number, vz: number, off: boolean, scrape: number, near: number, shield: boolean, h: number) {
    const K = this.k[i], r = K.r, s = r.st, p = this.p, v = this.v, R = p.rate * near, J = r.rig.j, up = this.up.set(0, 1, 0).transformDirection(r.root.matrixWorld)
    // llamas
    const b = s.boost, kind = s.boostKind, tint = kind === 1 ? 1 : kind === 2 ? 2 : kind === 3 || kind === 4 ? 3 : 0
    for (let e = 0; e < 2; e++) {
      const id = i * 2 + e, ex = r.ex[e]; let a = 0; if (ex) { const pop = s.ghost < .5 && s.boost < .05 ? Math.max(0, Math.sin(this.e.time * (3.1 + e * .7) + i * 2.4 + e) - .93) * 5 * (s.speed > 3 || s.idleRev > .3 ? 1 : 0) : 0; a = Math.max(b, s.star ? 1 : 0, pop); const L = (.35 + a * 2.5) * (r.exR > .1 ? 1.15 : 1), W = r.exR * (.7 + a * .75), m = r.rig.m, o = B.BODY * 12, M = this.m.elements
        this.m.identity(); M[0] = m[o]; M[1] = m[o + 4]; M[2] = m[o + 8]; M[4] = m[o + 1]; M[5] = m[o + 5]; M[6] = m[o + 9]; M[8] = m[o + 2]; M[9] = m[o + 6]; M[10] = m[o + 10]; M[12] = m[o] * ex[0] + m[o + 1] * ex[1] + m[o + 2] * ex[2] + m[o + 3]; M[13] = m[o + 4] * ex[0] + m[o + 5] * ex[1] + m[o + 6] * ex[2] + m[o + 7]; M[14] = m[o + 8] * ex[0] + m[o + 9] * ex[1] + m[o + 10] * ex[2] + m[o + 11]
        for (let q = 0; q < 3; q++) { M[q] *= W; M[4 + q] *= W; M[8 + q] *= L } this.m.premultiply(r.root.matrixWorld) } else this.m.makeScale(0, 0, 0)
      this.flame.setMatrixAt(id, this.m); this.fI.setXYZW(id, a > 0 ? Math.min(1, a * 1.25) : 0, tint, 0, id * 1.37)
    }
    // sombra de contacto
    const ga = cl(1 - h * .45) * (s.ghost > .5 ? 0 : 1); this.m.copy(r.root.matrixWorld); { const M = this.m.elements, S = 1 + h * .25; for (let q = 0; q < 3; q++) { M[12 + q] -= M[4 + q] * (h - .035) + M[8 + q]; M[q] *= 3 * S; M[8 + q] *= 5.8 * S } } this.blob.setMatrixAt(i, this.m); this.bI.setXYZW(i, ga * r.alpha, Math.abs(J[B.WRL * 3]) || .66, J[B.WFL * 3 + 2], J[B.WRL * 3 + 2]); { const g = Math.min(1, b) * ga * (.75 + .25 * Math.sin(this.e.time * 47 + i)), c = tint === 0 ? [1.5, .5, .1] : LVC[tint]; this.gI.setXYZW(i, c[0], c[1], c[2], g * .55) }
    const sp = Math.abs(s.speed), sl = Math.abs(s.driftYaw), slip = s.ground && (s.drift !== 0 || s.spinT > 0 || (s.brake && sp > 8)) && sp > 7
    K.acc += dt * R; K.sacc += dt
    const tickS = K.sacc > 1 / 34; if (tickS) K.sacc = 0
    for (let w = 0; w < 2; w++) {
      const bn = B.WRL + w, sd = w ? -1 : 1; this.bonePt(r, bn, J[bn * 3], J[bn * 3 + 1], J[bn * 3 + 2], v); const gx = v.x - up.x * r.wr[1], gy = v.y - up.y * r.wr[1], gz = v.z - up.z * r.wr[1]
      if (tickS && near > .25 && s.ghost < .5) this.skidAt(K, w, gx + up.x * .025, gy + up.y * .025, gz + up.z * .025, slip && !off, s.driftLv)
      if (!(near > .05)) continue
      if (s.drift && s.ground && sp > 9) {
        const lv = s.driftLv, c = LVC[lv]
        if (lv > 0) { const n = (lv === 3 ? 2.4 : lv === 2 ? 1.8 : 1.3) * 60 * dt * R; for (let q = 0; q < n && (q + 1 <= n || Math.random() < n - q); q++) { const f = .25 + Math.random() * .4; p.emit(PT.SPARK, gx, gy + .04, gz, vx * f + rnd(3) + r_x(r) * sd * (2 + Math.random() * 4), vy * f + 2.2 + Math.random() * 4.4, vz * f + rnd(3) + r_z(r) * sd * (2 + Math.random() * 4), .28 + Math.random() * .34, .055, .02, c[0] * 1.7, c[1] * 1.7, c[2] * 1.7, 1, 15, .6, 0, 0, .034) } if (Math.random() < R * dt * 40) p.emit(PT.GLOW, gx, gy + .15, gz, vx * .9, vy * .9, vz * .9, .12, .8 + lv * .3, .5, c[0] * .5, c[1] * .5, c[2] * .5, .75) }
        if (Math.random() < R * dt * (off ? 45 : 26)) { const g = off ? this.dust : this.smoke; p.emit(PT.PUFF, gx, gy + .1, gz, vx * .28 + rnd(.8), vy * .3 + .9, vz * .28 + rnd(.8), .5 + Math.random() * .45, .45, 1.7 + Math.random() * .7, g[0], g[1], g[2], .34, -1, 2, undefined, rnd(1.6)) }
      } else if (off && s.ground && sp > 6 && Math.random() < R * dt * 34) { const g = this.dust; p.emit(PT.PUFF, gx, gy + .1, gz, vx * .3 + rnd(1), vy * .3 + 1.6, vz * .3 + rnd(1), .55 + Math.random() * .4, .4, 1.6, g[0], g[1], g[2], .42, 1, 1.6, undefined, rnd(1.6)); if (this.grassy && Math.random() < .7) p.emit(PT.LEAF, gx, gy + .1, gz, vx * .45 + rnd(3), vy * .4 + 3 + Math.random() * 3, vz * .45 + rnd(3), .7, .16, .12, .22 + Math.random() * .12, .42, .08, 1, 13, 1, undefined, 9) }
      else if (s.idleRev > .3 && s.speed < 3 && Math.random() < R * dt * 40 * s.idleRev) p.emit(PT.PUFF, gx, gy + .1, gz, rnd(.8) - r_fz(r, 0) * 2, .8, rnd(.8) - r_fz(r, 2) * 2, .7, .4, 1.8, .6, .59, .62, .35, -1.2, 1.4, undefined, rnd(1))
      void sl
    }
    if (b > .3 && near > .2) { K.boostOn += dt; for (let q = R * dt * 70; q > 0 && Math.random() < q; q--) { const ex = r.ex[Math.random() < .5 ? 0 : r.ex.length - 1]; this.bonePt(r, B.BODY, ex[0], ex[1], ex[2] - .5 - Math.random() * .7, v); v.addScaledVector(up, .12); const c = tint === 0 ? [1.6, .55, .12] : LVC[tint]; p.emit(PT.FIRE, v.x, v.y, v.z, vx * .55 + rnd(1.2), vy * .55 + 1 + rnd(1), vz * .55 + rnd(1.2), .16 + Math.random() * .16, .3, .62 + Math.random() * .3, c[0] * .42, c[1] * .42, c[2] * .42, .6, -2, 1.5, undefined, rnd(4)) } } else K.boostOn = 0
    if (scrape > .3 && sp > 8) { const sd = Math.sign(scrape) || 1; for (let q = 0; q < 3 * R; q++) { this.bonePt(r, B.ROOT, -r_side * sd, .3 + Math.random() * .3, rnd(.9), v); p.emit(PT.SPARK, v.x, v.y, v.z, vx * (.3 + Math.random() * .5) + rnd(3), vy * .5 + 1.5 + Math.random() * 3.5, vz * (.3 + Math.random() * .5) + rnd(3), .2 + Math.random() * .3, .045, .012, 3.2, 1.7, .55, 1, 16, .5, 0, 0, .035) } }
    if (s.star && Math.random() < R * dt * 60) { const h2 = Math.random(); this.bonePt(r, B.ROOT, rnd(.9), .3 + Math.random() * 1.3, rnd(1.2), v); p.emit(PT.STAR, v.x, v.y, v.z, vx * .5 + rnd(2), vy * .5 + rnd(2), vz * .5 + rnd(2), .5, .4, .1, 1.5 + Math.sin(h2 * 6.28), 1.5 + Math.sin(h2 * 6.28 + 2), 1.5 + Math.sin(h2 * 6.28 + 4), 1, 0, 1, undefined, 5) }
    // estela
    this.trail(i, K, dt, Math.max(b > .25 ? 1 : 0, s.star ? 1 : 0, !s.ground && s.air > .45 ? .6 : 0) * (near > .15 ? 1 : 0), tint, s.star)
    // escudo
    if (shield && !K.shield) { K.shield = new THREE.Mesh(this.shG, this.shMat); K.shield.renderOrder = 10; K.shield.position.y = .75; K.shield.scale.setScalar(.01); r.root.add(K.shield) }
    if (K.shield) { const t = shield ? 1 : 0, q = K.shield.scale.x + (t - K.shield.scale.x) * Math.min(1, dt * 14); K.shield.scale.setScalar(q); K.shield.rotation.y += dt; if (!shield) { r.root.remove(K.shield); K.shield = null } }
  }
  private up = new THREE.Vector3()
  private skidAt(K: KFx, w: number, x: number, y: number, z: number, on: boolean, lv: number) {
    const W = K.w, o = w * 7; if (!on) { W[o + 6] = 0; return } const dx = x - W[o], dy = y - W[o + 1], dz = z - W[o + 2], d = Math.hypot(dx, dy, dz), sx = dz / (d || 1) * .13, sz = -dx / (d || 1) * .13
    if (W[o + 6] && d > .15 && d < 5) { const i = this.skI; this.skI = (i + 1) % this.SK; const P = this.skP.array as Float32Array, T = this.skT.array as Float32Array, p = i * 12, t = i * 16; P[p] = W[o] - W[o + 3]; P[p + 1] = W[o + 1]; P[p + 2] = W[o + 2] - W[o + 5]; P[p + 3] = W[o] + W[o + 3]; P[p + 4] = W[o + 1]; P[p + 5] = W[o + 2] + W[o + 5]; P[p + 6] = x - sx; P[p + 7] = y; P[p + 8] = z - sz; P[p + 9] = x + sx; P[p + 10] = y; P[p + 11] = z + sz; for (let k = 0; k < 4; k++) { T[t + k * 4] = this.e.time; T[t + k * 4 + 1] = Math.min(1, W[o + 6] / 4); T[t + k * 4 + 2] = k & 1 ? 1 : -1; T[t + k * 4 + 3] = lv } this.skP.clearUpdateRanges(); this.skP.needsUpdate = true; this.skT.needsUpdate = true; if (!this.skDirty) { this.skLo = i; this.skHi = i; this.skDirty = true } else { this.skLo = Math.min(this.skLo, i); this.skHi = Math.max(this.skHi, i) } }
    W[o] = x; W[o + 1] = y; W[o + 2] = z; W[o + 3] = sx; W[o + 5] = sz; W[o + 6]++
  }
  private skLo = 0; private skHi = 0; private skDirty = false
  private trail(i: number, K: KFx, dt: number, on: number, tint: number, star: boolean) {
    const TS = this.TS, P = this.trP.array as Float32Array, C = this.trC.array as Float32Array, v = this.v, c = star ? LVC[3] : tint === 0 ? [2.4, .9, .2] : LVC[tint]; K.lastTrail += (on - K.lastTrail) * Math.min(1, dt * 7)
    K.tn += dt; const shift = K.tn > 1 / 60; if (shift) K.tn = 0
    for (let e = 0; e < 2; e++) {
      const o = e * TS * 3, t = K.trail; this.bonePt(K.r, B.BODY, e ? -.62 : .62, .5, -1.15, v); if (shift) t.copyWithin(o + 3, o, o + (TS - 1) * 3); t[o] = v.x; t[o + 1] = v.y; t[o + 2] = v.z
      const jump = Math.abs(t[o] - t[o + 3]) + Math.abs(t[o + 2] - t[o + 5]) > 14; if (jump) for (let q = 0; q < TS; q++) { t[o + q * 3] = v.x; t[o + q * 3 + 1] = v.y; t[o + q * 3 + 2] = v.z }
      const on2 = K.lastTrail > .012, id = i * 2 + e, TV = this.TV; if (!on2 && !this.trOn[id]) continue; this.trOn[id] = on2 ? 1 : 0
      // Catmull-Rom + cinta siempre de cara a la cámara, con ancho en pantalla limitado y desvanecida al acercarse
      const cam = this.e.cam.position; let px = 0, py = 0, pz = 0
      for (let q = 0; q < TV; q++) {
        const h = q / 2, k = Math.min(TS - 2, Math.floor(h)), u = h - k, i0 = o + Math.max(0, k - 1) * 3, i1 = o + k * 3, i2 = i1 + 3, i3 = o + Math.min(TS - 1, k + 2) * 3, u2 = u * u, u3 = u2 * u, w0 = -.5 * u3 + u2 - .5 * u, w1 = 1.5 * u3 - 2.5 * u2 + 1, w2 = -1.5 * u3 + 2 * u2 + .5 * u, w3 = .5 * u3 - .5 * u2
        const x = t[i0] * w0 + t[i1] * w1 + t[i2] * w2 + t[i3] * w3, y = t[i0 + 1] * w0 + t[i1 + 1] * w1 + t[i2 + 1] * w2 + t[i3 + 1] * w3, z = t[i0 + 2] * w0 + t[i1 + 2] * w1 + t[i2 + 2] * w2 + t[i3 + 2] * w3
        const tx = q ? px - x : t[o] - t[o + 3], ty = q ? py - y : t[o + 1] - t[o + 4], tz = q ? pz - z : t[o + 2] - t[o + 5], cx = cam.x - x, cy = cam.y - y, cz = cam.z - z, d = Math.sqrt(cx * cx + cy * cy + cz * cz); px = x; py = y; pz = z
        let sx = ty * cz - tz * cy, sy = tz * cx - tx * cz, sz = tx * cy - ty * cx; const l = Math.sqrt(sx * sx + sy * sy + sz * sz), f = 1 - q / (TV - 1), W = l > 1e-5 ? Math.min(.085 * (.35 + .65 * f), d * .0095) / l : 0, n = cl((d - 1.5) / 2.5); sx *= W; sy *= W; sz *= W
        const a = (id * TV + q) * 6, g = (id * TV + q) * 8, A = on2 ? K.lastTrail * f * f * .75 * n * n * (3 - 2 * n) : 0; P[a] = x - sx; P[a + 1] = y - sy; P[a + 2] = z - sz; P[a + 3] = x + sx; P[a + 4] = y + sy; P[a + 5] = z + sz
        C[g] = C[g + 4] = c[0]; C[g + 1] = C[g + 5] = c[1]; C[g + 2] = C[g + 6] = c[2]; C[g + 3] = C[g + 7] = A
      }
    }
  }
  // ---------- sucesos ----------
  land(x: number, y: number, z: number, v: number, off: boolean) { const n = Math.round((6 + v * 16) * this.p.rate), g = off ? this.dust : this.smoke; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rnd(.2), s = 3 + v * 6 + rnd(1.4); this.p.emit(PT.PUFF, x + Math.cos(a) * .6, y + .12, z + Math.sin(a) * .6, Math.cos(a) * s, .8 + Math.random(), Math.sin(a) * s, .45 + Math.random() * .4, .5, 1.7 + v, g[0], g[1], g[2], .4, -1, 3.2, undefined, rnd(1.5)) } if (v > .45) this.p.emit(PT.RING, x, y + .1, z, 0, 1, 0, .38, .5, 3.4 + v * 2, 1.3, 1.15, .95, .55) }
  /** polvo y cascotes finos de un derrumbe; los trozos grandes los pone render/ruina.ts */
  derrumbe(x: number, y: number, z: number, r: number, k: number) {
    const n = Math.round((8 + r * 5) * this.p.rate), g = this.smoke, up = k === 3 ? 2.4 : 4
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * r, c = Math.cos(a), s = Math.sin(a); this.p.emit(PT.PUFF, x + c * q, y + rnd(.4), z + s * q, c * (2 + q) * 1.3, 1 + Math.random() * up, s * (2 + q) * 1.3, .7 + Math.random() * .9, .9, 2.4 + r * .5, g[0] * .62, g[1] * .58, g[2] * .55, .5, -.6, 2.2, undefined, rnd(1)) }
    for (let i = 0; i < n * 1.4; i++) { const a = Math.random() * 6.283, v = 5 + Math.random() * 11; this.p.emit(PT.SPARK, x + Math.cos(a) * r * .6, y + .3, z + Math.sin(a) * r * .6, Math.cos(a) * v, 4 + Math.random() * 12, Math.sin(a) * v, .5 + Math.random() * .6, .07, .02, 3.4, 1.25, .3, 1, 16, .6, undefined, 0, .04) }
  }
  boom(x: number, y: number, z: number, col = [1.8, .62, .14], sc = 1) {
    const p = this.p, R = p.rate; for (let i = 0; i < 26 * R * sc; i++) { const a = Math.random() * 6.283, u = Math.random(), s = (3 + Math.random() * 9) * sc; p.emit(PT.FIRE, x + rnd(.4), y + rnd(.4), z + rnd(.4), Math.cos(a) * s * (1 - u * .5), u * s * .9 + 1, Math.sin(a) * s * (1 - u * .5), .35 + Math.random() * .4, .7 * sc, 2.3 * sc, col[0], col[1], col[2], .95, -3, 3.4, undefined, rnd(3)) }
    for (let i = 0; i < 12 * R; i++) { const a = Math.random() * 6.283; p.emit(PT.PUFF, x + rnd(.7), y + Math.random(), z + rnd(.7), Math.cos(a) * 3, 2 + Math.random() * 3, Math.sin(a) * 3, .9 + Math.random() * .7, .9, 3.2 * sc, .16, .14, .17, .55, -1.5, 1.8, undefined, rnd(1)) }
    for (let i = 0; i < 34 * R * sc; i++) { const a = Math.random() * 6.283, s = 7 + Math.random() * 14; p.emit(PT.SPARK, x, y, z, Math.cos(a) * s, 3 + Math.random() * 11, Math.sin(a) * s, .45 + Math.random() * .5, .08, .02, col[0] * 2, col[1] * 2, col[2] * 2, 1, 17, .8, 0, 0, .035) }
    p.emit(PT.RING, x, y, z, 0, 1, 0, .42, .6, 6 * sc, col[0] * 1.2, col[1] * 1.2, col[2] * 1.2, .9); p.emit(PT.GLOW, x, y + .4, z, 0, 0, 0, .28, 9 * sc, 5, col[0] * 1.6, col[1] * 1.6, col[2] * 1.6, 1)
  }
  boxPop(i: number) { const b = this.track.boxes[i], C = [[1.7, .1, .05], [1.7, 1.2, .8], [1.7, .8, .1], [.15, 1.2, 1.1], [.3, .5, 1.9]]; for (let q = 0; q < 26 * this.p.rate; q++) { const a = Math.random() * 6.283, s = 2 + Math.random() * 6, c = C[q % 5]; this.p.emit(q % 3 ? PT.CONFETTI : PT.SPARK, b.x + rnd(.5), b.y + rnd(.5), b.z + rnd(.5), Math.cos(a) * s, 2 + Math.random() * 5, Math.sin(a) * s, .5 + Math.random() * .5, q % 3 ? .22 : .06, .1, c[0], c[1], c[2], 1, 12, 1.4, undefined, 9) } this.p.emit(PT.RING, b.x, b.y, b.z, 0, 1, 0, .3, .4, 3, 1.4, 1.1, .6, .8) }
  nutPop(i: number) { const b = this.track.nuts[i]; for (let q = 0; q < 6; q++) this.p.emit(PT.SPARK, b.x, b.y, b.z, rnd(4), 2 + Math.random() * 4, rnd(4), .3, .06, .02, 2.8, 1.5, .3, 1, 12, 1, 0, 0, .03); this.p.emit(PT.GLOW, b.x, b.y, b.z, 0, 0, 0, .18, 1.6, .6, 1.6, .9, .2, .8) }
  confetti(x: number, y: number, z: number, n: number, sp = 7) { const C = [[.95, .1, .05], [1, .5, .04], [.03, .5, .45], [1, .85, .62], [.06, .12, .8], [1, .3, .5]]; for (let i = 0; i < n * this.p.rate; i++) { const a = Math.random() * 6.283, s = Math.random() * sp, c = C[i % 6]; this.p.emit(PT.CONFETTI, x + rnd(1), y, z + rnd(1), Math.cos(a) * s, 5 + Math.random() * 9, Math.sin(a) * s, 2.4 + Math.random() * 2, .24, .22, c[0], c[1], c[2], 1, 6.5, 1.5, undefined, 5 + Math.random() * 6) } }
  streak(cam: THREE.PerspectiveCamera, vx: number, vy: number, vz: number, k: number) { const l = Math.hypot(vx, vy, vz) || 1, fx = vx / l, fy = vy / l, fz = vz / l; const a = Math.random() * 6.283, r = 2.6 + Math.random() * 4.5, d = 12 + Math.random() * 16; const u = cam.up; let rx = fy * u.z - fz * u.y, ry = fz * u.x - fx * u.z, rz = fx * u.y - fy * u.x; const c = Math.cos(a) * r, s = Math.sin(a) * r * .8; this.p.emit(PT.STREAK, cam.position.x + fx * d + rx * c + u.x * s, cam.position.y + fy * d + ry * c + u.y * s, cam.position.z + fz * d + rz * c + u.z * s, -fx * 26 + vx * .2, -fy * 26 + vy * .2, -fz * 26 + vz * .2, .26, .016, .03, 1.5, 1.5, 1.7, .5 * k, 0, 0, 0, 0, .1) }
  setBox(i: number, on: boolean) { this.bxOn[i] = on ? 1 : 0 } bxOn = new Uint8Array(256).fill(1); ntOn = new Uint8Array(512).fill(1)

  /** objetos activos (posición mundo) */
  item(type: number, x: number, y: number, z: number, fx: number, fy: number, fz: number, u: THREE.Vector3, age: number, aux: number, dt: number) {
    const L = this.items[type]; if (!L) return; const n = this.itemUsed[type] ?? 0; if (n >= L.length) return; this.itemUsed[type] = n + 1; const m = L[n]; m.visible = true; m.position.set(x, y, z); const p = this.p, t = this.e.time
    if (type === ITEM.DISCO) { m.quaternion.setFromUnitVectors(Y, u); m.rotateY(t * 22); m.scale.setScalar(1.1); if (Math.random() < .6 * p.rate) p.emit(PT.SPARK, x, y - .3, z, fx * 8 + rnd(3), 2 + Math.random() * 3, fz * 8 + rnd(3), .3, .05, .02, 2.6, 1.6, .6, 1, 12, 1, 0, 0, .03) }
    else if (type === ITEM.COMETA) { this.v.set(x + fx, y + fy, z + fz); m.up.copy(u); m.lookAt(this.v); m.rotateZ(t * 7); m.scale.setScalar(1.25); for (let q = 0; q < 2; q++) if (Math.random() < .9 * p.rate) p.emit(PT.FIRE, x - fx * (.8 + Math.random() * .8) + rnd(.15), y - fy * .8 + rnd(.15), z - fz * (.8 + Math.random() * .8) + rnd(.15), fx * 18 + rnd(1.5), rnd(1.5), fz * 18 + rnd(1.5), .34 + Math.random() * .2, .75, .3, 1.7, .55, .12, .8, 0, 2, undefined, rnd(4)); if (Math.random() < .5 * p.rate) p.emit(PT.PUFF, x - fx * 1.6, y, z - fz * 1.6, fx * 6, 1, fz * 6, .8, .5, 1.6, .5, .45, .48, .35, -1, 2, undefined, 1); p.emit(PT.GLOW, x, y, z, fx * 58, fy * 58, fz * 58, .05, 3.6, 3, 1.7, .6, .15, .5) }
    else if (type === ITEM.PLASMA) { m.quaternion.setFromUnitVectors(Y, u); m.position.addScaledVector(u, .05); m.scale.setScalar(Math.min(1, .2 + age * 3.4) * (1 + .03 * Math.sin(t * 5))); if (Math.random() < .10 * p.rate) p.emit(PT.GLOW, x + rnd(1), y + .1, z + rnd(1), 0, 1.4, 0, .7, .28, .05, .4, 2, .6, .9) }
    else { const g = aux > .5 ? 1 : .28; m.scale.setScalar(m.scale.x + (g - m.scale.x) * Math.min(1, dt * 9)); m.position.addScaledVector(u, aux > .5 ? .6 : 0); if (aux > .5 && Math.random() < p.rate) { const a = Math.random() * 6.283, r = 5 + Math.random() * 5; p.emit(PT.SPARK, x + Math.cos(a) * r, y + rnd(2), z + Math.sin(a) * r, -Math.cos(a) * r * 2.4 - Math.sin(a) * 6, 0, -Math.sin(a) * r * 2.4 + Math.cos(a) * 6, .38, .06, .02, 1.7, .7, 2.6, 1, 0, 0, 0, 0, .05) } }
  }
  show(v: boolean) { this.group.visible = v; this.p.mesh.visible = v }
  begin() { for (const k in this.itemUsed) this.itemUsed[k] = 0 }
  end(dt: number) {
    for (const k in this.items) { const L = this.items[k]; for (let i = this.itemUsed[k] ?? 0; i < L.length; i++) L[i].visible = false }
    this.flame.instanceMatrix.needsUpdate = true; this.fI.needsUpdate = true; this.blob.instanceMatrix.needsUpdate = true; this.bI.needsUpdate = true; this.gI.needsUpdate = true; this.trP.needsUpdate = true; this.trC.needsUpdate = true
    if (this.skDirty) { this.skP.addUpdateRange(this.skLo * 12, (this.skHi - this.skLo + 1) * 12); this.skT.clearUpdateRanges(); this.skT.addUpdateRange(this.skLo * 16, (this.skHi - this.skLo + 1) * 16); this.skDirty = false }
    let ch = false; const k = Math.min(1, dt * 9); for (let i = 0; i < this.bT.length; i++) { const t = this.bxOn[i], d = t - this.bT[i]; if (d !== 0) { this.bT[i] = Math.abs(d) < .01 ? t : t ? this.bT[i] + d * k : 0; ch = true } } if (ch) this.boxes.geometry.attributes.aS.needsUpdate = true
    ch = false; for (let i = 0; i < this.nT.length; i++) { const t = this.ntOn[i], d = t - this.nT[i]; if (d !== 0) { this.nT[i] = Math.abs(d) < .01 ? t : t ? this.nT[i] + d * k : 0; ch = true } } if (ch) this.nuts.geometry.attributes.aS.needsUpdate = true
    this.p.flush()
  }
}
const Y = new THREE.Vector3(0, 1, 0), r_side = .85
const r_x = (r: Racer) => r.root.matrixWorld.elements[0], r_z = (r: Racer) => r.root.matrixWorld.elements[2], r_fz = (r: Racer, k: number) => r.root.matrixWorld.elements[8 + k]
