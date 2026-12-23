import * as THREE from 'three'
import { Engine } from '../render/engine'
import { loadO5 } from '../render/load'
import { WorldView } from '../render/world'
import { THEMES } from '../render/themes'
import { getTrack } from '../../shared/tracks'
import { Track } from '../../shared/track'
import { TRACKS } from '../../shared/types'
const q = new URLSearchParams(location.search), T = +(q.get('t') ?? 0), cv = document.getElementById('c') as HTMLCanvasElement
const e = new Engine(cv, +(q.get('q') ?? 2) as any, { preserve: true }); e.resize(innerWidth, innerHeight, 1); e.blurOn = false
const tr = getTrack(T), w = await loadO5(`/gen/${TRACKS[T].id}.o5`), W = new WorldView(e, w, tr, THEMES[T] ?? THEMES[0]), f = Track.frame()
// vista: s,lat,h,yaw,pitch,fov  o  x,y,z,tx,ty,tz,fov
;(window as any).view = (v: { s?: number; lat?: number; h?: number; yaw?: number; pitch?: number; fov?: number; p?: number[]; t?: number[]; n?: number; time?: number }) => {
  e.cam.fov = v.fov ?? 70
  if (v.p) { e.cam.up.set(0, 1, 0); e.cam.position.fromArray(v.p); e.cam.lookAt(v.t![0], v.t![1], v.t![2]) }
  else { tr.at(v.s ?? 0, f); const la = v.lat ?? 0, h = v.h ?? 2.6; e.cam.position.set(f.px + f.rx * la + f.ux * h, f.py + f.ry * la + f.uy * h, f.pz + f.rz * la + f.uz * h); const y = v.yaw ?? 0, p = v.pitch ?? -0.08, c = Math.cos(y), s = Math.sin(y); const d = new THREE.Vector3(f.fx * c + f.rx * s, f.fy * c + f.ry * s, f.fz * c + f.rz * s).addScaledVector(new THREE.Vector3(f.ux, f.uy, f.uz), Math.tan(p)); e.cam.up.set(f.ux, f.uy, f.uz); e.cam.lookAt(e.cam.position.clone().add(d)) }
  e.shadowFocus.copy(e.cam.position).addScaledVector(e.cam.getWorldDirection(new THREE.Vector3()), v.p ? 30 : 18); e.cut(); if (v.time) e.time = v.time
  for (let i = 0; i < (v.n ?? 2); i++) { W.update(1 / 60, e.cam.position); e.render(1 / 60) }
  return [e.r.info.render.calls, e.r.info.render.triangles]
}
;(window as any).ready = true
