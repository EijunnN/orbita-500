import * as THREE from 'three'
import { NOISE } from './shaders'
// Texturas de detalle procedurales en un array: RG normal, B albedo (0.5 neutro), A rugosidad (0.5 neutro)
export const DET = { PAINT: 0, ROCK: 1, PANEL: 2, CONCRETE: 3, GRASS: 4, SAND: 5, SNOW: 6, BARK: 7, LAVA: 8, RUBBER: 9, LEAF: 10, ASPHALT: 11, BRICK: 12, FLAT: 13, WATER: 14 } as const
export const DET_SCALE = [0.5, 0.09, 0.16, 0.18, 0.22, 0.14, 0.1, 0.5, 0.08, 1.2, 0.6, 0.35, 0.25, 0.5, 1, 1]
export const DET_NORM = [0.06, 0.75, 0.4, 0.3, 0.55, 0.4, 0.35, 0.8, 0.85, 0.35, 0.8, 0.5, 0.5, 0, 0, 0]

const H = /* glsl */`
${NOISE}
// ruido periódico
float pv(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 a=mod(i,n),b=mod(i+1.,n);return mix(mix(h21(a),h21(vec2(b.x,a.y)),f.x),mix(h21(vec2(a.x,b.y)),h21(b),f.x),f.y);}
float pf(vec2 u,float n,int o){float a=.5,s=0.,t=0.;for(int i=0;i<o;i++){s+=a*pv(u*n+float(i)*3.,n);t+=a;n*=2.;a*=.5;}return s/t;}
vec3 pw(vec2 u,float n){vec2 p=u*n,i=floor(p),f=fract(p);float d1=9.,d2=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,n);vec2 r=g+h22(c+.5)-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;id=h21(c+3.);}else if(d<d2)d2=d;}return vec3(sqrt(d1),sqrt(d2),id);}
in vec2 vUv;
// devuelve altura, albedo, rugosidad
vec3 surf(vec2 u){
  int l=int(L+.5);
  if(l==0){float a=pf(u,64.,2),s=smoothstep(.72,.8,pf(u*vec2(1.,1.),6.,4));return vec3(a*.4,.5-.02*s,.5+.05*s+.04*(a-.5));}
  if(l==1){float w=pf(u,4.,3);vec3 a=pw(u+w*.12,5.),b=pw(u+w*.06,13.);float cr=smoothstep(0.,.09,a.y-a.x),c2=smoothstep(0.,.1,b.y-b.x);float st=pf(u*vec2(1.,1.),8.,5);
    float h=a.z*.5+cr*.45+c2*.16+b.z*.14+st*.45;return vec3(h*1.4,.36+.1*a.z+.07*b.z+.09*cr+.14*(st-.5),.5+.1*(st-.5));}
  if(l==2){vec2 g=u*4.;float row=floor(g.y);g.x+=mod(row,2.)*.5;g.x*=mod(row,3.)<.5?1.:2.;vec2 id=mod(vec2(floor(g.x),row),8.);vec2 f=fract(g);vec2 e=min(f,1.-f);e.x/=mod(row,3.)<.5?1.:2.;float m=min(e.x,e.y);float s=smoothstep(.0,.035,m);
    vec2 rv=abs(fract(g*vec2(4.,4.))-.5);float riv=(1.-smoothstep(.07,.12,length(fract(g*4.)-.5)))*step(.04,m)*(1.-step(.13,m));float sc=pf(u*vec2(1.,8.),8.,4);
    return vec3(s*.5+riv*.3,.46+.05*h21(id)+.04*(s-1.)*2.+.05*(sc-.5),.46+.16*(h21(id+5.)-.5)+.25*(sc-.5));}
  if(l==3){float a=pf(u,6.,6),p=pw(u,34.).x;float pit=smoothstep(.16,.05,p)*step(.72,pw(u,34.).z);return vec3(a*.5-pit*.5,.5+.18*(a-.5)-pit*.1,.55+.1*(a-.5));}
  if(l==4){float a=pf(u,7.,3);float g=0.;for(int i=0;i<4;i++){float fi=float(i);vec2 q=u*(26.+fi*9.);float n=26.+fi*9.;float an=(h11(fi)-.5)*.9;vec3 w=pw(u+vec2(0.,pf(u,9.,2)*.03),n);g=max(g,(1.-w.x*1.5)*(.6+.4*w.z));}
    return vec3(g*.9+a*.5,.33+.27*g+.16*(a-.5),.6);}
  if(l==5){float a=pf(u,5.,6),r=sin((u.y*18.+pf(u,4.,3)*2.2)*6.2831)*.5+.5;return vec3(a*.4+r*.13,.5+.16*(a-.5)+.03*r,.6);}
  if(l==6){float a=pf(u,4.,5),sp=step(.985,h21(floor(u*256.)));return vec3(a*.8,.5+.07*(a-.5),.5+.1*(a-.5)-sp*.3);}
  if(l==7){float w=pf(u,4.,3);float a=pf(vec2(u.x*4.+w*.4,u.y),8.,4);float r=abs(fract(u.x*12.+w*1.4)-.5)*2.;return vec3(r*.7+a*.4,.38+.18*r+.12*(a-.5),.6);}
  if(l==8){vec3 a=pw(u+pf(u,5.,3)*.08,7.),b=pw(u,19.);float cr=smoothstep(.0,.14,a.y-a.x);float st=pf(u,12.,5);return vec3(cr*.7+a.z*.3+b.x*.35+st*.4,.36+.16*cr+.08*b.x+.1*(st-.5),.5+.2*(1.-cr));}
  if(l==9){float a=pf(u,40.,3);return vec3(a*.3,.5+.06*(a-.5),.55);}
  if(l==10){vec3 a=pw(u,11.),b=pw(u+.37,23.);float g=max(1.-a.x*1.25,(1.-b.x*1.3)*.75);return vec3(g*1.1,.3+.3*g+.06*a.z,.55);}
  if(l==11){vec3 a=pw(u,46.),b=pw(u+.2,90.);float m=pf(u,5.,5);float g=max(1.-a.x*1.4,0.)*step(.35,a.z)+max(1.-b.x*1.4,0.)*.5;return vec3(g*.55,.42+.1*g*a.z+.18*(m-.5)+.04,.56-.12*g*a.z);}
  if(l==12){vec2 g=u*vec2(6.,12.);float row=floor(g.y);g.x+=mod(row,2.)*.5;vec2 id=mod(vec2(floor(g.x),row),vec2(6.,12.)),f=fract(g),e=min(f,1.-f)*vec2(2.,1.);float s=smoothstep(.02,.14,min(e.x,e.y)),st=pf(u,10.,4);return vec3(s*.6+st*.3+h21(id)*.15,.4+.12*h21(id)+.06*s+.1*(st-.5),.55);}
  if(l==14){float w=pf(u,5.,3);vec3 a=pw(u+w*.13,7.),b=pw(u-w*.09+.3,13.);float h=(1.-a.x*a.x)*.9+(1.-b.x*b.x)*.45+pf(u,16.,3)*.3;return vec3(h*.75,smoothstep(.06,.0,a.y-a.x)*.7+smoothstep(.05,.0,b.y-b.x)*.3,.5);}
  return vec3(.5,.5,.5);
}
out vec4 o;void main(){o=vec4(surf(vUv),1.);}`
// segunda pasada: normal a partir de la altura, con envoltura
const NRM = /* glsl */`precision highp float;uniform sampler2D t;out vec4 o;const int R=int(RES);
float h(ivec2 p){return texelFetch(t,(p+R)%R,0).x;}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec3 c=texelFetch(t,p,0).xyz;vec2 n=-vec2(h(p+ivec2(1,0))-h(p-ivec2(1,0)),h(p+ivec2(0,1))-h(p-ivec2(0,1)))*RES/110.;n/=sqrt(1.+dot(n,n));o=vec4(n*.5+.5,clamp(c.y,0.,1.),clamp(c.z,0.,1.));}`

