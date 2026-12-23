import * as THREE from 'three'
import { Engine } from '../render/engine'
import { Sky } from '../render/sky'
import { THEMES } from '../render/themes'
import { makeRacer, type Racer } from '../render/racer'
import { paintColors } from '../ui/paints'
const q = new URLSearchParams(location.search), cv = document.getElementById('c') as HTMLCanvasElement
const e = new Engine(cv, +(q.get('q') ?? 2) as any, { preserve: true }); e.resize(innerWidth, innerHeight, 1); e.blurOn = false
const T = THEMES[0]; e.setMood({ ...T.mood, sun: [-.5, .6, .62] }); const sky = new Sky(e, T.sky); (window as any).sky = sky
const g = new THREE.Mesh(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2), e.mat()); { const n = g.geometry.attributes.position.count; g.geometry.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(n * 4).map((_, i) => [120, 116, 128, 255][i % 4]), 4, true)); g.geometry.setAttribute('aMat', new THREE.BufferAttribute(new Uint8Array(n * 4).map((_, i) => [200, 0, 0, 13][i % 4]), 4, true)) } e.scene.add(g)
let R: Racer[] = []
;(window as any).view = async (v: any) => {
  if (v.set) { for (const r of R) r.dispose(); R = []; for (const [i, s] of v.set.entries()) { const r = await makeRacer(e, { char: s.c, kart: s.k, paint: s.p ?? 0 }, paintColors(s.c, s.p ?? 0), { lod: s.lod ?? 0 }); r.root.position.set((i - (v.set.length - 1) / 2) * -(v.gap ?? 2.4), 0, 0); R.push(r) } }
  for (const r of R) { r.pose = v.pose ?? 'menu'; Object.assign(r.st, { speed: 0, steer: 0, drift: 0, driftYaw: 0, boost: 0, trick: 0, spinT: 0, ground: true }, v.st ?? {}) }
  const a = v.a ?? .6, d = v.d ?? 4, h = v.h ?? 1.6, t = v.t ?? [0, .75, 0]; e.cam.fov = v.fov ?? 35; e.cam.position.set(t[0] + Math.sin(a) * d, h, t[2] + Math.cos(a) * d); e.cam.lookAt(t[0], t[1], t[2]); e.shadowFocus.set(0, 0, 0); e.shadowRadius = 9
  e.cut(); for (let i = 0; i < (v.n ?? 40); i++) { for (const r of R) r.update(1 / 60); if (i > (v.n ?? 40) - 3) e.render(1 / 60) }
  return [e.r.info.render.calls, e.r.info.render.triangles]
}
await Promise.all([e.ready, sky.ready]);(window as any).ready = true
