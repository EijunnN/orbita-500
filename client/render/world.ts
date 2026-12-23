import * as THREE from 'three'
import type { Engine } from './engine'
import type { World } from './load'
import type { Track } from '../../shared/track'
import * as M from './mats'
import { makeAtlas } from './atlas'
import { Sky, type SkyDef } from './sky'
import type { Mood } from './engine'
import { s2l } from './shaders'
import { type RuinaCol, RuinaVista } from './ruina'
import { type AtajoCol, AtajosVista, despeja } from './atajos'

const lin = (h: string) => { const f = (i: number) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4 }; return new THREE.Vector3(f(1), f(3), f(5)) }
export interface Theme { mood: Mood; sky: SkyDef; road: string[]; wet: number; water: string[]; pad: string[]; macro: boolean; crowd: string[]
  /** masa interior de lo que se rompe y color de la brasa en los cortes */
  ruina?: RuinaCol; atajo?: AtajoCol
  /** materiales propios de la pista, por nombre de `mat` en el .o5 (pueden sustituir a los comunes) */
  mats?(e: Engine, v: WorldView): Record<string, THREE.Material>
  /** añade objetos animados: v.group.add(...), v.update2.push((t, dt, cam) => ...), v.own(geo, mat) para que se liberen */
  extra?(e: Engine, v: WorldView, w: World): void
}

interface Lod { ma: THREE.InstancedBufferAttribute; ta: THREE.InstancedBufferAttribute; ms: THREE.InstancedMesh[] }
interface Field { n: number; M: Float32Array; T: Float32Array; r: number; lods: Lod[]; sh: Lod | null; L: number[] }
export class WorldView {
  group = new THREE.Group(); sky: Sky
  private insts: { m: THREE.InstancedMesh; near: number; far: number; c: THREE.Vector3; r: number; cast: boolean }[] = []
  private rings: THREE.Mesh[] = []
  private disp: { dispose(): void }[] = []
  boxes: THREE.InstancedMesh | null = null; ruina!: RuinaVista; atajos!: AtajosVista
  cheer = { value: 0 }
  update2: ((t: number, dt: number, cam: THREE.Vector3) => void)[] = []
  own(...d: { dispose(): void }[]) { this.disp.push(...d) }

