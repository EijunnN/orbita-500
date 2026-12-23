import * as THREE from 'three'
import type { Engine } from './engine'
import type { World } from './load'
import type { Track } from '../../shared/track'
import * as M from './mats'
import { makeAtlas } from './atlas'
import { Sky, type SkyDef } from './sky'
import type { Mood } from './engine'
import { s2l } from './shaders'

const lin = (h: string) => { const f = (i: number) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4 }; return new THREE.Vector3(f(1), f(3), f(5)) }
export interface Theme { mood: Mood; sky: SkyDef; road: string[]; wet: number; water: string[]; pad: string[]; macro: boolean; crowd: string[]
  /** materiales propios de la pista, por nombre de `mat` en el .o5 (pueden sustituir a los comunes) */
  mats?(e: Engine, v: WorldView): Record<string, THREE.Material>
  /** añade objetos animados: v.group.add(...), v.update2.push((t, dt, cam) => ...), v.own(geo, mat) para que se liberen */
  extra?(e: Engine, v: WorldView, w: World): void
}

export class WorldView {
  group = new THREE.Group(); sky: Sky
  private insts: { m: THREE.InstancedMesh; near: number; far: number; c: THREE.Vector3; r: number; cast: boolean }[] = []
  private rings: THREE.Mesh[] = []
  private disp: { dispose(): void }[] = []
  boxes: THREE.InstancedMesh | null = null
  cheer = { value: 0 }
  update2: ((t: number, dt: number, cam: THREE.Vector3) => void)[] = []
  own(...d: { dispose(): void }[]) { this.disp.push(...d) }

