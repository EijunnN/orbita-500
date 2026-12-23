import * as THREE from 'three'
import type { Engine } from './engine'
import { NOISE, s2l } from './shaders'
export interface SkyDef {
  zen: number[]; mid: number[]; hor: number[]; nad: number[]; neb: number[][]; nebAmt: number; nebScale: number; sunSize: number; sunCol: number[]; stars: number
  /** nubes horneadas en el cielo: cantidad de cirros, de cúmulos en el horizonte y de mar de nubes bajo la pista; luz y sombra */
  clouds?: { hi: number; bank: number; sea: number; lit: number[]; shade: number[] }
  planets: { dir: [number, number, number]; r: number; kind: 0 | 1 | 2 | 3; c: number[][]; tilt?: number; ring?: { in: number; out: number; c: number[][] }; spin?: number }[]
}
const SKY_F = /* glsl */`in vec3 vD;out vec4 o;${NOISE}
uniform vec3 zen,mid,hor,nad,sd,sc,nb[4];uniform float na,ns,ss;uniform vec3 cq,cL,cS;
float bl(vec3 p){return abs(vn3(p)*2.-1.);}
float puff(vec3 p){return bl(p)*.52+bl(p*2.1+3.)*.27+bl(p*4.3+7.)*.14+bl(p*8.9+1.)*.07;}
float bank(vec3 d){vec3 p=d*vec3(3.4,5.6,3.4);return fbm3(p)*.78+puff(p*1.5+fbm3(p*2.)*.35)*.36;}
float sea(vec3 u){return vn3(u*.45)*.5+vn3(u*1.1+5.)*.22+puff(u*.8+2.)*.42;}
void main(){vec3 d=normalize(vD);float h=d.y;
  vec3 c=h>0.?mix(mix(hor,mid,smoothstep(0.,.28,h)),zen,smoothstep(.18,.85,h)):mix(hor,nad,smoothstep(0.,-.55,h));
  vec3 p=d*ns;vec3 q=vec3(fbm3(p+1.7),fbm3(p+vec3(5.2,1.3,8.)),fbm3(p+vec3(2.,9.2,3.1)));vec3 r=vec3(fbm3(p+3.*q+vec3(1.7,9.2,4.)),fbm3(p+3.*q+vec3(8.3,2.8,1.)),0.);
  float f=fbm3(p+2.6*r);float band=exp(-pow(dot(d,normalize(vec3(.35,.72,-.6)))*1.9,2.));
  vec3 n=mix(nb[0],nb[1],clamp(f*f*4.-.4,0.,1.));n=mix(n,nb[2],clamp(length(q)*.9-.25,0.,1.));n=mix(n,nb[3],clamp(r.x*1.7-.6,0.,1.));
  float dens=smoothstep(.32,.85,f+band*.3)*(.35+band);float dark=smoothstep(.45,.75,fbm3(p*1.7+q*2.+11.));
  c+=n*dens*na*(1.-dark*.75)*smoothstep(-.35,.35,h+.25);
  float s0=max(dot(d,sd),0.);vec3 Lc=cL*(1.+sc*pow(s0,8.)*.35);
  if(cq.x>0.&&h>0.){vec2 u=d.xz/(h+.22);vec2 wv=vec2(fbm(u*1.3),fbm(u*1.3+7.))*1.1;float n=fbm(u*vec2(2.1,1.2)+wv*1.6);float m=smoothstep(.46,.86,n)*smoothstep(.02,.22,h)*cq.x;float l=clamp((n-fbm((u+sd.xz*.16)*vec2(2.1,1.2)+wv*1.6))*5.+.62,0.,1.);c=mix(c,mix(cS,Lc,l),m*.8);}
  if(cq.y>0.&&h>-.05){float n=bank(d);float cv=.47+max(h,0.)*.95-(vn3(d*1.9+9.)-.5)*.36;float m=smoothstep(cv,cv+.045,n);if(m>0.&&h<.6){float n2=bank(normalize(d+sd*.06+vec3(0.,.035,0.)));float l=clamp((n-n2)*4.2+.42+clamp(n-cv,0.,.3)*.9,0.,1.);l=l*l*(3.-2.*l);vec3 cc=mix(cS,Lc,l);cc=mix(cc,hor,.92*smoothstep(.2,.0,h)+.08);c=mix(c,cc,m*cq.y);}}
  if(cq.z>0.&&h<0.){float k=1./(-h+.05);vec3 u=vec3(d.x*k,0.,d.z*k)*.62;float n=sea(u),n2=sea(u+vec3(sd.x,0.,sd.z)*.3);float l=clamp((n-n2)*2.6+.46,0.,1.);l=l*l*(3.-2.*l);float m=smoothstep(.16,.42,n);vec3 cc=mix(cS*.82,Lc,l*mix(.55,1.,smoothstep(.4,.8,n)));cc=mix(mix(nad,cS,.45),cc,m);c=mix(c,mix(hor,cc,smoothstep(.0,-.34,h)),cq.z*smoothstep(.0,-.07,h));}
  float s=max(dot(d,sd),0.);c+=sc*(pow(s,5.)*.09+pow(s,40.)*.22+pow(s,400.)*.9);c+=sc*smoothstep(1.-ss,1.-ss*.55,s)*26.;
  c+=(h31(gl_FragCoord.xyz)-.5)*.006;o=vec4(max(c,0.),1.);}`
