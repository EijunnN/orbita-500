// Guion: 48 compases de «Saturno» (76,8 s). c = duración en compases.
export interface Plano { id: string; c: number; desde?: string; ajuste?: string; espera?: string; max?: number; pre?: string; cam?: any; card?: any; slow?: number | [number, number]; su?: number; hud?: boolean; vol?: number; calla?: string[]; son?: { t: number; name: string; vol?: number; pan?: number; pitch?: number }[] }
export interface Trabajo { id: string; pista?: number; semilla?: number; dif?: number; yo?: { char: number; kart: number; paint: number }; nombre?: string; prep?: string; espera?: string; planos: Plano[] }
/** da y usa un objeto */
const usa = (id: number, atras = false, quien = 's.conn') => `(()=>{const R=orbita.ses.room,s=R.slots.find(s=>${quien});s.item=${id};s.count=1;s.roll=0;s.useCd=0;R.use(s,R.slots.indexOf(s),${atras})})()`
const llega = (s: number) => `r.phase==='race'&&Math.abs(r.tr.delta(k.s,${s}))<2`
export const JOBS: Trabajo[] = [
  { id: 'saturno', pista: 0, semilla: 11, yo: { char: 0, kart: 0, paint: 0 }, planos: [
    { id: 'a1', c: 2, desde: "r.phase==='count'&&r.t>-6.3", cam: { k: 'vuelo', s: [1330, 1500], lat: [-16, 6], h: [24, 10], look: 70, lh: 4, fov: [62, 50], ease: 'lin' }, vol: .6 },
    { id: 'a2', c: 1, cam: { k: 'vuelo', s: [1524, 1549], lat: [6.2, 6.2], h: [1.1, 1.0], look: 14, llat: -1, lh: .9, fov: 44, ease: 'lin' }, vol: .8 },
    { id: 'a3', c: 1, desde: "r.t>-1.62", cam: { k: 'rel', f: [7.5, 5.2], r: [-1.8, -1.2], u: [.55, .7], lu: .75, fov: [40, 34], mano: .02 } },
    { id: 'b1', c: 1, cam: { k: 'fija', s: 8, lat: -3, h: [.5, .7], zoom: [30, 74, 520], sig: 10, mano: .03 } },
    { id: 'b2', c: 1, desde: llega(70), cam: { k: 'rel', ang: [150, 60], d: [6.5, 5], u: [1.4, .7], lu: .7, fov: 52 } },
    { id: 'b3', c: 1.5, desde: llega(150), cam: { k: 'rel', w: 'delante', f: [-6, 4], r: [3.4, 3], u: [1.1, 1.3], lu: .5, fov: [58, 50] } },
    { id: 'b4', c: 2.5, desde: llega(352), hud: true },
    { id: 'c1', c: 2, desde: llega(700), cam: { k: 'fija', ds: 46, lat: 7, h: 1.2, zoom: [18, 60, 560] } },
  ] },
]
export const ORDEN = JOBS.flatMap(j => j.planos.map(s => s.id))