  constructor(public e: Engine, w: World, public tr: Track, public th: Theme) {
    e.clearWorld(); e.setMood(th.mood); this.sky = new Sky(e, th.sky); e.skyScene.add(this.sky.group)
    const at = makeAtlas(e.q.anis); this.disp.push(at)
    const rc = { uRC: { value: th.road.map(lin) }, uLen: { value: tr.length }, uWet: { value: th.wet } }, wc = { uWC: { value: th.water.map(lin) }, uFlow: { value: new THREE.Vector2(1, 0) } }
    if (w.meta.pA && w.meta.lakeC) wc.uFlow.value.set(w.meta.pA[0] - w.meta.lakeC[0], w.meta.pA[2] - w.meta.lakeC[1]).normalize()
    const mats: Record<string, THREE.Material> = {
      terrain: e.mat({ macro: th.macro }), world: e.mat(), inst: e.mat({ inst: true }), leaf: e.mat({ inst: true, wind: true, leaf: true, double: true }),
      road: e.shader(M.ROAD_V, M.ROAD_F, rc), water: e.shader(M.WATER_V, M.WATER_F, wc), fall: e.shader(M.FALL_V, M.FALL_F, wc, { transparent: true, depthWrite: false, side: THREE.DoubleSide }),
      fence: e.shader(M.FENCE_V, M.FENCE_F, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide }), decal: e.shader(M.DECAL_V, M.DECAL_F, { uAtlas: { value: at } }, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      pad: e.shader(M.PAD_V, M.PAD_F, { uPC: { value: th.pad.map(lin) } }, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), grass: e.shader(M.GRASS_V, M.GRASS_F, { uGR: { value: e.q.tier >= 2 ? 95 : 60 } }, { side: THREE.DoubleSide }),
    }
    if (th.mats) Object.assign(mats, th.mats(e, this))
    for (const k in mats) this.disp.push(mats[k])
    const protos = new Map<string, { part: string; geo: THREE.BufferGeometry; mat: string }[]>(), box = new THREE.Box3()
    for (const p of w.parts) {
      this.disp.push(p.geo)
      if (p.name.startsWith('proto:')) { const [, n, sub] = p.name.split(':'); let l = protos.get(n); if (!l) protos.set(n, l = []); l.push({ part: sub ?? '', geo: p.geo, mat: p.mat }); continue }
      const m = new THREE.Mesh(p.geo, mats[p.mat]); m.position.set(p.c[0], p.c[1], p.c[2]); m.scale.setScalar(1 / p.q); m.updateMatrix(); m.matrixAutoUpdate = false; m.name = p.name
      if (p.mat === 'fall' || p.mat === 'fence') m.renderOrder = 5; if (p.mat === 'decal' || p.mat === 'pad') m.renderOrder = 1
      this.group.add(m); m.updateMatrixWorld(); if (['terrain', 'world', 'road'].includes(p.mat)) { e.addCaster(m, 's', p.mat === 'world' || p.mat === 'terrain', true); box.expandByObject(m) }
    }
    if (!box.isEmpty()) { box.min.y = Math.max(box.min.y, -30); e.worldBox.copy(box) }
    this.instances(w.meta.inst ?? {}, protos, mats)
    if (w.meta.crowd?.length) this.crowd(w.meta.crowd)
    if (w.meta.flags?.length) this.flags(w.meta.flags)
    if (w.meta.hoops?.length) this.hoops(w.meta.hoops)
    th.extra?.(e, this, w); e.scene.add(this.group)
  }
  private instances(inst: Record<string, number[]>, protos: Map<string, { part: string; geo: THREE.BufferGeometry; mat: string }[]>, mats: Record<string, THREE.Material>) {
    const C = 84, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), dens = this.e.q.foliage
    for (const n in inst) {
      const a = inst[n], pr = protos.get(n); if (!pr) continue; const cells = new Map<string, number[]>(), sm = n === 'tuft' || n === 'flower'
      for (let i = 0; i < a.length; i += 6) { if (sm && (i / 6 * 0.618034 % 1) > dens) continue; const k = Math.floor(a[i] / C) + ',' + Math.floor(a[i + 2] / C); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(i) }
      const hasLod = pr.some(x => x.part.endsWith('1'))
      for (const l of cells.values()) for (const d of pr) {
        const lod1 = d.part.endsWith('1'), im = new THREE.InstancedMesh(d.geo, mats[d.mat], l.length), tint = new Float32Array(l.length * 4), c = new THREE.Vector3(); let r = 0
        l.forEach((i, j) => { p.set(a[i], a[i + 1], a[i + 2]); q.setFromAxisAngle(up, a[i + 3]); s.setScalar(a[i + 4]); im.setMatrixAt(j, m4.compose(p, q, s)); const t = a[i + 5], h = (i * 0.37) % 1; tint[j * 4] = t * (0.95 + h * 0.12); tint[j * 4 + 1] = t; tint[j * 4 + 2] = t * (1.04 - h * 0.1); tint[j * 4 + 3] = 1; c.add(p) })
        c.divideScalar(l.length); for (const i of l) r = Math.max(r, Math.hypot(a[i] - c.x, a[i + 1] - c.y, a[i + 2] - c.z)); r += (d.geo.boundingSphere!.radius + d.geo.boundingSphere!.center.length()) * 1.5
        // atributo por instancia: hay que clonar la geometría de forma superficial
        const g = new THREE.BufferGeometry(); for (const k in d.geo.attributes) g.setAttribute(k, d.geo.attributes[k]); g.setIndex(d.geo.index); g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 4)); g.boundingSphere = new THREE.Sphere(c.clone(), r); im.geometry = g
        im.boundingSphere = new THREE.Sphere(c.clone(), r); im.frustumCulled = true; im.matrixAutoUpdate = false; this.group.add(im); im.updateMatrixWorld(); this.disp.push(g)
        const L = [70, 95, 130, 170][this.e.q.tier]; const cast = !sm && !lod1; this.insts.push({ m: im, near: hasLod && lod1 ? L : 0, far: sm ? (this.e.q.tier >= 2 ? 95 : 60) : hasLod && !lod1 ? L : 1e9, c: c.clone(), r, cast })
        if (!sm) { this.e.addCaster(im, 'i', cast, lod1 || !hasLod) }
      }
    }
  }
  private crowd(a: number[]) {
    // espectador de 40 triángulos: torso, cabeza, brazos y gorra
    const pos: number[] = [], nor: number[] = [], bd: number[] = [], idx: number[] = []
    const bx = (x: number, y: number, z: number, w: number, h: number, d: number, k: number, arm: number, tp = 1) => { const V = [[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1], [-1, 0, -1], [1, 0, -1], [1, 1, -1], [-1, 1, -1]], Fs = [[0, 1, 2, 3, 0, 0, 1], [1, 5, 6, 2, 1, 0, 0], [5, 4, 7, 6, 0, 0, -1], [4, 0, 3, 7, -1, 0, 0], [3, 2, 6, 7, 0, 1, 0]]; for (const f of Fs) { const o = pos.length / 3; for (let i = 0; i < 4; i++) { const v = V[f[i]], t = v[1] ? tp : 1; pos.push(x + v[0] * w / 2 * t, y + v[1] * h, z + v[2] * d / 2 * t); nor.push(f[4], f[5], f[6]); bd.push(arm, k, 0) } idx.push(o, o + 1, o + 2, o, o + 2, o + 3) } }
    bx(0, 0, 0, .4, .68, .27, 0, 0, .8); bx(0, .72, .01, .25, .27, .25, 1, 0, .88); bx(0, .93, .02, .28, .1, .29, 2, 0, .8); bx(-.2, .6, 0, .1, .42, .1, 1, 1); bx(.2, .6, 0, .1, .42, .1, 1, 1)
    // los brazos cuelgan de y=.62 hacia arriba y giran en el shader
    const C = 60, cells = new Map<string, number[]>(), dens = this.e.q.crowd
    for (let i = 0; i < a.length; i += 4) { if ((i / 4 * 0.618034 % 1) > dens) continue; const k = Math.floor(a[i] / C) + ',' + Math.floor(a[i + 2] / C); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(i) }
    const pal = ['#F0432A', '#FFB01F', '#12A7A0', '#F7E8CC', '#2B4BD8', '#FF7DA8', '#F4F1EA', '#5B3A8E'].map(lin), mat = this.e.shader(M.CROWD_V, M.CROWD_F, { uPal: { value: pal }, uCheer: this.cheer }); this.disp.push(mat)
    for (const l of cells.values()) {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aBody', new THREE.Float32BufferAttribute(bd, 3)); g.setIndex(idx)
      const ip = new Float32Array(l.length * 4), c = new THREE.Vector3(); l.forEach((i, j) => { for (let k = 0; k < 4; k++) ip[j * 4 + k] = a[i + k]; c.add(new THREE.Vector3(a[i], a[i + 1], a[i + 2])) }); c.divideScalar(l.length); let r = 0; for (const i of l) r = Math.max(r, Math.hypot(a[i] - c.x, a[i + 1] - c.y, a[i + 2] - c.z))
      g.setAttribute('iPos', new THREE.InstancedBufferAttribute(ip, 4)); g.instanceCount = l.length; g.boundingSphere = new THREE.Sphere(c, r + 2); const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; this.group.add(m); this.disp.push(g)
    }
  }
  private flags(f: any[][]) {
    const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1, 12, 4) as any); (g.attributes.uv as THREE.BufferAttribute); const n = f.length, ip = new Float32Array(n * 4), ic = new Float32Array(n * 3)
    f.forEach((x, i) => { ip.set([x[0], x[1], x[2], 1], i * 4); const c = x[3] as string; ic.set([parseInt(c.slice(1, 3), 16) / 255, parseInt(c.slice(3, 5), 16) / 255, parseInt(c.slice(5, 7), 16) / 255], i * 3) })
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(ip, 4)); g.setAttribute('iCol', new THREE.InstancedBufferAttribute(ic, 3)); g.instanceCount = n; const m = new THREE.Mesh(g, this.e.shader(M.FLAG_V, M.FLAG_F, {}, { side: THREE.DoubleSide })); m.frustumCulled = false; this.group.add(m); this.disp.push(g, m.material as THREE.Material)
  }
  private hoops(h: number[]) {
    const mat = this.e.shader(`out vec3 vP,vN;out float vA;uniform float uTime;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vA=atan(position.y,position.x);gl_Position=projectionMatrix*viewMatrix*w;}`, `in vec3 vP,vN;in float vA;layout(location=0) out vec4 o;uniform float uTime;uniform vec3 uCam,uPC[2];${s2l}void main(){float s=step(.5,fract(vA*6./3.14159-uTime*.9));vec3 V=normalize(uCam-vP);float f=pow(1.-abs(dot(V,normalize(vN))),2.);vec3 c=mix(uPC[0],uPC[1],s)*(1.7+1.8*f);o=vec4(c,1.);}`, { uPC: { value: this.th.pad.map(lin) } }); this.disp.push(mat)
    const v = new THREE.Vector3(); for (let i = 0; i < h.length; i += 7) { const g = new THREE.TorusGeometry(h[i + 6], 0.3, 10, 72), m = new THREE.Mesh(g, mat); m.position.set(h[i], h[i + 1], h[i + 2]); v.set(h[i] + h[i + 3], h[i + 1] + h[i + 4], h[i + 2] + h[i + 5]); m.lookAt(v); this.group.add(m); this.rings.push(m); this.disp.push(g) }
  }
  update(dt: number, cam: THREE.Vector3) {
    for (const i of this.insts) { const d = i.c.distanceTo(cam) - 42; const v = d >= i.near - 42 * 0 && d < i.far; i.m.visible = i.near > 0 ? d >= i.near : d < i.far; void v }
    for (let i = 0; i < this.rings.length; i++) this.rings[i].rotateZ(dt * (i % 2 ? 0.35 : -0.35))
    this.sky.update(dt); for (const f of this.update2) f(this.e.time, dt, cam)
  }
  dispose() { this.e.scene.remove(this.group); this.e.skyScene.remove(this.sky.group); this.sky.dispose(); for (const d of this.disp) d.dispose(); for (const i of this.insts) i.m.dispose(); this.e.clearWorld() }
}