const VS = `out vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`
/** Genera el array sin bloquear: cada capa es un sombreador pequeño que el controlador compila en paralelo */
export function makeDetail(r: THREE.WebGLRenderer, res: number): { tex: THREE.Texture; ready: Promise<void> } {
  const N = 15, rt = new THREE.WebGLArrayRenderTarget(res, res, N, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })
  rt.texture.wrapS = rt.texture.wrapT = THREE.RepeatWrapping; rt.texture.anisotropy = 4; rt.texture.colorSpace = THREE.NoColorSpace
  const parts = H.split(/\n  if\(l==(\d+)\)/), head = parts[0].replace('int l=int(L+.5);', ''), last = parts[parts.length - 1], cut = last.indexOf('\n  return vec3(.5,.5,.5);'), tail = last.slice(cut), body: Record<string, string> = {}
  for (let i = 1; i < parts.length; i += 2) body[parts[i]] = i + 2 >= parts.length ? parts[i + 1].slice(0, cut) : parts[i + 1]
  const g = new THREE.PlaneGeometry(2, 2), mk = (f: string, u = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: f, uniforms: u, defines: { RES: res.toFixed(1) }, depthTest: false, depthWrite: false })
  const all = new THREE.Scene(), one = new THREE.Scene(), c = new THREE.Camera(), ms: THREE.Mesh[] = []
  for (let i = 0; i < N; i++) { const m = new THREE.Mesh(g, mk(head + '\n  ' + (body[i] ?? '') + tail)); m.frustumCulled = false; ms.push(m); all.add(m) }
  const tmp = new THREE.WebGLRenderTarget(res, res, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), nm = new THREE.Mesh(g, mk(NRM, { t: { value: tmp.texture } })); nm.frustumCulled = false; all.add(nm)
  const ready = r.compileAsync(all, c).then(() => {
    const pt = r.getRenderTarget(); for (let i = 0; i < N; i++) { one.children = [ms[i]]; r.setRenderTarget(tmp); r.render(one, c); one.children = [nm]; r.setRenderTarget(rt, i); r.render(one, c) }
    r.setRenderTarget(pt); g.dispose(); tmp.dispose(); for (const m of [...ms, nm]) (m.material as THREE.Material).dispose()
  })
  return { tex: rt.texture, ready }
}