const PLANET_F = /* glsl */`in vec3 vN,vP,vL;out vec4 o;${NOISE}uniform vec3 sd,sc,c0[5],cam,haze;uniform float kind,uTime,ringIn,ringOut,hz;uniform vec3 rn,ctr;uniform float R;
void main(){vec3 n=normalize(vN),v=normalize(cam-vP);vec3 q=normalize(vL);vec3 a;float ro=1.;vec3 em=vec3(0.);float lat=q.y;float lon=atan(q.z,q.x);
  if(kind<.5){vec3 w=vec3(q.x,q.y*2.6,q.z)*2.2;float t=uTime*.004;float tw=fbm3(w*1.5+vec3(t*3.,0.,t))-.5;float tw2=fbm3(vec3(q.xz*5.+tw*2.,q.y*16.))-.5;float b=lat*7.5+tw*.75+tw2*.35;
    float k=fract(b*.5)*2.;float i=floor(b*.5);vec3 A=c0[int(mod(i*3.+10.,5.))],B=c0[int(mod(i*3.+12.,5.))];a=mix(A,B,smoothstep(.55,1.45,k));a=mix(a,c0[2],smoothstep(.55,.95,fbm3(vec3(q.xz*9.+tw2*3.,q.y*34.)))*.55);
    vec2 sp=vec2((lon-1.05+tw*.12)*cos(lat*1.2)*2.2,(lat+.32)*6.2);float sr=length(sp);a=mix(a,c0[4],smoothstep(.95,.6,sr+tw2*.35)*.9);a=mix(a,c0[1],smoothstep(.14,.0,abs(sr-.95+tw2*.2))*.6);}
  else if(kind<1.5){float f=fbm3(q*2.6),g=fbm3(q*7.+f*2.);float l=smoothstep(.49,.53,f+.12*g);a=mix(mix(c0[0],c0[1],smoothstep(.3,.5,f)),mix(c0[2],c0[3],g),l);ro=mix(.2,1.,l);float cl=smoothstep(.5,.78,fbm3(q*4.+vec3(uTime*.004,0.,3.)+fbm3(q*8.)*.8));a=mix(a,vec3(.95),cl*.85);}
  else if(kind<2.5){float f=fbm3(q*4.);vec2 u=vec2(lon*3.,lat*6.);float cr=0.;for(int i=0;i<3;i++){float s=3.+float(i)*4.;vec3 g=q*s;vec3 id=floor(g),ff=fract(g)-.5;vec3 j=(h33(id)-.5)*.5;float d=length(ff-j)/(.18+.2*h31(id+2.));cr+=(smoothstep(1.,.82,d)-smoothstep(1.25,1.,d)*.7)*(-.24);}a=mix(c0[0],c0[1],f)*(1.+cr);}
  else {float f=fbm3(q*3.+fbm3(q*5.)*1.6),g=smoothstep(.06,.0,abs(f-.5));a=mix(c0[0],c0[1],f);em=c0[3]*g*5.+c0[2]*smoothstep(.6,.8,f)*1.1;}
  float nl=dot(n,sd);float l=smoothstep(-.09,.34,nl)*max(nl*.92+.08,0.);float rs=1.;
  if(ringOut>0.){float dn=dot(sd,rn);float t=-dot(vP-ctr,rn)/dn;if(t>0.){float r=length(vP+sd*t-ctr)/R;if(r>ringIn&&r<ringOut)rs=.45+.35*vn(vec2(r*40.,1.));}}
  vec3 c=a*sc*l*rs*.42+a*(kind>.5?.05*sc+vec3(.03,.045,.08):vec3(.018))+em;float f=pow(1.-max(dot(n,v),0.),3.2);c+=mix(c0[3],vec3(1.),.25)*sc*f*smoothstep(-.25,.5,nl)*.32*(kind>1.5&&kind<2.5?0.:1.);
  float hh=normalize(vP-cam).y;c=mix(c,haze,hz*smoothstep(.36,-.03,hh));o=vec4(c,1.);}`
