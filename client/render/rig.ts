// Esqueleto ligero: matrices 3x4 por hueso como uniformes, IK de brazos y muelles. Sin asignaciones por fotograma.
import { B, NB, PARENT } from '../../shared/rig'
type Q = Float32Array
export const qEuler = (o: Q, i: number, x: number, y: number, z: number) => { // YXZ
  const c1 = Math.cos(x / 2), c2 = Math.cos(y / 2), c3 = Math.cos(z / 2), s1 = Math.sin(x / 2), s2 = Math.sin(y / 2), s3 = Math.sin(z / 2)
  o[i] = s1 * c2 * c3 + c1 * s2 * s3; o[i + 1] = c1 * s2 * c3 - s1 * c2 * s3; o[i + 2] = c1 * c2 * s3 - s1 * s2 * c3; o[i + 3] = c1 * c2 * c3 + s1 * s2 * s3
}
const arc = new Float32Array(9)
/** matriz que lleva el vector unitario a -> b por el arco corto */
function arcM(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
  const vx = ay * bz - az * by, vy = az * bx - ax * bz, vz = ax * by - ay * bx, c = ax * bx + ay * by + az * bz, k = 1 / Math.max(1e-4, 1 + c)
  arc[0] = vx * vx * k + c; arc[1] = vx * vy * k - vz; arc[2] = vx * vz * k + vy; arc[3] = vy * vx * k + vz; arc[4] = vy * vy * k + c; arc[5] = vy * vz * k - vx; arc[6] = vz * vx * k - vy; arc[7] = vz * vy * k + vx; arc[8] = vz * vz * k + c
}
export class Rig {
  q = new Float32Array(NB * 4); off = new Float32Array(NB * 3); scl = new Float32Array(NB * 3).fill(1)
  w = new Float32Array(NB * 12)            // mundo del hueso (3x4)
  m = new Float32Array(NB * 12)            // de piel: w * T(-reposo)
  /** 0 = manos al volante, 1 = libres en `tgt` (espacio del pecho) */
  freeL = 0; freeR = 0; tgt = new Float32Array(6); handRoll = new Float32Array(2)
  constructor(public j: Float32Array) { for (let i = 0; i < NB; i++) this.q[i * 4 + 3] = 1 }
  euler(b: number, x: number, y: number, z: number) { qEuler(this.q, b * 4, x, y, z) }
  private bone(b: number) {
    const p = PARENT[b], { q, off, scl, w, j } = this, i = b * 4, x = q[i], y = q[i + 1], z = q[i + 2], u = q[i + 3], sx = scl[b * 3], sy = scl[b * 3 + 1], sz = scl[b * 3 + 2], o = b * 12
    const r0 = (1 - 2 * (y * y + z * z)) * sx, r1 = 2 * (x * y - z * u) * sy, r2 = 2 * (x * z + y * u) * sz, r3 = 2 * (x * y + z * u) * sx, r4 = (1 - 2 * (x * x + z * z)) * sy, r5 = 2 * (y * z - x * u) * sz, r6 = 2 * (x * z - y * u) * sx, r7 = 2 * (y * z + x * u) * sy, r8 = (1 - 2 * (x * x + y * y)) * sz
    if (p < 0) { w[o] = r0; w[o + 1] = r1; w[o + 2] = r2; w[o + 3] = j[b * 3] + off[b * 3]; w[o + 4] = r3; w[o + 5] = r4; w[o + 6] = r5; w[o + 7] = j[b * 3 + 1] + off[b * 3 + 1]; w[o + 8] = r6; w[o + 9] = r7; w[o + 10] = r8; w[o + 11] = j[b * 3 + 2] + off[b * 3 + 2]; return }
    const P = p * 12, tx = j[b * 3] - j[p * 3] + off[b * 3], ty = j[b * 3 + 1] - j[p * 3 + 1] + off[b * 3 + 1], tz = j[b * 3 + 2] - j[p * 3 + 2] + off[b * 3 + 2]
    for (let r = 0; r < 3; r++) { const a = w[P + r * 4], c = w[P + r * 4 + 1], d = w[P + r * 4 + 2]; w[o + r * 4] = a * r0 + c * r3 + d * r6; w[o + r * 4 + 1] = a * r1 + c * r4 + d * r7; w[o + r * 4 + 2] = a * r2 + c * r5 + d * r8; w[o + r * 4 + 3] = a * tx + c * ty + d * tz + w[P + r * 4 + 3] }
  }
  private arm(s: 0 | 1) {
    const { w, j } = this, A = s ? B.AR : B.AL, F = s ? B.FR : B.FL, H = s ? B.HR : B.HL, C = B.CHEST * 12, S = B.STEER * 12, fr = s ? this.freeR : this.freeL
    const pt = (M: number, x: number, y: number, z: number, r: number) => w[M + r * 4] * x + w[M + r * 4 + 1] * y + w[M + r * 4 + 2] * z + w[M + r * 4 + 3]
    const sx = pt(C, j[A * 3] - j[B.CHEST * 3], j[A * 3 + 1] - j[B.CHEST * 3 + 1], j[A * 3 + 2] - j[B.CHEST * 3 + 2], 0), sy = pt(C, j[A * 3] - j[B.CHEST * 3], j[A * 3 + 1] - j[B.CHEST * 3 + 1], j[A * 3 + 2] - j[B.CHEST * 3 + 2], 1), sz = pt(C, j[A * 3] - j[B.CHEST * 3], j[A * 3 + 1] - j[B.CHEST * 3 + 1], j[A * 3 + 2] - j[B.CHEST * 3 + 2], 2)
    const gx = j[H * 3] - j[B.STEER * 3], gy = j[H * 3 + 1] - j[B.STEER * 3 + 1], gz = j[H * 3 + 2] - j[B.STEER * 3 + 2]
    let hx = pt(S, gx, gy, gz, 0), hy = pt(S, gx, gy, gz, 1), hz = pt(S, gx, gy, gz, 2)
    if (fr > 0) { const k = s * 3, a = this.tgt[k], b = this.tgt[k + 1], c = this.tgt[k + 2]; hx += (pt(C, a, b, c, 0) - hx) * fr; hy += (pt(C, a, b, c, 1) - hy) * fr; hz += (pt(C, a, b, c, 2) - hz) * fr }
    // longitudes en reposo
    let ux = j[F * 3] - j[A * 3], uy = j[F * 3 + 1] - j[A * 3 + 1], uz = j[F * 3 + 2] - j[A * 3 + 2]; const l1 = Math.hypot(ux, uy, uz); ux /= l1; uy /= l1; uz /= l1
    let vx = j[H * 3] - j[F * 3], vy = j[H * 3 + 1] - j[F * 3 + 1], vz = j[H * 3 + 2] - j[F * 3 + 2]; const l2 = Math.hypot(vx, vy, vz); vx /= l2; vy /= l2; vz /= l2
    let dx = hx - sx, dy = hy - sy, dz = hz - sz; const D = Math.max(1e-3, Math.hypot(dx, dy, dz)); dx /= D; dy /= D; dz /= D
    const st = Math.max(1, D / ((l1 + l2) * .985)), a1 = l1 * st, a2 = l2 * st, ca = Math.max(-1, Math.min(1, (a1 * a1 + D * D - a2 * a2) / (2 * a1 * D))), sa = Math.sqrt(1 - ca * ca)
    // polo: codo hacia fuera y abajo (arriba si el brazo se levanta)
    const px0 = (s ? -1 : 1) * 1, py0 = -.55 + fr * .3, pz0 = -.25; let px = w[C] * px0 + w[C + 1] * py0 + w[C + 2] * pz0, py = w[C + 4] * px0 + w[C + 5] * py0 + w[C + 6] * pz0, pz = w[C + 8] * px0 + w[C + 9] * py0 + w[C + 10] * pz0; const k = px * dx + py * dy + pz * dz; px -= dx * k; py -= dy * k; pz -= dz * k; const pl = Math.hypot(px, py, pz) || 1; px /= pl; py /= pl; pz /= pl
    const ex = sx + (dx * ca + px * sa) * a1, ey = sy + (dy * ca + py * sa) * a1, ez = sz + (dz * ca + pz * sa) * a1
    const seg = (O: number, Pm: number, rx: number, ry: number, rz: number, X: number, Y: number, Z: number, tx: number, ty: number, tz: number) => {
      // R = arco(P*r -> t) * P, con estirado a lo largo de r
      let qx = w[Pm] * rx + w[Pm + 1] * ry + w[Pm + 2] * rz, qy = w[Pm + 4] * rx + w[Pm + 5] * ry + w[Pm + 6] * rz, qz = w[Pm + 8] * rx + w[Pm + 9] * ry + w[Pm + 10] * rz; const l = Math.hypot(qx, qy, qz) || 1
      arcM(qx / l, qy / l, qz / l, tx, ty, tz)
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) w[O + r * 4 + c] = arc[r * 3] * w[Pm + c] + arc[r * 3 + 1] * w[Pm + 4 + c] + arc[r * 3 + 2] * w[Pm + 8 + c]
      if (st > 1.001) { const e = st - 1; for (let r = 0; r < 3; r++) { const o = O + r * 4, d = (w[o] * rx + w[o + 1] * ry + w[o + 2] * rz) * e; w[o] += d * rx; w[o + 1] += d * ry; w[o + 2] += d * rz } }
      w[O + 3] = X; w[O + 7] = Y; w[O + 11] = Z
    }
    seg(A * 12, C, ux, uy, uz, sx, sy, sz, (ex - sx) / a1, (ey - sy) / a1, (ez - sz) / a1)
    seg(F * 12, A * 12, vx, vy, vz, ex, ey, ez, (hx - ex) / a2, (hy - ey) / a2, (hz - ez) / a2)
    const Ho = H * 12, Fo = F * 12; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) w[Ho + r * 4 + c] = w[S + r * 4 + c] * (1 - fr) + w[Fo + r * 4 + c] * fr / st
    w[Ho + 3] = hx; w[Ho + 7] = hy; w[Ho + 11] = hz
  }
  compute() {
    for (let b = 0; b < NB; b++) { if (b >= B.AL && b <= B.HR) { if (b === B.AL) this.arm(0); else if (b === B.AR) this.arm(1); continue } this.bone(b) }
    const { w, m, j } = this
    for (let b = 0; b < NB; b++) { const o = b * 12, x = j[b * 3], y = j[b * 3 + 1], z = j[b * 3 + 2]; for (let r = 0; r < 3; r++) { const k = o + r * 4; m[k] = w[k]; m[k + 1] = w[k + 1]; m[k + 2] = w[k + 2]; m[k + 3] = w[k + 3] - w[k] * x - w[k + 1] * y - w[k + 2] * z } }
  }
}
/** muelle amortiguado semi-implícito, estable */
export class Spring { x = 0; v = 0; constructor(public f = 6, public z = .5) { } step(t: number, dt: number) { const w = this.f * 6.28318, k = w * w, c = 2 * this.z * w, d = 1 + c * dt + k * dt * dt; this.v = (this.v + dt * k * (t - this.x)) / d; this.x += dt * this.v; return this.x } kick(v: number) { this.v += v } }
