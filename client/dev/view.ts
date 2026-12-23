import * as THREE from 'three'
import { Engine } from '../render/engine'
import { loadO5 } from '../render/load'
import { WorldView } from '../render/world'
import { THEMES } from '../render/themes'
import { getTrack } from '../../shared/tracks'
import { Track } from '../../shared/track'
import { TRACKS } from '../../shared/types'
import { golpe } from '../../shared/ruina'
import { Atajo } from '../../shared/atajo'
import { despeja } from '../render/atajos'
const q = new URLSearchParams(location.search), T = +(q.get('t') ?? 0), cv = document.getElementById('c') as HTMLCanvasElement
const e = new Engine(cv, +(q.get('q') ?? 2) as any, { preserve: true }); e.resize(innerWidth, innerHeight, 1); e.blurOn = false
const tr = getTrack(T); if (q.has('sin')) tr.atajos = []; const w = await loadO5(`/gen/${TRACKS[T].id}.o5`), W = new WorldView(e, w, tr, THEMES[T] ?? THEMES[0]), f = Track.frame()
// vista: s,lat,h,yaw,pitch,fov  o  x,y,z,tx,ty,tz,fov
;(window as any).view = (v: { s?: number; lat?: number; h?: number; yaw?: number; pitch?: number; fov?: number; p?: number[]; t?: number[]; n?: number; time?: number; g?: number[][]; rt?: number; a?: number }) => {
  // golpes: [s, lateral, alto, radio, fuerza, segundo, tipo]; rt = reloj de carrera en el que se mira
  if (v.g) { W.ruina.reset(); for (const [s, la, h, r, p, t = 0, k = 0, d = 14] of v.g) { const q = tr.point(s, la, h); W.raceT = t; W.ruina.update(t, 0); W.ruina.golpe(golpe(q.x, q.y, q.z, r, p, t, { k, d, m: p < 1 ? .95 : 9 })) } for (let i = 0; i < 40; i++) W.ruina.update(v.rt ?? 0, 0) }
  if (v.rt !== undefined) W.raceT = v.rt
  e.cam.fov = v.fov ?? 70
  if (v.p) { e.cam.up.set(0, 1, 0); e.cam.position.fromArray(v.p); e.cam.lookAt(v.t![0], v.t![1], v.t![2]) }
  else { (v.a === undefined ? tr : tr.atajos[v.a]).at(v.s ?? 0, f); const la = v.lat ?? 0, h = v.h ?? 2.6; e.cam.position.set(f.px + f.rx * la + f.ux * h, f.py + f.ry * la + f.uy * h, f.pz + f.rz * la + f.uz * h); const y = v.yaw ?? 0, p = v.pitch ?? -0.08, c = Math.cos(y), s = Math.sin(y); const d = new THREE.Vector3(f.fx * c + f.rx * s, f.fy * c + f.ry * s, f.fz * c + f.rz * s).addScaledVector(new THREE.Vector3(f.ux, f.uy, f.uz), Math.tan(p)); e.cam.up.set(f.ux, f.uy, f.uz); e.cam.lookAt(e.cam.position.clone().add(d)) }
  e.shadowFocus.copy(e.cam.position).addScaledVector(e.cam.getWorldDirection(new THREE.Vector3()), v.p ? 30 : 18); e.cut(); if (v.time) e.time = v.time
  for (let i = 0; i < (v.n ?? 2); i++) { W.update(1 / 60, e.cam.position); e.render(1 / 60) }
  return [e.r.info.render.calls, e.r.info.render.triangles]
}
/** qué malla hay delante de la cámara en una vista */
;(window as any).delante = (v: any) => { (window as any).view(v); const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(...((v.px ?? [0, 0]) as [number, number])), e.cam); const o: any[] = []; W.group.traverse((m: any) => { if (m.isMesh && !m.geometry.isInstancedBufferGeometry && m.visible) { const h: any[] = []; try { m.raycast(r, h) } catch {} for (const x of h.slice(0, 2)) o.push([m.name || m.geometry.uuid.slice(0, 4), m.isInstancedMesh ? 'inst' : '', +x.distance.toFixed(1)]) } }); return o.sort((a, b) => a[2] - b[2]).slice(0, 4) }
/** estorbos de un atajo todavía sin poner: para elegir por dónde pasa */
;(window as any).prueba = (defs: any[]) => defs.map(d => { try { const a = new Atajo(tr, d, 0), o = despeja(w, [a], true); return { ...d, len: Math.round(a.length), area: Math.round(o.area), inst: o.inst, por: Object.fromEntries(Object.entries(o.por).map(([k, v]) => [k, Math.round(v)])) } } catch (x) { return String(x) } })
await Promise.all([e.ready, W.sky.ready]);(window as any).ready = true
/** desglose de triángulos visibles por malla en la vista actual */
;(window as any).stats = (s: number) => { (window as any).view({ s }); const out: Record<string, [number, number]> = {}, fr2 = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(e.cam.projectionMatrix, e.cam.matrixWorldInverse)); const sp = new THREE.Sphere()
  e.scene.traverse((o: any) => { if (!o.isMesh || !o.visible) return; const bs = o.boundingSphere ?? o.geometry.boundingSphere; if (o.frustumCulled && bs) { sp.copy(bs); if (!o.isInstancedMesh || true) sp.applyMatrix4(o.matrixWorld); if (!fr2.intersectsSphere(sp)) return } const n = (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : o.geometry.instanceCount > 0 && isFinite(o.geometry.instanceCount) ? o.geometry.instanceCount : 1), k = o.name.replace(/[-:_.]?\d.*$/, '') || o.material?.name || (o.isInstancedMesh ? 'inst ' + (o.geometry.index.count / 3) : 'otro'); const r = out[k] ??= [0, 0]; r[0]++; r[1] += Math.round(n) }); return { calls: e.r.info.render.calls, tris: e.r.info.render.triangles, near: e.casters.length, out } }