const RING_F = /* glsl */`in vec3 vP,vL;out vec4 o;${NOISE}uniform vec3 sd,sc,rc[3],ctr,cam,haze;uniform float R,ri,ro,hz;
void main(){float r=length(vL.xy);float t=(r-ri)/(ro-ri);if(t<0.||t>1.)discard;float a=vn(vec2(t*22.,3.))*.5+vn(vec2(t*70.,9.))*.3+vn(vec2(t*210.,5.))*.2;float gap=smoothstep(.0,.03,abs(t-.62)-.018)*smoothstep(0.,.02,abs(t-.86)-.006);float al=smoothstep(.0,.08,t)*smoothstep(1.,.9,t)*mix(.18,1.,smoothstep(.22,.62,a))*gap;
  vec3 c=mix(rc[0],rc[1],vn(vec2(t*9.,1.)));c=mix(c,rc[2],smoothstep(.55,.8,a));vec3 q=vP-ctr;float b=dot(q,sd),d=length(q-sd*b);float sh=b<0.?smoothstep(R*.74,R*1.14,d):1.;
  c*=mix(vec3(.05,.075,.15)*dot(sc,vec3(.45)),sc*.46,sh);float hh=normalize(vP-cam).y;c=mix(c,haze,hz*smoothstep(.36,-.03,hh));o=vec4(c,al*.95);}`
