import * as THREE from 'three'
import type { Theme } from '../world'
// Saturno: tarde dorada en la colonia
export const saturno: Theme = {
  ruina: { dentro: [.30,.25,.21], brasa: [3.,.72,.12] },
    mood: { sun: [-0.62, 0.56, 0.5], sunCol: [3.75, 3.05, 2.2], ambUp: [0.42, 0.62, 0.92], ambHor: [0.62, 0.56, 0.6], ambDn: [0.34, 0.24, 0.2], fog: [0.72, 0.62, 0.6], fogSun: [1.5, 0.95, 0.5], fogP: [0.00115, 0, 0.012, 0.62], env: 0.9, exp: 0.8, sat: 1.06, con: 0.22, lift: [0.004, 0.004, 0.018], gain: [1.0, 0.99, 0.97], bloom: 0.055, vig: 0.28 },
    sky: { zen: [0.012, 0.035, 0.13], mid: [0.07, 0.2, 0.42], hor: [0.95, 0.66, 0.48], nad: [0.16, 0.1, 0.24], neb: [[0.03, 0.05, 0.2], [0.5, 0.16, 0.34], [0.1, 0.38, 0.5], [0.95, 0.55, 0.3]], nebAmt: 0.4, nebScale: 1.9, sunSize: 0.0011, sunCol: [4.2, 3.2, 2.0], stars: 5200, clouds: { hi: .55, bank: .95, sea: 1, lit: [1.25, 1.0, .82], shade: [.4, .34, .5] },
      planets: [
        { dir: [0.25, 0.3, -1], r: 0.36, kind: 0, c: [[0.8, 0.5, 0.26], [0.93, 0.78, 0.55], [0.98, 0.9, 0.74], [0.62, 0.3, 0.2], [0.75, 0.26, 0.14]], tilt: 0.42, ring: { in: 1.32, out: 2.35, c: [[0.75, 0.55, 0.38], [0.95, 0.82, 0.62], [0.55, 0.42, 0.4]] }, spin: 0.004 },
        { dir: [-0.9, 0.42, -0.35], r: 0.045, kind: 2, c: [[0.55, 0.5, 0.52], [0.8, 0.74, 0.7], [0, 0, 0], [0.5, 0.5, 0.6]], spin: 0.003 },
        { dir: [0.95, 0.5, 0.25], r: 0.07, kind: 1, c: [[0.02, 0.1, 0.3], [0.05, 0.3, 0.5], [0.3, 0.42, 0.16], [0.62, 0.5, 0.3]], spin: 0.006 },
      ] },
    road: ['#77727A', '#35323A', '#FFB01F', '#F4EFE2', '#F0432A', '#12A7A0'], wet: 0, water: ['#4FE0C8', '#12A0A8', '#07505E', '#F4FBF6'], pad: ['#FF8A1F', '#FFE14A'], macro: true, crowd: [],
    // hoja de palmera: como la de los árboles, con el envés oscuro
    mats(e) { const m = e.mat({ inst: true, wind: true, leaf: true, double: true }); m.fragmentShader = m.fragmentShader.replace('vec3 alb=vC.rgb;', 'vec3 alb=vC.rgb;if(!gl_FrontFacing)alb*=vec3(.4,.5,.42);'); return { palma: m } },
    extra(e, v) {
    { const D = [35, 60, 90, 120][e.q.tier], l = (v.group.children as THREE.Mesh[]).filter(o => o.name.startsWith('roces')).map(o => ({ o, s: o.geometry.boundingSphere!.clone().applyMatrix4(o.matrixWorld) })); for (const q of l) q.o.userData.off = true; v.update2.push((_t, _d, c) => { for (const q of l) q.o.visible = q.s.distanceToPoint(c) < D }) }
    const z = v.group.children.find(o => o.name === 'dirigible') as THREE.Mesh | undefined; if (!z) return
    const c = e.worldBox.getCenter(new THREE.Vector3()), r = e.worldBox.getSize(new THREE.Vector3()), base = z.matrix.clone(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), o = new THREE.Vector3(1, 1, 1), eu = new THREE.Euler(); z.frustumCulled = false
    v.update2.push(t => { const a = t * .021 + .9; p.set(c.x + Math.cos(a) * r.x * .3, 52 + Math.sin(t * .23) * 2, c.z + Math.sin(a) * r.z * .33); eu.set(Math.sin(t * .31) * .03, -a - Math.PI * 0, Math.sin(t * .27) * .04); q.setFromEuler(eu); z.matrix.compose(p, q, o).multiply(base); z.matrixWorldNeedsUpdate = true }); void m
  },
}
