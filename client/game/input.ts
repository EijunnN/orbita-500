// Teclado, mando, táctil e inclinación -> Input. Y navegación de menús.
import type { GameUI } from '../ui/contract'
import type { Input, Settings } from '../../shared/types'
const K: Record<string, string> = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'j', ShiftLeft: 'j', ShiftRight: 'j', KeyE: 'i', Enter: 'i', KeyQ: 'b', KeyC: 'c' }
const NAV: Record<string, Parameters<GameUI['nav']>[0]> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', Enter: 'ok', Space: 'ok', Escape: 'back', Backspace: 'back', KeyQ: 'tabL', KeyE: 'tabR' }
export class Controls {
  inp: Input = { steer: 0, gas: 0, brake: 0, drift: false, item: false, itemBack: false, lookBack: false, flipX: 0, flipY: 0 }
  private k: Record<string, boolean> = {}; private ks = 0; private pad: boolean[] = []; private padRep = 0; private tilt = 0; private tiltOn = false; last: 'kb' | 'pad' | 'touch' = 'kb'
  racing = false; onPause = () => { }; onGesture = () => { }
  constructor(private ui: GameUI, private set: () => Settings) {
    window.addEventListener('keydown', e => { this.onGesture(); const el = document.activeElement; if (el instanceof HTMLInputElement && e.code !== 'Escape' && e.code !== 'Enter') return; this.last = 'kb'; if (this.racing) { if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) this.onPause(); e.preventDefault(); return } const a = K[e.code]; if (a) { this.k[a] = true; e.preventDefault() } } else { if (e.defaultPrevented && el instanceof HTMLInputElement) return; const n = NAV[e.code]; if (n) { ui.nav(n); if (e.code !== 'Backspace') e.preventDefault() } } })
    window.addEventListener('keyup', e => { const a = K[e.code]; if (a) this.k[a] = false }); window.addEventListener('blur', () => { this.k = {} }); window.addEventListener('pointerdown', e => { this.onGesture(); if (e.pointerType === 'touch') this.last = 'touch' }, true)
    window.addEventListener('deviceorientation', e => { if (e.gamma == null) return; const o = screen.orientation?.angle ?? 0; const g = o === 90 ? e.beta! : o === 270 || o === -90 ? -e.beta! : e.gamma!; this.tilt = Math.max(-1, Math.min(1, g / 24)); this.tiltOn = true })
  }
  reset() { this.k = {}; this.ks = 0 }
  rumble(a: number, ms: number) { if (this.last === 'touch') { navigator.vibrate?.(Math.min(40, ms * a)); return } const p = navigator.getGamepads?.()[0] as any; p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: a, weakMagnitude: a * .6 }).catch(() => { }) }
  poll(dt: number): Input {
    const o = this.inp, s = this.set(), t = this.ui.touch, k = this.k; const pad = navigator.getGamepads?.()?.find?.(p => p && p.connected) ?? null
    const want = (k.r ? 1 : 0) - (k.l ? 1 : 0); const sp = want === 0 ? 9 : Math.sign(want) !== Math.sign(this.ks) && this.ks !== 0 ? 14 : 6.5; this.ks += Math.max(-dt * sp, Math.min(dt * sp, want - this.ks))
    let steer = this.ks, gas = k.u ? 1 : 0, brake = k.d ? 1 : 0, drift = !!k.j, item = !!k.i, back = !!k.b, look = !!k.c, fx = want, fy = (k.u ? 1 : 0) - (k.d ? 1 : 0)
    if (pad) {
      const b = pad.buttons, ax = pad.axes[0] ?? 0, v = Math.abs(ax) < .12 ? 0 : (Math.abs(ax) - .12) / .88 * Math.sign(ax); if (v || b[14]?.pressed || b[15]?.pressed) { this.last = 'pad'; steer = v ? Math.sign(v) * Math.pow(Math.abs(v), 1.35) : (b[15].pressed ? 1 : 0) - (b[14].pressed ? 1 : 0) }
      { const ay = pad.axes[1] ?? 0, m = Math.hypot(ax, ay); if (m > .4) { fx = Math.abs(ax) > m * .383 ? Math.sign(ax) : 0; fy = Math.abs(ay) > m * .383 ? -Math.sign(ay) : 0 } if (b[14]?.pressed || b[15]?.pressed || b[12]?.pressed || b[13]?.pressed) { fx = (b[15]?.pressed ? 1 : 0) - (b[14]?.pressed ? 1 : 0); fy = (b[12]?.pressed ? 1 : 0) - (b[13]?.pressed ? 1 : 0) } if (!fy && (b[6]?.value ?? 0) > .3) fy = -1 }
      gas = Math.max(gas, b[7]?.value ?? 0, b[1]?.pressed ? 0 : 0); brake = Math.max(brake, b[6]?.value ?? 0); drift ||= !!b[0]?.pressed || !!b[5]?.pressed; const dn = (pad.axes[1] ?? 0) > .5; if (b[2]?.pressed) { if (dn) back = true; else item = true } if (b[1]?.pressed) back = true; look ||= !!b[3]?.pressed || !!b[4]?.pressed
      if (b[9]?.pressed && !this.pad[9] && this.racing) this.onPause(); if (gas > .3 || drift) this.last = 'pad'
      if (!this.racing) this.navPad(pad, dt); for (let i = 0; i < b.length; i++) this.pad[i] = b[i].pressed
    }
    if (t.active) { if (this.last === 'touch' || t.steer || t.drift) { steer = s.tilt && this.tiltOn && !t.steer ? this.tilt : t.steer || steer; brake = Math.max(brake, t.brake ? 1 : 0); fx = t.flipX || (s.tilt && this.tiltOn && Math.abs(this.tilt) > .35 ? Math.sign(this.tilt) : 0); fy = t.flipY || (t.brake ? -1 : 0); drift ||= t.drift; item ||= t.item; back ||= t.itemBack; if (!brake) gas = 1 } }
    if (s.autoGas && !brake) gas = 1
    o.steer = Math.max(-1, Math.min(1, steer)); o.gas = gas; o.brake = brake; o.drift = drift; o.item = item; o.itemBack = back; o.lookBack = look; o.flipX = fx; o.flipY = fy; return o
  }
  private navPad(p: Gamepad, dt: number) { const b = p.buttons, x = p.axes[0] ?? 0, y = p.axes[1] ?? 0; const e = (i: number) => b[i]?.pressed && !this.pad[i]; if (e(0)) this.ui.nav('ok'); if (e(1)) this.ui.nav('back'); if (e(4)) this.ui.nav('tabL'); if (e(5)) this.ui.nav('tabR'); this.padRep -= dt; const d = y < -.5 || b[12]?.pressed ? 'up' : y > .5 || b[13]?.pressed ? 'down' : x < -.5 || b[14]?.pressed ? 'left' : x > .5 || b[15]?.pressed ? 'right' : null; if (!d) this.padRep = 0; else if (this.padRep <= 0) { this.ui.nav(d); this.padRep = this.padHeld ? .13 : .36; this.padHeld = true } if (!d) this.padHeld = false } private padHeld = false
}
