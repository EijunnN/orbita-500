import * as THREE from 'three'
import { BLUR_F, FXAA_F, DEPTH_F, DEPTH_V, DOWN_F, FINAL_F, FS_V, UP_F, WORLD_F, WORLD_V } from './shaders'
import { DET_NORM, DET_SCALE, makeDetail } from './textures'

export type Tier = 0 | 1 | 2 | 3
export interface Quality { tier: Tier; maxPx: number; msaa: number; shadow: number; shFar: number; blur: number; bloom: number; det: number; particles: number; foliage: number; crowd: number; sky: number; anis: number; dyn: boolean; aa: boolean }
export const QUALITY: Quality[] = [
  { tier: 0, maxPx: 0.75e6, msaa: 0, shadow: 768, shFar: 1024, blur: 0, bloom: 4, det: 1, particles: 0.45, foliage: 0.4, crowd: 0.25, sky: 512, anis: 2, dyn: true, aa: true },
  { tier: 1, maxPx: 1.3e6, msaa: 4, shadow: 1024, shFar: 2048, blur: 0, bloom: 5, det: 1, particles: 0.7, foliage: 0.65, crowd: 0.5, sky: 1024, anis: 4, dyn: true, aa: true },
  { tier: 2, maxPx: 2.2e6, msaa: 4, shadow: 2048, shFar: 4096, blur: 8, bloom: 6, det: 2, particles: 1, foliage: 1, crowd: 1, sky: 1024, anis: 8, dyn: true, aa: true },
  { tier: 3, maxPx: 3.8e6, msaa: 4, shadow: 3072, shFar: 4096, blur: 12, bloom: 6, det: 2, particles: 1.25, foliage: 1, crowd: 1, sky: 2048, anis: 16, dyn: true, aa: true },
]
export interface Mood {
  sun: [number, number, number]; sunCol: [number, number, number]; ambUp: [number, number, number]; ambHor: [number, number, number]; ambDn: [number, number, number]
  fog: [number, number, number]; fogSun: [number, number, number]; fogP: [number, number, number, number]; env: number; exp: number; sat: number; con: number; lift: [number, number, number]; gain: [number, number, number]; bloom: number; vig: number
}

export class Engine {
  r: THREE.WebGLRenderer; q: Quality
  scene = new THREE.Scene(); skyScene = new THREE.Scene()
  cam = new THREE.PerspectiveCamera(70, 1, 0.25, 9000)
  /** uniformes compartidos por todos los materiales */
  u: Record<string, THREE.IUniform>
  private rt!: THREE.WebGLRenderTarget; private rtB!: THREE.WebGLRenderTarget; private rtC!: THREE.WebGLRenderTarget; private rtL?: THREE.WebGLRenderTarget; private mAA!: THREE.ShaderMaterial; private mips: THREE.WebGLRenderTarget[] = []
  private shN!: THREE.WebGLRenderTarget; private shF!: THREE.WebGLRenderTarget
  private camN = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private camF = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private fs: THREE.Mesh; private fsS = new THREE.Scene(); private fsC = new THREE.Camera()
  private mDown: THREE.ShaderMaterial; private mUp: THREE.ShaderMaterial; private mBlur: THREE.ShaderMaterial; mFinal: THREE.ShaderMaterial
  dMat: Record<'s' | 'i' | 'k' | 'w', THREE.ShaderMaterial>
  casters: THREE.Mesh[] = []; farCasters: THREE.Mesh[] = []
  shadowRadius = 34; shadowFocus = new THREE.Vector3(); sunDir = new THREE.Vector3(0.4, 0.6, 0.3).normalize()
  private prevVP = new THREE.Matrix4(); private vp = new THREE.Matrix4(); private m4 = new THREE.Matrix4(); private hasPrev = false
  scale = 1; w = 1; h = 1; pw = 1; ph = 1
  blurAmt = 0.55; radial = 0; blurOn = true
  time = 0
  worldBox = new THREE.Box3(new THREE.Vector3(-300, -40, -300), new THREE.Vector3(300, 60, 300))
  private farDirty = true
  /** texturas generadas listas */
  ready: Promise<void>