  constructor(public e: Engine, w: World, public tr: Track, public th: Theme) {
    despeja(w, tr.atajos); e.clearWorld(); e.setMood(th.mood); this.sky = new Sky(e, th.sky); e.skyScene.add(this.sky.group)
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
    for (const k in mats) this.disp.push(mats[k]); for (const k of ['water', 'fall', 'lava', 'colada', 'lejos']) if (mats[k]) mats[k].userData.eterno = true
    const protos = new Map<string, { part: string; geo: THREE.BufferGeometry; mat: string }[]>(), box = new THREE.Box3()
    for (const p of w.parts) {
      this.disp.push(p.geo)
      if (p.name.startsWith('proto:')) { const [, n, sub] = p.name.split(':'); let l = protos.get(n); if (!l) protos.set(n, l = []); l.push({ part: sub ?? '', geo: p.geo, mat: p.mat }); continue }
      const m = new THREE.Mesh(p.geo, mats[p.mat]); m.position.set(p.c[0], p.c[1], p.c[2]); m.scale.setScalar(1 / p.q); m.updateMatrix(); m.matrixAutoUpdate = false; m.name = p.name
      const far1 = p.name.endsWith('~1'); if (far1) { const b = this.group.children.find(o => o.name === p.name.slice(0, -2)) as THREE.Mesh | undefined; if (b) this.pairs.push([b, m]) }
      if (p.mat === 'fall' || p.mat === 'fence') m.renderOrder = 5; if (p.mat === 'decal' || p.mat === 'pad') m.renderOrder = 1
      this.group.add(m); m.updateMatrixWorld(); if (!far1 && ['terrain', 'world', 'road'].includes(p.mat)) { e.addCaster(m, 's', p.mat === 'world' || p.mat === 'terrain', true); box.expandByObject(m) }
    }
    if (!box.isEmpty()) { box.min.y = Math.max(box.min.y, -30); e.worldBox.copy(box) }
    this.instances(w.meta.inst ?? {}, protos, mats)
    if (w.meta.crowd?.length) { if (e.q.tier) this.gente(w.meta.crowd); else this.crowd(w.meta.crowd) }
    if (w.meta.flags?.length) this.flags(w.meta.flags)
    if (w.meta.hoops?.length) this.hoops(w.meta.hoops)
    th.extra?.(e, this, w); e.scene.add(this.group); this.group.updateMatrixWorld(true)
    this.atajos = new AtajosVista(e, this.group, tr, th.atajo ?? { base: '#2A2E3A', luz: '#FFB01F', filo: '#19C6B7' }, (...d) => this.own(...d))
    this.ruina = new RuinaVista(e, this.group, tr, th.ruina ?? { dentro: [.34, .3, .27], brasa: [3., .72, .12] }, (...d) => this.own(...d))
  }
  /** malla completa / simplificada */
  private pairs: [THREE.Mesh, THREE.Mesh][] = []; private sp = new THREE.Sphere()
  private fields: Field[] = []; private tick = 0; private lastC = new THREE.Vector3(1e9, 0, 0); private fr = new THREE.Frustum(); private pv = new THREE.Matrix4()
  private instances(inst: Record<string, number[]>, protos: Map<string, { part: string; geo: THREE.BufferGeometry; mat: string }[]>, mats: Record<string, THREE.Material>) {
    const C = 84, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), dens = this.e.q.foliage, tier = this.e.q.tier
    const put = (a: number[], i: number, M: Float32Array, T: Float32Array, j: number) => { p.set(a[i], a[i + 1], a[i + 2]); q.setFromAxisAngle(up, a[i + 3]); s.setScalar(a[i + 4]); m4.compose(p, q, s).toArray(M, j * 16); const t = a[i + 5], h = (i * 0.37) % 1; T[j * 4] = t * (0.95 + h * 0.12); T[j * 4 + 1] = t; T[j * 4 + 2] = t * (1.04 - h * 0.1); T[j * 4 + 3] = 1 }
    const wrap = (geo: THREE.BufferGeometry, mat: THREE.Material, M: THREE.InstancedBufferAttribute, T: THREE.InstancedBufferAttribute, n: number) => { const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); g.setAttribute('aTint', T); g.boundingSphere = geo.boundingSphere; const im = new THREE.InstancedMesh(g, mat, 0); im.instanceMatrix = M; im.count = n; im.matrixAutoUpdate = false; im.frustumCulled = false; this.disp.push(g); return im }
    for (const n in inst) {
      const a = tier < 2 ? inst[n].slice() : inst[n], pr = protos.get(n); if (!pr) continue
      if (n === 'tuft' || n === 'flower' || pr.every(x => x.mat === 'grass')) { // hierba: por celdas, el shader la recorta por distancia
        const cells = new Map<string, number[]>(); for (let i = 0; i < a.length; i += 6) { if ((i / 6 * 0.618034 % 1) > dens) continue; const k = Math.floor(a[i] / C) + ',' + Math.floor(a[i + 2] / C); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(i) }
        for (const l of cells.values()) { const M = new Float32Array(l.length * 16), T = new Float32Array(l.length * 4), c = new THREE.Vector3(); let r = 0; l.forEach((i, j) => { put(a, i, M, T, j); c.add(p) }); c.divideScalar(l.length); for (const i of l) r = Math.max(r, Math.hypot(a[i] - c.x, a[i + 1] - c.y, a[i + 2] - c.z)); const im1 = new THREE.InstancedBufferAttribute(M, 16), t1 = new THREE.InstancedBufferAttribute(T, 4); for (const d of pr) { const im = wrap(d.geo, mats[d.mat], im1, t1, l.length); im.boundingSphere = new THREE.Sphere(c.clone(), r + 2); im.frustumCulled = true; this.group.add(im); im.updateMatrixWorld(); this.insts.push({ m: im, near: 0, far: tier >= 2 ? 95 : 60, c: c.clone(), r, cast: false }) } }
        continue
      }
      // gama baja: menos ejemplares, repartidos por igual
      const keep = [.5, .85, 1, 1][tier]; if (keep < 1) { const b: number[] = []; for (let i = 0; i < a.length; i += 6) if (((i / 6 + 1) * 0.618034 % 1) < keep) for (let k = 0; k < 6; k++) b.push(a[i + k]); if (b.length) { a.length = 0; for (const x of b) a.push(x) } }
      const N = a.length / 6, M = new Float32Array(N * 16), T = new Float32Array(N * 4); let pr0 = 0; for (const d of pr) pr0 = Math.max(pr0, d.geo.boundingSphere!.radius + d.geo.boundingSphere!.center.length()); for (let i = 0; i < N; i++) put(a, i * 6, M, T, i)
      const lv = (x: string) => /[1-9]$/.test(x) ? +x.slice(-1) : 0, max = Math.max(...pr.map(x => lv(x.part))), f: Field = { n: N, M, T, r: pr0, lods: [], sh: null, L: [] }
      const base = [[20, 60], [30, 85], [42, 120], [62, 170]][tier], k = Math.min(1.6, Math.max(.3, pr0 / 9)); f.L = max >= 1 ? [base[0] * k, max >= 2 ? base[1] * k : 1e9] : [1e9, 1e9]
      for (let l = 0; l <= max; l++) { const ma = new THREE.InstancedBufferAttribute(new Float32Array(N * 16), 16), ta = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); ma.setUsage(THREE.DynamicDrawUsage); ta.setUsage(THREE.DynamicDrawUsage); const ms = pr.filter(d => lv(d.part) === l).map(d => { const im = wrap(d.geo, mats[d.mat], ma, ta, 0); this.group.add(im); return im }); f.lods.push({ ma, ta, ms }) }
      // sombras: cerca con el nivel medio, lejos (una vez) con el más barato
      const sl = tier ? Math.min(1, max) : max, sa = new THREE.InstancedBufferAttribute(new Float32Array(N * 16), 16), st = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); sa.setUsage(THREE.DynamicDrawUsage)
      f.sh = { ma: sa, ta: st, ms: pr.filter(d => lv(d.part) === sl).map(d => { const im = wrap(d.geo, mats[d.mat], sa, st, 0); im.updateMatrixWorld(); this.e.addCaster(im, 'i', true, false); return im }) }
      const fa = new THREE.InstancedBufferAttribute(M, 16), ft = new THREE.InstancedBufferAttribute(T, 4); for (const d of pr.filter(d => lv(d.part) === max)) { const im = wrap(d.geo, mats[d.mat], fa, ft, N); im.updateMatrixWorld(); this.e.addCaster(im, 'i', false, true) }
      this.fields.push(f)
    }
  }
  /** elige nivel de detalle y descarta por cámara instancia a instancia: pocas llamadas y solo lo que se ve */
  private cull(cam: THREE.PerspectiveCamera, focus: THREE.Vector3) {
    const c = cam.position, jump = c.distanceToSquared(this.lastC) > 100 || !this.e.hasPrev; if (!jump && this.tick++ % 2) return; this.lastC.copy(c); cam.updateMatrixWorld(); this.fr.setFromProjectionMatrix(this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const P = this.fr.planes, fade = this.e.q.tier >= 2, sr = this.e.shadowRadius, sd = this.e.sunDir, tiny = [75, 120, 400, 700][this.e.q.tier]
    for (const f of this.fields) {
      const { M, T, lods, L, sh } = f; const cnt = [0, 0, 0]; let sc = 0
      for (let i = 0; i < f.n; i++) {
        const o = i * 16, x = M[o + 12], y = M[o + 13], z = M[o + 14], sy = M[o + 5], r = f.r * sy, dx = x - c.x, dy = y - c.y, dz = z - c.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz)
        // sombra: dentro del cilindro de luz alrededor del foco
        const fx = x - focus.x, fy = y - focus.y, fz = z - focus.z, al = fx * sd.x + fy * sd.y + fz * sd.z; if (fx * fx + fy * fy + fz * fz - al * al < (sr + r) * (sr + r)) { const A = sh!.ma.array as Float32Array; for (let k = 0; k < 16; k++) A[sc * 16 + k] = M[o + k]; sc++ }
        const pad = r + 2 + d * .035; let vis = true; for (let k = 0; k < 4; k++) { const q = P[k], n = q.normal; if (n.x * x + n.y * y + n.z * z + q.constant < -pad) { vis = false; break } } if (!vis || d > r * tiny) continue
        const l = d < L[0] ? 0 : d < L[1] ? 1 : 2; this.push(lods[l], cnt, l, M, T, i, 1)
        if (fade && l < lods.length - 1) { const w = L[l] * .18, e = L[l] - d; if (e < w) { const t = e / w; (lods[l].ta.array as Float32Array)[(cnt[l] - 1) * 4 + 3] = t; this.push(lods[l + 1], cnt, l + 1, M, T, i, -t) } }
      }
      lods.forEach((q, l) => this.flush(q, cnt[l])); this.flush(sh!, sc)
    }
  }
  private push(q: Lod, cnt: number[], l: number, M: Float32Array, T: Float32Array, i: number, fade: number) { const n = cnt[l]; if (n * 16 >= q.ma.array.length) return; cnt[l]++; const A = q.ma.array as Float32Array, B = q.ta.array as Float32Array; for (let k = 0; k < 16; k++) A[n * 16 + k] = M[i * 16 + k]; B[n * 4] = T[i * 4]; B[n * 4 + 1] = T[i * 4 + 1]; B[n * 4 + 2] = T[i * 4 + 2]; B[n * 4 + 3] = fade }
  private flush(q: Lod, n: number) { for (const m of q.ms) { m.count = n; m.visible = n > 0 } if (!n) return; q.ma.clearUpdateRanges(); q.ma.addUpdateRange(0, n * 16); q.ma.needsUpdate = true; q.ta.clearUpdateRanges(); q.ta.addUpdateRange(0, n * 4); q.ta.needsUpdate = true }
  private crowd(a: number[]) {
    // espectador de 40 triángulos: torso, cabeza, brazos y gorra
    const pos: number[] = [], nor: number[] = [], bd: number[] = [], idx: number[] = []
    const bx = (x: number, y: number, z: number, w: number, h: number, d: number, k: number, arm: number, tp = 1) => { const V = [[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1], [-1, 0, -1], [1, 0, -1], [1, 1, -1], [-1, 1, -1]], Fs = [[0, 1, 2, 3, 0, 0, 1], [1, 5, 6, 2, 1, 0, 0], [5, 4, 7, 6, 0, 0, -1], [4, 0, 3, 7, -1, 0, 0], [3, 2, 6, 7, 0, 1, 0]]; for (const f of Fs) { const o = pos.length / 3; for (let i = 0; i < 4; i++) { const v = V[f[i]], t = v[1] ? tp : 1; pos.push(x + v[0] * w / 2 * t, y + v[1] * h, z + v[2] * d / 2 * t); nor.push(f[4], f[5], f[6]); bd.push(arm, k, 0) } idx.push(o, o + 1, o + 2, o, o + 2, o + 3) } }
    bx(0, 0, 0, .4, .68, .27, 0, 0, .8); bx(0, .72, .01, .25, .27, .25, 1, 0, .88); bx(0, .93, .02, .28, .1, .29, 2, 0, .8); bx(-.2, .6, 0, .1, .42, .1, 1, 1); bx(.2, .6, 0, .1, .42, .1, 1, 1); const nNear = idx.length
    // de lejos: tronco y cabeza de dos caras
    { const v0 = pos.length / 3; bx(0, 0, 0, .46, .7, .27, 0, 0, .8); bx(0, .72, .01, .28, .34, .28, 1, 0, .85); idx.splice(nNear); for (const b of [0, 20]) for (const f of [0, 1, 3]) { const o = v0 + b + f * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3) } }
    // los brazos cuelgan de y=.62 hacia arriba y giran en el shader
    const C = 60, cells = new Map<string, number[]>(), dens = this.e.q.crowd
    for (let i = 0; i < a.length; i += 4) { if ((i / 4 * 0.618034 % 1) > dens) continue; const k = Math.floor(a[i] / C) + ',' + Math.floor(a[i + 2] / C); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(i) }
    const pal = ['#F0432A', '#FFB01F', '#12A7A0', '#F7E8CC', '#2B4BD8', '#FF7DA8', '#F4F1EA', '#5B3A8E'].map(lin), mat = this.e.shader(M.CROWD_V, M.CROWD_F, { uPal: { value: pal }, uCheer: this.cheer }); this.disp.push(mat)
    for (const l of cells.values()) {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aBody', new THREE.Float32BufferAttribute(bd, 3)); g.setIndex(idx)
      const ip = new Float32Array(l.length * 4), c = new THREE.Vector3(); l.forEach((i, j) => { for (let k = 0; k < 4; k++) ip[j * 4 + k] = a[i + k]; c.add(new THREE.Vector3(a[i], a[i + 1], a[i + 2])) }); c.divideScalar(l.length); let r = 0; for (const i of l) r = Math.max(r, Math.hypot(a[i] - c.x, a[i + 1] - c.y, a[i + 2] - c.z))
      g.setAttribute('iPos', new THREE.InstancedBufferAttribute(ip, 4)); g.instanceCount = l.length; g.boundingSphere = new THREE.Sphere(c, r + 2); const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; this.group.add(m); this.disp.push(g); g.setDrawRange(0, nNear); this.crowds.push({ g, c, r, n: nNear, t: idx.length })
    }
  }
  private crowds: { g: THREE.BufferGeometry; c: THREE.Vector3; r: number; n: number; t: number }[] = []
  /** Público de gama media y alta: tres mallas (123, 48 y 4 triángulos) y cada persona elige la suya por distancia; el cambio se funde por tramado */
  private gn: { A: Float32Array; n: number; R: number[]; g: THREE.InstancedBufferGeometry[]; ip: THREE.InstancedBufferAttribute[]; m: THREE.Mesh[]; tick: number; last: THREE.Vector3 } | null = null
  private gente(a: number[]) {
    const tier = this.e.q.tier, dens = this.e.q.crowd, geos = [0, 1, 2].map(lv => {
      const pos: number[] = [], nor: number[] = [], bd: number[] = [], idx: number[] = []
      // barrido de anillos elípticos alrededor de Y; radio 0 = punta. k = pieza, y = parámetro, s = lado
      const loft = (cx: number, cz: number, seg: number, R: [number, number, number][], k: number, pr: number, s: number, ph = 0) => { const o = pos.length / 3; R.forEach(([y, rx, rz], i) => { const p = R[Math.max(0, i - 1)], q = R[Math.min(R.length - 1, i + 1)], sl = Math.atan2(p[1] - q[1], q[0] - p[0]); for (let j = 0; j < seg; j++) { const t = ph + j / seg * Math.PI * 2, c = Math.cos(t), z = Math.sin(t); pos.push(cx + c * rx, y, cz + z * rz); const pt = rx < 1e-3 ? 0 : Math.cos(sl), nx = c * pt * rz, nz = z * pt * rx, ny = rx < 1e-3 ? Math.sign(sl) : Math.sin(sl) * Math.max(rx, rz), l = Math.hypot(nx, ny, nz) || 1; nor.push(nx / l, ny / l, nz / l); bd.push(k, pr, s) } }); for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < seg; j++) { const a0 = o + i * seg + j, b0 = o + i * seg + (j + 1) % seg, c0 = a0 + seg, d0 = b0 + seg; if (R[i][1] > 1e-3) idx.push(a0, c0, b0); if (R[i + 1][1] > 1e-3) idx.push(b0, c0, d0) } }
      const quad = (P: number[][], n: number[], k: number, pr: number, s: number) => { const o = pos.length / 3; for (const p of P) { pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); bd.push(k, pr, s) } idx.push(o, o + 1, o + 2, o, o + 2, o + 3) }
      if (lv === 0) {
        loft(0, 0, 6, [[0, .16, .135], [.25, .185, .15]], 0, 0, 0); loft(0, 0, 6, [[.24, .19, .152], [.52, .222, .145], [.655, .165, .11], [.76, 0, 0]], 0, 1, 0)
        loft(0, .01, 7, [[.695, .085, .085], [.825, .158, .155], [.945, .122, .122], [1, 0, 0]], 2, 0, 0, Math.PI / 2 - Math.PI / 7)
        for (const s of [-1, 1]) { loft(s * .2, 0, 3, [[.375, .05, .05], [.64, .066, .066]], 1, 0, s, .5); loft(s * .2, 0, 3, [[.2, .04, .04], [.385, .05, .05]], 1, 1, s, .5); loft(s * .2, 0, 3, [[.095, 0, 0], [.135, .06, .055], [.21, .044, .044]], 1, 2, s, .5); loft(s * .075, 0, 2, [[.95, .024, .01], [1.17, 0, 0]], 3, 0, s) }
      } else if (lv === 1) {
        loft(0, 0, 4, [[0, .19, .16], [.25, .215, .175]], 0, 0, 0, Math.PI / 4); loft(0, 0, 4, [[.24, .22, .18], [.57, .25, .165], [.74, 0, 0]], 0, 1, 0, Math.PI / 4)
        loft(0, .01, 5, [[.69, 0, 0], [.79, .15, .15], [.93, .14, .14], [1, 0, 0]], 2, 0, 0, Math.PI / 2 - Math.PI / 5)
        for (const s of [-1, 1]) { const x = s * .2, w = .058; quad([[x - w, .37, 0], [x + w, .37, 0], [x + w, .64, 0], [x - w, .64, 0]], [0, .3, .95], 1, 0, s); quad([[x - w, .11, 0], [x + w, .11, 0], [x + w, .39, 0], [x - w, .39, 0]], [0, .3, .95], 1, 2, s) }
      } else { // lejos: tronco y cabeza planos que miran a la cámara (6 píxeles de alto)
        quad([[-.21, 0, 0], [.21, 0, 0], [.2, .69, 0], [-.2, .69, 0]], [0, .25, .97], 0, 1, 0); quad([[-.125, .69, .01], [.125, .69, .01], [.13, 1, .01], [-.13, 1, .01]], [0, .25, .97], 2, 1, 0)
      }
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aBody', new THREE.Float32BufferAttribute(bd, 3)); g.setIndex(idx); return g
    })
    // algunos asientos vacíos: sueltos y en huecos
    const hs = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }, L: number[] = []; for (let i = 0; i < a.length; i += 4) { if ((i / 4 * 0.618034 % 1) > dens) continue; const u = hs(a[i], a[i + 2]), b = hs(Math.floor(a[i] / 2.4), Math.floor(a[i + 2] / 2.4)); if (u < .04 || (b < .05 && u < .75)) continue; L.push(a[i], a[i + 1], a[i + 2], a[i + 3]) }
    const A = new Float32Array(L), n = A.length / 4, R = [[0, 0], [15, 40], [25, 62], [34, 85]][tier], pal = ['#F0432A', '#FFB01F', '#12A7A0', '#F7E8CC', '#2B4BD8', '#FF7DA8', '#F4F1EA', '#5B3A8E'].map(lin), bs = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0; i < n; i++) bs.expandByPoint(v.fromArray(A, i * 4)); const sp = bs.getBoundingSphere(new THREE.Sphere()); sp.radius += 2
    const lod = [[-2, -1, R[0] * .82, R[0]], [R[0] * .82, R[0], R[1] * .85, R[1]], [R[1] * .85, R[1], 1e6, 2e6]], ip = geos.map(() => { const q = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); q.setUsage(THREE.DynamicDrawUsage); return q })
    const m = geos.map((g, i) => { g.setAttribute('iPos', ip[i]); g.instanceCount = 0; g.boundingSphere = sp; const mat = this.e.shader(M.GENTE_V, M.GENTE_F, { uPal: { value: pal }, uCheer: this.cheer, uLod: { value: new THREE.Vector4(...lod[i]) } }, { side: i === 1 ? THREE.DoubleSide : THREE.FrontSide }), o = new THREE.Mesh(g, mat); o.name = 'publico'; o.matrixAutoUpdate = false; o.frustumCulled = false; this.group.add(o); this.disp.push(g, mat); return o })
    this.gn = { A, n, R, g: geos, ip, m, tick: 0, last: new THREE.Vector3(1e9, 0, 0) }
  }
  private repartir(cam: THREE.PerspectiveCamera) {
    const q = this.gn!, c = cam.position; if (c.distanceToSquared(q.last) < 100 && this.e.hasPrev && q.tick++ % 2) return; q.last.copy(c); cam.updateMatrixWorld(); this.fr.setFromProjectionMatrix(this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const P = this.fr.planes, { A, R } = q, B = q.ip.map(x => x.array as Float32Array), k = [0, 0, 0], a0 = R[0] * .82 - 3, a1 = R[0] + 3, b0 = R[1] * .85 - 3, b1 = R[1] + 3
    const pon = (l: number, i: number) => { const D = B[l], o = k[l]++ * 4; D[o] = A[i]; D[o + 1] = A[i + 1]; D[o + 2] = A[i + 2]; D[o + 3] = A[i + 3] }
    for (let i = 0; i < A.length; i += 4) { const x = A[i], y = A[i + 1] + .6, z = A[i + 2], d = Math.hypot(x - c.x, y - c.y, z - c.z), pad = -1.4 - d * .035; let vis = true; for (let p = 0; p < 4; p++) { const h = P[p], u = h.normal; if (u.x * x + u.y * y + u.z * z + h.constant < pad) { vis = false; break } } if (!vis) continue; if (d < a1) pon(0, i); if (d > a0 && d < b1) pon(1, i); if (d > b0) pon(2, i) }
    for (let l = 0; l < 3; l++) { q.g[l].instanceCount = k[l]; q.m[l].visible = k[l] > 0; if (k[l]) { q.ip[l].clearUpdateRanges(); q.ip[l].addUpdateRange(0, k[l] * 4); q.ip[l].needsUpdate = true } }
  }
  private flags(f: any[][]) {
    const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1, 12, 4) as any); (g.attributes.uv as THREE.BufferAttribute); const n = f.length, ip = new Float32Array(n * 4), ic = new Float32Array(n * 3)
    f.forEach((x, i) => { ip.set([x[0], x[1], x[2], 1], i * 4); const c = x[3] as string; ic.set([parseInt(c.slice(1, 3), 16) / 255, parseInt(c.slice(3, 5), 16) / 255, parseInt(c.slice(5, 7), 16) / 255], i * 3) })
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(ip, 4)); g.setAttribute('iCol', new THREE.InstancedBufferAttribute(ic, 3)); g.instanceCount = n; const m = new THREE.Mesh(g, this.e.shader(M.FLAG_V, M.FLAG_F, {}, { side: THREE.DoubleSide })); m.frustumCulled = false; this.group.add(m); this.disp.push(g, m.material as THREE.Material)
  }
  private hoops(h: number[]) {
    const mat = this.e.shader(`out vec3 vP,vN;out vec2 vA;uniform float uTime;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vA=position.xy;gl_Position=projectionMatrix*viewMatrix*w;}`, `in vec3 vP,vN;in vec2 vA;layout(location=0) out vec4 o;uniform float uTime;uniform vec3 uCam,uPC[2];${s2l}void main(){float s=step(.5,fract(atan(vA.y,vA.x)*6./3.14159-uTime*.9));vec3 V=normalize(uCam-vP);float f=pow(1.-abs(dot(V,normalize(vN))),2.);vec3 c=mix(uPC[0],uPC[1],s)*(1.7+1.8*f);o=vec4(c,1.);}`, { uPC: { value: this.th.pad.map(lin) } }); this.disp.push(mat)
    const v = new THREE.Vector3(); for (let i = 0; i < h.length; i += 7) { const g = new THREE.TorusGeometry(h[i + 6], 0.3, 10, 72), m = new THREE.Mesh(g, mat); m.position.set(h[i], h[i + 1], h[i + 2]); v.set(h[i] + h[i + 3], h[i + 1] + h[i + 4], h[i + 2] + h[i + 5]); m.lookAt(v); this.group.add(m); this.rings.push(m); this.disp.push(g) }
  }
  /** reloj de carrera: los obstáculos se dibujan donde golpean */
  raceT?: number
  update(dt: number, cam: THREE.Vector3) {
    for (const i of this.insts) i.m.visible = i.c.distanceTo(cam) - i.r < i.far
    this.cull(this.e.cam, this.e.shadowFocus)
    const D = [45, 60, 85, 130][this.e.q.tier]; for (const [a, b] of this.pairs) { this.sp.copy(a.geometry.boundingSphere!).applyMatrix4(a.matrixWorld); const far = this.sp.center.distanceTo(cam) - this.sp.radius > D; a.visible = !far; b.visible = far }
    if (this.gn) this.repartir(this.e.cam); for (const k of this.crowds) { const far = k.c.distanceTo(cam) - k.r > 30; if (far) k.g.setDrawRange(k.n, k.t - k.n); else k.g.setDrawRange(0, k.n) }
    for (let i = 0; i < this.rings.length; i++) this.rings[i].rotateZ(dt * (i % 2 ? 0.35 : -0.35))
    this.ruina.update(this.raceT ?? 0, dt); this.atajos.update(this.ruina.ru, dt); this.sky.update(dt); for (const f of this.update2) f(this.e.time, dt, cam)
  }
  dispose() { this.e.scene.remove(this.group); this.e.skyScene.remove(this.sky.group); this.sky.dispose(); for (const d of this.disp) d.dispose(); for (const i of this.insts) i.m.dispose(); this.e.clearWorld() }
}