export class Sky {
  /** bóveda generada */
  ready: Promise<void>; private dead = false
  group = new THREE.Group(); private rt?: THREE.WebGLCubeRenderTarget; private env?: THREE.WebGLCubeRenderTarget; private mats: THREE.ShaderMaterial[] = []; private spins: { o: THREE.Object3D; v: number }[] = []
  constructor(private e: Engine, public d: SkyDef) {
    const r = e.r, V3 = (a: number[]) => new THREE.Vector3(...a as [number, number, number])
    const gen = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthTest: false, depthWrite: false, vertexShader: `out vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`, fragmentShader: SKY_F, uniforms: { zen: { value: V3(d.zen) }, mid: { value: V3(d.mid) }, hor: { value: V3(d.hor) }, nad: { value: V3(d.nad) }, sd: { value: e.sunDir }, sc: { value: V3(d.sunCol) }, nb: { value: d.neb.map(V3) }, na: { value: d.nebAmt }, ns: { value: d.nebScale }, ss: { value: d.sunSize }, cq: { value: d.clouds ? V3([d.clouds.hi, d.clouds.bank, d.clouds.sea]) : V3([0, 0, 0]) }, cL: { value: V3(d.clouds?.lit ?? [1, 1, 1]) }, cS: { value: V3(d.clouds?.shade ?? [.5, .5, .5]) } } })
    const box = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), gen), sc = new THREE.Scene(); sc.add(box); box.frustumCulled = false
    this.rt = new THREE.WebGLCubeRenderTarget(e.q.sky, { type: THREE.HalfFloatType, generateMipmaps: false }); const cc = new THREE.CubeCamera(0.1, 100, this.rt)
    this.env = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); const c2 = new THREE.CubeCamera(0.1, 100, this.env); e.u.uEnv.value = this.env.texture
    this.ready = r.compileAsync(sc, e.cam).then(() => { if (!this.dead) { const pt = r.getRenderTarget(); cc.update(r, sc); gen.uniforms.ss.value = d.sunSize * 0.1; c2.update(r, sc); r.setRenderTarget(pt) } gen.dispose(); box.geometry.dispose() })
    const dome = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { t: { value: this.rt.texture } }, vertexShader: `out vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`, fragmentShader: `in vec3 vD;out vec4 o;uniform samplerCube t;void main(){o=vec4(texture(t,vec3(-vD.x,vD.yz)).rgb,1.);}` })); dome.frustumCulled = false; dome.renderOrder = -100; this.group.add(dome); this.mats.push(dome.material as THREE.ShaderMaterial)
    // estrellas
    if (d.stars > 0) {
      const n = Math.floor(d.stars), p = new Float32Array(n * 3), a = new Float32Array(n * 4); let s = 9; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
      for (let i = 0; i < n; i++) { const u = R() * 2 - 1, t = R() * 6.283, q = Math.sqrt(1 - u * u); p[i * 3] = Math.cos(t) * q; p[i * 3 + 1] = u; p[i * 3 + 2] = Math.sin(t) * q; const m = Math.pow(R(), 7); a[i * 4] = 0.35 + m * 6; const c = R(); a[i * 4 + 1] = c < .3 ? .7 : 1; a[i * 4 + 2] = c < .3 ? .82 : c > .8 ? .78 : .95; a[i * 4 + 3] = c > .8 ? .55 : 1 }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 4))
      const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, uniforms: { uTime: e.u.uTime, px: { value: 1 }, hz: { value: d.hor.reduce((x, y) => x + y, 0) / 3 } }, vertexShader: `in vec4 a;out vec4 vA;uniform float uTime,px,hz;void main(){vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;float tw=.75+.25*sin(uTime*(1.+a.x)+position.x*90.);float f=smoothstep(-.02,.35+hz*.4,position.y);vA=vec4(a.yzw*a.x*tw*f,1.);gl_PointSize=(1.4+min(a.x,3.)*.9)*px;}`, fragmentShader: `in vec4 vA;out vec4 o;void main(){vec2 u=gl_PointCoord*2.-1.;float d=dot(u,u);o=vec4(vA.rgb*exp(-d*4.),0.);}` })
      const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = -99; this.group.add(pts); this.mats.push(m)
      this.starPx = m.uniforms.px
    }
    // planetas
    const haze = V3(d.hor)
    for (const pl of d.planets) {
      const D = 5200, rad = pl.r * D, c = V3(pl.dir).normalize().multiplyScalar(D), g = new THREE.Group(); g.position.copy(c); g.rotation.z = pl.tilt ?? 0.4; g.rotation.x = 0.28; g.updateMatrixWorld()
      const rn = new THREE.Vector3(0, 1, 0).applyQuaternion(g.quaternion), u = { sd: { value: e.sunDir }, sc: { value: V3(d.sunCol) }, c0: { value: [...pl.c, ...pl.c].slice(0, 5).map(V3) }, cam: { value: new THREE.Vector3() }, haze: { value: haze }, hz: { value: 0.85 }, kind: { value: pl.kind }, uTime: e.u.uTime, ringIn: { value: pl.ring?.in ?? 0 }, ringOut: { value: pl.ring?.out ?? 0 }, rn: { value: rn }, ctr: { value: c }, R: { value: rad }, egg: { value: pl.ring || pl.r > .3 ? 0 : .85 } }
      const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, depthWrite: false, depthTest: false, vertexShader: `out vec3 vN,vP,vL;uniform vec3 ctr;uniform float egg;void main(){vL=position;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*position);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*w.xyz,1.);
        vec3 C=mat3(viewMatrix)*ctr;if(egg>0.&&C.z<0.){vec4 q=projectionMatrix*vec4(C,1.);vec2 A=vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.),n=q.xy/q.w,d=(gl_Position.xy/gl_Position.w-n)*A,e=n*A;float l=length(e);if(l>1e-4){e/=l;d-=e*dot(d,e)*(1.+C.z/length(C))*egg;}gl_Position.xy=(n+d/A)*gl_Position.w;}}`, fragmentShader: PLANET_F })
      const s = new THREE.Mesh(new THREE.SphereGeometry(rad, ...(e.q.tier ? [96, 64] : [60, 30]) as [number, number]), m); s.frustumCulled = false; s.renderOrder = -90; const back: THREE.Mesh[] = []
      if (pl.ring) for (const half of [0, 1]) { // mitad trasera antes, delantera después
        const rm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: false, uniforms: { ...u, rc: { value: pl.ring.c.map(V3) }, ri: { value: pl.ring.in * rad }, ro: { value: pl.ring.out * rad } }, vertexShader: `out vec3 vP,vL;void main(){vL=position;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*w.xyz,1.);}`, fragmentShader: RING_F })
        const rg = new THREE.RingGeometry(pl.ring.in * rad * 0.98, pl.ring.out * rad, 160, 1, 0, Math.PI), rr = new THREE.Mesh(rg, rm); rr.frustumCulled = false; rr.rotation.x = -Math.PI / 2; const toCam = c.clone().negate().applyQuaternion(g.quaternion.clone().invert()), az = Math.atan2(-toCam.z, toCam.x); rr.rotation.z = az - Math.PI / 2 + (half ? 0 : Math.PI); rr.renderOrder = half ? -88 : -91; back.push(rr); this.mats.push(rm)
      }
      g.add(s, ...back); this.group.add(g); this.mats.push(m); this.spins.push({ o: s, v: pl.spin ?? 0.002 })
    }
  }
  private starPx?: { value: number }
  update(dt: number) { for (const s of this.spins) s.o.rotation.y += s.v * dt; if (this.starPx) this.starPx.value = Math.max(1, this.e.h / 900) }
  dispose() { this.dead = true; this.rt?.dispose(); this.env?.dispose(); this.group.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose() }); this.mats.forEach(m => m.dispose()) }
}
void s2l