  constructor(public canvas: HTMLCanvasElement, tier: Tier, o: { preserve?: boolean } = {}) {
    this.q = { ...QUALITY[tier] }
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.preserve })
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.toneMapping = THREE.NoToneMapping; this.r.autoClear = false; this.r.info.autoReset = false
    this.r.setClearColor(0, 1)
    THREE.ColorManagement.enabled = false
    const v = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) })
    this.u = {
      uSunDir: { value: this.sunDir }, uSunCol: v(3, 2.7, 2.2), uAmbUp: v(.5, .6, .8), uAmbHor: v(.4, .4, .5), uAmbDn: v(.2, .15, .1), uFogCol: v(.5, .6, .7), uFogSun: v(1, .8, .5), uCam: v(),
      uFog: { value: new THREE.Vector4(0.001, 0, 0.02, 0.8) }, uTime: { value: 0 }, uEnvInt: { value: 1 }, uEnv: { value: null }, uShN: { value: null }, uShF: { value: null }, uShNM: { value: new THREE.Matrix4() }, uShFM: { value: new THREE.Matrix4() },
      uShP: { value: new THREE.Vector4(1 / 2048, 1 / 4096, 0, 1) }, uDet: { value: null }, uDetS: { value: DET_SCALE }, uDetN: { value: DET_NORM }, uWind: { value: 1 },
    }
    const det = makeDetail(this.r, tier >= 2 ? 1024 : 512); this.ready = det.ready; this.u.uDet.value = det.tex; this.u.uDet.value.anisotropy = this.q.anis
    const fsm = (f: string, u: Record<string, THREE.IUniform>, d: Record<string, any> = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FS_V, fragmentShader: f, uniforms: u, defines: d, depthTest: false, depthWrite: false })
    const t2 = () => ({ value: null as any }), n = (x: number) => ({ value: x }), v2 = () => ({ value: new THREE.Vector2(.5, .5) })
    this.mDown = fsm(DOWN_F, { t: t2(), px: v2(), first: n(0), thr: n(1.0) }); this.mUp = fsm(UP_F, { t: t2(), px: v2(), w: n(1) }); this.mUp.blending = THREE.CustomBlending; this.mUp.blendSrc = THREE.OneFactor; this.mUp.blendDst = THREE.OneFactor; this.mUp.transparent = true
    this.mBlur = fsm(BLUR_F, { t: t2(), dp: t2(), uReproj: { value: new THREE.Matrix4() }, amt: n(.5), rad: n(0), ctr: v2(), seg: n(0) }, { TAPS: Math.max(4, this.q.blur) }); this.mAA = fsm(FXAA_F, { t: t2(), px: v2() })
    this.mFinal = fsm(FINAL_F, { t: t2(), bl: t2(), px: v2(), uBloom: n(.06), uExp: n(1), uCa: n(.006), uVig: n(.35), uSat: n(1.08), uCon: n(.15), uSharp: n(.12), uFlash: n(0), uFade: n(1), uT: n(0), uRad: n(0), uLift: v(), uGain: v(1, 1, 1), uFlashC: v(1, 1, 1), ctr: v2() }, { FQ: tier >= 2 ? 2 : 1 })
    this.fs = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), this.mFinal); this.fs.frustumCulled = false; this.fsS.add(this.fs)
    const dm = (d: Record<string, any>) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: DEPTH_V, fragmentShader: DEPTH_F, uniforms: this.u, defines: d, side: THREE.DoubleSide, colorWrite: false })
    this.dMat = { s: dm({}), i: dm({ INST: 1 }), k: dm({}), w: dm({ INST: 1 }) }
    this.shadowTargets()
  }
  private shadowTargets() {
    const mk = (s: number) => { const t = new THREE.WebGLRenderTarget(s, s, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); const d = new THREE.DepthTexture(s, s, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; t.depthTexture = d; return t }
    this.shN?.dispose(); this.shF?.dispose(); this.shN = mk(this.q.shadow); this.shF = mk(this.q.shFar); this.u.uShN.value = this.shN.depthTexture; this.u.uShF.value = this.shF.depthTexture
    this.u.uShP.value.set(1.1 / this.q.shadow, 1.1 / this.q.shFar, 0, 1); this.farDirty = true
  }
  /** material del mundo con variantes */
  mat(o: { inst?: boolean; wind?: boolean; leaf?: boolean; macro?: boolean; double?: boolean } = {}) {
    const d: Record<string, any> = { SHQ: this.q.tier >= 1 ? 2 : 1, DETQ: this.q.det }
    if (o.inst) { d.INST = 1; if (this.q.tier >= 2) d.FADE = 1 } if (o.wind) d.WIND = 1; if (o.leaf) d.LEAF = 1; if (o.macro) d.MACRO = 1; if (o.double) d.DOUBLE = 1
    return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: WORLD_V, fragmentShader: WORLD_F, uniforms: this.u, defines: d, side: o.double ? THREE.DoubleSide : THREE.FrontSide })
  }
  shader(vs: string, fs: string, u: Record<string, THREE.IUniform> = {}, o: THREE.ShaderMaterialParameters = {}) {
    return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: Object.assign(Object.create(null), this.u, u), ...o, defines: { SHQ: this.q.tier >= 1 ? 2 : 1, DETQ: this.q.det, ...(o.defines ?? {}) } })
  }
  setMood(m: Mood) {
    this.sunDir.set(...m.sun).normalize(); const s = (k: string, a: number[]) => this.u[k].value.fromArray(a)
    s('uSunCol', m.sunCol); s('uAmbUp', m.ambUp); s('uAmbHor', m.ambHor); s('uAmbDn', m.ambDn); s('uFogCol', m.fog); s('uFogSun', m.fogSun); this.u.uFog.value.set(...m.fogP); this.u.uEnvInt.value = m.env
    const f = this.mFinal.uniforms; f.uExp.value = m.exp; f.uSat.value = m.sat; f.uCon.value = m.con; f.uLift.value.set(...m.lift); f.uGain.value.set(...m.gain); f.uBloom.value = m.bloom; f.uVig.value = m.vig
    this.farDirty = true
  }
  addCaster(m: THREE.Mesh, kind: 's' | 'i' | 'k' | 'w', near = true, far = false) { m.userData.dk = kind; if (near) this.casters.push(m); if (far) { this.farCasters.push(m); this.farDirty = true } }
  clearWorld() { this.casters.length = 0; this.farCasters.length = 0; this.farDirty = true }

  resize(cssW: number, cssH: number, dpr: number) {
    let pw = cssW * dpr, ph = cssH * dpr; const k = Math.min(1, Math.sqrt(this.q.maxPx / (pw * ph))); pw = Math.max(2, Math.round(pw * k)); ph = Math.max(2, Math.round(ph * k))
    if (pw === this.pw && ph === this.ph && this.rt) return
    this.pw = pw; this.ph = ph; this.r.setPixelRatio(1); this.r.setSize(pw, ph, false); this.cam.aspect = cssW / cssH; this.targets()
  }
  /** recorta efectos sin recompilar; devuelve false si ya no queda nada que recortar */
  degrade(): boolean {
    const q = this.q; if (q.aa && q.tier < 2) { q.aa = false } else if (q.blur) { q.blur = 0 } else if (q.msaa) { q.msaa = 0 } else if (q.shadow > 768) { q.shadow = 768; q.shFar = Math.min(q.shFar, 1024); this.shadowTargets() } else if (q.maxPx > 5e5) { q.maxPx *= .75; this.pw = 0; this.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2)); return true } else return false
    this.targets(); return true
  }
  setScale(s: number) { s = Math.round(s * 20) / 20; if (s !== this.scale) { this.scale = s; this.targets() } }
  private targets() {
    const w = this.w = Math.max(2, Math.round(this.pw * this.scale)), h = this.h = Math.max(2, Math.round(this.ph * this.scale)), hq = this.q.blur > 0
    this.rt?.depthTexture?.dispose(); this.rt?.dispose(); this.rtB?.dispose(); this.rtC?.dispose(); this.rtL?.dispose(); for (const m of this.mips) m.dispose()
    const base = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false } as const
    this.rt = new THREE.WebGLRenderTarget(w, h, { ...base, samples: this.q.msaa, depthBuffer: true })
    if (hq) { this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.rtB = new THREE.WebGLRenderTarget(w, h, { ...base, depthBuffer: false }); this.rtC = new THREE.WebGLRenderTarget(w, h, { ...base, depthBuffer: false }) }
    if (this.q.aa) this.rtL = new THREE.WebGLRenderTarget(w, h, { ...base, type: THREE.UnsignedByteType, depthBuffer: false })
    this.mips = []; let mw = w, mh = h; for (let i = 0; i < this.q.bloom; i++) { mw = Math.max(2, mw >> 1); mh = Math.max(2, mh >> 1); this.mips.push(new THREE.WebGLRenderTarget(mw, mh, { ...base, depthBuffer: false })) }
    this.hasPrev = false
  }
  private pass(m: THREE.ShaderMaterial, t: THREE.WebGLRenderTarget | null) { this.fs.material = m; this.r.setRenderTarget(t); this.r.render(this.fsS, this.fsC) }

  private fit(c: THREE.OrthographicCamera, center: THREE.Vector3, rad: number, size: number, depth: number, out: THREE.Matrix4) {
    c.left = c.bottom = -rad; c.right = c.top = rad; c.near = 0; c.far = depth * 2; c.position.copy(center).addScaledVector(this.sunDir, depth); c.up.set(0, 1, 0); if (Math.abs(this.sunDir.y) > 0.98) c.up.set(0, 0, 1); c.lookAt(center); c.updateMatrixWorld(); c.updateProjectionMatrix()
    // ajuste a la rejilla de téxeles: sin temblor
    out.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); const e = out.elements, hs = size / 2, x = e[12] * hs, y = e[13] * hs, dx = (Math.round(x) - x) / hs, dy = (Math.round(y) - y) / hs
    c.projectionMatrix.elements[12] += dx; c.projectionMatrix.elements[13] += dy; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); out.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)
  }
  private shS = new THREE.Scene(); private sph = new THREE.Sphere(); private v = new THREE.Vector3()
  private drawShadow(t: THREE.WebGLRenderTarget, c: THREE.OrthographicCamera, list: THREE.Mesh[]) {
    this.r.setRenderTarget(t); this.r.clear(true, true, false)
    // dibujo directo intercambiando material; las mallas siguen en la escena principal
    const vis: THREE.Object3D[] = [], mats: THREE.Material[] = [], geo: [THREE.Mesh, THREE.BufferGeometry][] = []
    for (const m of list) { if (!m.visible || m.userData.off) continue; let p: THREE.Object3D | null = m.parent, ok = true; while (p) { if (!p.visible) { ok = false; break } p = p.parent } if (!ok) continue; vis.push(m); mats.push(m.material as THREE.Material); m.material = m.userData.dm ?? this.dMat[m.userData.dk as 's']; if (m.userData.sg) { geo.push([m, m.geometry]); m.geometry = m.userData.sg } }
    const ch = this.shS.children; ch.length = 0; for (const m of vis) ch.push(m)
    this.shS.matrixWorldAutoUpdate = false; this.r.render(this.shS, c); ch.length = 0
    for (let i = 0; i < vis.length; i++) (vis[i] as THREE.Mesh).material = mats[i]
    for (const [m, g] of geo) m.geometry = g
  }
  /** compila en paralelo todo lo que hay en escena (incluido lo oculto), sombras y posproceso */
  async warm() {
    const hid: THREE.Object3D[] = [], jobs: Promise<unknown>[] = [], go = (s: THREE.Object3D, c: THREE.Camera) => jobs.push(this.r.compileAsync(s, c)); this.scene.traverse(o => { if (!o.visible) { hid.push(o); o.visible = true } })
    go(this.scene, this.cam); go(this.skyScene, this.cam)
    const L = [...new Set([...this.casters, ...this.farCasters])], mats = L.map(m => m.material); for (const m of L) m.material = m.userData.dm ?? this.dMat[m.userData.dk as 's']
    const t = new THREE.Scene(); t.children = L; go(t, this.camN); t.children = []; L.forEach((m, i) => { m.material = mats[i] }); for (const o of hid) o.visible = false
    const ps = new THREE.Scene(); for (const m of [this.mDown, this.mUp, this.mBlur, this.mFinal, this.mAA]) ps.add(new THREE.Mesh(this.fs.geometry, m)); go(ps, this.fsC)
    await Promise.all([this.ready, ...jobs])
  }
  /** dibuja una vez todo, también lo oculto: el controlador termina de compilar y sube la geometría ahora y no en plena carrera */
  firstDraw() {
    const sv: [any, boolean, boolean, number | undefined, number | undefined][] = []
    this.scene.traverse((o: any) => { const g = o.geometry, ig = g?.isInstancedBufferGeometry; sv.push([o, o.visible, o.frustumCulled, o.isInstancedMesh ? o.count : undefined, ig ? g.instanceCount : undefined]); o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh && !o.count) o.count = 1; if (ig && !g.instanceCount) g.instanceCount = 1 })
    this.cut(); this.render(1 / 60); this.render(1 / 60)
    for (let i = sv.length; i--;) { const [o, v, f, c, n] = sv[i]; o.visible = v; o.frustumCulled = f; if (c !== undefined) o.count = c; if (n !== undefined) o.geometry.instanceCount = n }
    this.cut()
  }
  render(dt: number) {
    const r = this.r; this.time += dt; this.u.uTime.value = this.time; r.info.reset()
    const cam = this.cam; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.u.uCam.value.setFromMatrixPosition(cam.matrixWorld)
    this.scene.updateMatrixWorld()
    if (this.farDirty) { this.farDirty = false; const c = this.worldBox.getCenter(this.v.clone()), rad = this.worldBox.getSize(this.v).length() * 0.5; this.fit(this.camF, c, rad, this.q.shFar, rad, this.u.uShFM.value); this.drawShadow(this.shF, this.camF, this.farCasters) }
    this.fit(this.camN, this.shadowFocus, this.shadowRadius, this.q.shadow, 160, this.u.uShNM.value); this.drawShadow(this.shN, this.camN, this.casters)
    r.setRenderTarget(this.rt); r.clear(true, true, false); r.render(this.skyScene, cam); r.render(this.scene, cam)
    let src = this.rt.texture
    this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    if (this.q.blur && this.blurOn && (this.hasPrev || this.radial > 0)) {
      const u = this.mBlur.uniforms; u.t.value = src; u.dp.value = this.rt.depthTexture; this.m4.copy(this.vp).invert(); u.uReproj.value.multiplyMatrices(this.hasPrev ? this.prevVP : this.vp, this.m4); u.amt.value = this.blurAmt * Math.min(1.5, (1 / 60) / Math.max(dt, 1 / 240)); u.rad.value = this.radial; u.seg.value = 0; this.pass(this.mBlur, this.rtB); u.t.value = this.rtB.texture; u.seg.value = 1.5 / Math.max(4, this.q.blur); this.pass(this.mBlur, this.rtC); src = this.rtC.texture
    }
    this.prevVP.copy(this.vp); this.hasPrev = true
    // resplandor
    let t = src, tw = this.w, th = this.h; const D = this.mDown.uniforms
    for (let i = 0; i < this.mips.length; i++) { D.t.value = t; D.px.value.set(1 / tw, 1 / th); D.first.value = i ? 0 : 1; this.pass(this.mDown, this.mips[i]); t = this.mips[i].texture; tw = this.mips[i].width; th = this.mips[i].height }
    for (let i = this.mips.length - 1; i > 0; i--) { const U = this.mUp.uniforms; U.t.value = this.mips[i].texture; U.px.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); U.w.value = 0.92; this.pass(this.mUp, this.mips[i - 1]) }
    const F = this.mFinal.uniforms; F.t.value = src; F.bl.value = this.mips[0].texture; F.px.value.set(1 / this.w, 1 / this.h); F.uT.value = (this.time * 60 % 64) * 5.588; if (this.q.aa) { this.pass(this.mFinal, this.rtL!); const A = this.mAA.uniforms; A.t.value = this.rtL!.texture; A.px.value.set(1 / this.w, 1 / this.h); this.pass(this.mAA, null) } else this.pass(this.mFinal, null)
  }
  cut() { this.hasPrev = false }
}
