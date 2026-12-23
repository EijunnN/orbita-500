// Guion: 48 compases de «Saturno» (76,8 s a 150 bpm). c = duración en compases (1,6 s).
export interface Plano { id: string; c: number; desde?: string; ajuste?: string; espera?: string; max?: number; pre?: string; cam?: any; card?: any; txt?: string[]; lobby?: boolean; entra?: boolean; slow?: number | [number, number]; su?: number; hud?: boolean; vol?: number; calla?: string[]; son?: { t: number; name: string; vol?: number; pan?: number; pitch?: number }[] }
export interface Trabajo { id: string; pista?: number; semilla?: number; dif?: number; yo?: { char: number; kart: number; paint: number }; nombre?: string; prep?: string; espera?: string; dispositivos?: boolean; planos: Plano[] }
/** da y usa un objeto; quien = el jugador o el rival en tal puesto */
const usa = (id: number, o: { atras?: boolean; quien?: string } = {}) => `(()=>{const R=orbita.ses.room,s=R.slots.find(s=>${o.quien ?? 's.conn'});s.item=${id};s.count=1;s.roll=0;s.useCd=0;R.use(s,R.slots.indexOf(s),${!!o.atras})})()`
/** el jugador pasa por la abscisa s (de cualquier vuelta) */
const llega = (s: number) => `r.phase==='race'&&Math.abs(r.tr.delta(${s},k.s))<1.2`
const giro = (n: number) => `r.phase==='race'&&!k.ground&&(k.trickId>>4)>=${n}`
const PIL = [['Kiro', 'Ajolote de pruebas', '08', '#FF7DA8'], ['Inti', 'Llama de altos vuelos', '17', '#FFB01F'], ['Tuerca', 'Televisor con licencia', '55', '#8FE0C2'], ['Rexa', 'Brazos cortos, pie pesado', '66', '#8BE06A'], ['Pulpa', 'Ocho manos al volante', '88', '#B98CFF'], ['Bongo', 'Gorila en órbita', '99', '#7C97FF'], ['Nébula', 'Siete vidas, una marcha', '21', '#FFE14A'], ['Pip', 'Recién salido del cascarón', '03', '#FFE14A']]
export const JOBS: Trabajo[] = [
  { id: 'saturno', pista: 0, semilla: 11, dif: 0, yo: { char: 0, kart: 0, paint: 0 }, planos: [
    { id: 'a1', c: 2, desde: "r.phase==='count'&&r.t>-6.3", cam: { k: 'vuelo', s: [1290, 1470], lat: [-20, 5], h: [30, 9], look: 80, lh: 5, fov: [60, 48], ease: 'lin' }, vol: .5, card: { k: 'pista', a: 'Superóvalo Saturno', b: 'Colonia 7, anillo interior', w: 11.4, at: .5 } },
    { id: 'a2', c: 1, cam: { k: 'vuelo', s: [1514, 1533], lat: [6.4, 6.4], h: [1.5, 1.2], look: 12, llat: 1.5, lh: 1, fov: 46, ease: 'lin' }, vol: .8 },
    { id: 'a3', c: 1, desde: 'r.t>-1.62', cam: { k: 'rel', f: [7.5, 5], r: [-1.8, -1.1], u: [.55, .75], lu: .8, fov: [40, 32], mano: .02 } },
    { id: 'b1', c: 1, cam: { k: 'fija', s: 8, lat: -5.6, h: [.5, .7], zoom: [30, 74, 520], sig: 10, mano: .03 } },
    { id: 'b2', c: 1, desde: llega(72), cam: { k: 'rel', ang: [150, 62], d: [6.4, 4.8], u: [1.4, .7], lu: .7, fov: 50 } },
    { id: 'b3', c: 1, desde: llega(168), cam: { k: 'rel', w: 'delante', f: [-7, -3.4], r: [3, 2.6], u: [1.3, 1], lu: .6, lf: 2, fov: [60, 50] } },
    { id: 'b4', c: 2, desde: llega(356), ajuste: 'orbita.race.me.cometT=orbita.race.me.shrinkT=orbita.race.meR.st.shrink=orbita.race.item=0', hud: true },
    { id: 'c0', c: 2, desde: llega(957), ajuste: 'orbita.race.me.cometT=orbita.race.me.shrinkT=orbita.race.meR.st.shrink=orbita.race.item=0', cam: { k: 'rel', ang: [-40, -112], d: [6, 4], u: [1.1, 1.3], lu: .6, fov: [54, 46], rec: .8 }, slow: [1, .5], su: .25 },
    { id: 'c1', c: 1, desde: llega(1080), cam: { k: 'fija', ds: 50, lat: 8, h: 1.1, zoom: [18, 60, 600] } },
  ] },
  { id: 'glacial', pista: 1, semilla: 21, dif: 0, yo: { char: 6, kart: 1, paint: 0 }, planos: [
    { id: 'g1', c: 1, desde: "r.phase==='count'&&r.t>-6.3", cam: { k: 'vuelo', s: [1370, 1470], lat: [-14, 4], h: [26, 12], look: 70, lh: 4, fov: [62, 52], ease: 'lin' }, card: { k: 'pista', a: 'Cometa Glacial', b: 'Cometa 41P, cara oculta', w: 9.6, total: 3.2 }, vol: .6 },
    { id: 'g2', c: 1, desde: llega(250), cam: { k: 'rel', ang: [165, 200], d: [6.5, 5], u: [.9, 1.2], lu: .7, fov: 58 }, card: { k: 'pista', a: 'Cometa Glacial', b: 'Cometa 41P, cara oculta', w: 9.6, t0: 1.6, total: 3.2 } },
    { id: 'g3', c: 2, desde: llega(496), ajuste: 'orbita.race.me.cometT=orbita.race.me.shrinkT=orbita.race.meR.st.shrink=orbita.race.item=0', cam: { k: 'rel', ang: [70, 160], d: [6.6, 5.6], u: [.5, -.6], lu: .6, fov: [56, 46], muro: 0, rec: .8 }, slow: [1, .55], su: .2 },
    { id: 'g4', c: 1, desde: "r.phase==='race'&&!k.ground&&k.air>.3&&k.s>1225&&k.s<1345", max: 95, ajuste: 'orbita.race.me.cometT=orbita.race.me.shrinkT=orbita.race.meR.st.shrink=orbita.race.item=0', cam: { k: 'rel', ang: [30, 62], d: [5.4, 4.4], u: [.7, .5], lu: .75, fov: [50, 44] } },
  ] },
  { id: 'fragua', pista: 2, semilla: 31, dif: 0, yo: { char: 3, kart: 2, paint: 0 }, planos: [
    { id: 'f1', c: 1, desde: "r.phase==='count'&&r.t>-6.3", cam: { k: 'vuelo', s: [735, 830], lat: [-5, 3], h: [15, 9], look: 70, lh: 4, fov: [62, 52], ease: 'lin' }, card: { k: 'pista', a: 'Fragua de Ío', b: 'Astilleros de Ío', w: 8, total: 3.2 }, vol: .6 },
    { id: 'f2', c: 1, desde: llega(250), cam: { k: 'rel', ang: [140, 100], d: [6, 5.2], u: [.8, .7], lu: .7, fov: 56 }, card: { k: 'pista', a: 'Fragua de Ío', b: 'Astilleros de Ío', w: 8, t0: 1.6, total: 3.2 } },
    { id: 'f3', c: 2, desde: llega(575), ajuste: 'orbita.race.me.cometT=orbita.race.me.shrinkT=orbita.race.meR.st.shrink=orbita.race.item=0', cam: { k: 'rel', ang: [-160, -95], d: [7, 5.6], u: [1.4, -.5], lu: .5, fov: [58, 46], muro: 0, rec: .8 }, slow: [1, .5], su: .35 },
    { id: 'f5', c: 1, desde: llega(1213), ajuste: 'orbita.race.me.cometT=orbita.race.me.shrinkT=orbita.race.meR.st.shrink=orbita.race.item=0', cam: { k: 'rel', ang: [30, 80], d: [6.4, 5.4], u: [.6, .1], lu: .3, fov: 52, muro: 0, rec: .8 }, slow: .7, card: { k: 'grande', a: 'Salta', fs: 2.5, y: 33 } },
    { id: 'f4', c: 1, desde: llega(1420), cam: { k: 'fija', ds: 55, lat: -7, h: 1.2, zoom: [20, 62, 640] } },
  ] },
  { id: 'kuiper', pista: 3, semilla: 41, dif: 0, yo: { char: 7, kart: 1, paint: 0 }, planos: [
    { id: 'k1', c: 1, desde: "r.phase==='count'&&r.t>-6.3", cam: { k: 'vuelo', s: [70, 175], lat: [-7, 5], h: [20, 8], look: 70, lh: 5, fov: [66, 54], ease: 'lin' }, card: { k: 'pista', a: 'Neón Kuiper', b: 'Gran final del campeonato', w: 8.4, total: 3.2 }, vol: .6 },
    { id: 'k2', c: 1, desde: llega(360), cam: { k: 'rel', ang: [20, -20], d: [6.4, 5], u: [.9, .6], lu: .8, fov: 58 }, card: { k: 'pista', a: 'Neón Kuiper', b: 'Gran final del campeonato', w: 8.4, t0: 1.6, total: 3.2 } },
    { id: 'k3', c: 2, desde: llega(505), ajuste: 'orbita.race.me.cometT=orbita.race.me.shrinkT=orbita.race.meR.st.shrink=orbita.race.item=0', cam: { k: 'rel', ang: [160, 60], d: [7, 5.4], u: [1.2, -.4], lu: .5, fov: [58, 46], muro: 0, rec: .8 }, slow: [1, .5], su: .3 },
    { id: 'k4', c: 1, desde: llega(1230), hud: false },
    { id: 'k5', c: 1, desde: llega(1412), ajuste: 'orbita.race.me.cometT=orbita.race.me.shrinkT=orbita.race.meR.st.shrink=orbita.race.item=0', cam: { k: 'rel', ang: [-40, -130], d: [6.4, 5.6], u: [.2, -.5], lu: .5, fov: 52, muro: 0, rec: .8 } },
  ] },
  { id: 'objetos', pista: 0, semilla: 51, dif: 1, yo: { char: 1, kart: 0, paint: 0 }, planos: [
    { id: 'o1', c: 1, desde: llega(160), ajuste: usa(3), hud: true },
    { id: 'o2', c: 1, desde: llega(1090), ajuste: usa(4), cam: { k: 'rel', ang: [195, 215], d: [6, 7.4], u: [1.5, 1.8], lu: .6, lf: 9, fov: 62 } },
    { id: 'o3', c: 1, desde: llega(1240), ajuste: usa(9), hud: true },
  ] },
  { id: 'pulso', pista: 0, semilla: 52, dif: 1, yo: { char: 5, kart: 0, paint: 0 }, planos: [
    { id: 'o4', c: 1, desde: llega(135), ajuste: usa(7), cam: { k: 'rel', f: [-7.5, -6], r: [-1.6, -.4], u: [2.3, 2.1], lf: [30, 22], lu: 1.6, fov: [60, 56] }, slow: .75 },
    { id: 'm1', c: 1, desde: "r.phase==='race'&&k.drift&&k.driftLv>=1&&k.ground&&k.speed>28", max: 95, cam: { k: 'rel', ang: [150, 115], d: [5.6, 4.6], u: [.7, .6], lu: .55, fov: 52 }, card: { k: 'grande', a: 'Derrapa', fs: 2.5, y: 33 } },
    { id: 'fin', c: 2, max: 150, desde: 'r.lap>=3&&k.s>r.tr.length-62&&k.s<r.tr.length-40', cam: { k: 'rel', ang: [32, -16], d: [7.4, 5], u: [.7, 1], lu: .8, fov: [54, 42] }, card: { k: 'grande', a: 'Gana', fs: 2.5, y: 33, at: 1.0 } },
  ] },
  { id: 'pilotos', prep: `orbita.host.previewLoadout({char:0,kart:0,paint:0});orbita.ui.show('driver');orbita.frame(1/60)`, espera: `(orbita.frame(1/60),orbita.scene==='stage')`, planos: PIL.map(([a, b, n, col], i) => ({ id: 'p' + i, c: .5, ajuste: `window.__c=0;orbita.host.previewLoadout({char:${i},kart:${[0, 2, 0, 2, 3, 2, 1, 3][i]},paint:0});setTimeout(()=>window.__c=1,350)`, espera: 'window.__c===1', pre: "const c=orbita.e.cam,W=1600,H=900;c.zoom=1.12+T.t*.09;c.setViewOffset(W,H,-190,-10,W,H)", card: { k: 'piloto', a, b, n, col }, son: [{ t: .05, name: `voice:${i}:happy`, vol: .8 }, { t: 0, name: 'ui_whoosh', vol: .5 }] })) },
  { id: 'dispositivos', dispositivos: true, planos: [
    { id: 'd1', c: 2, lobby: true, entra: true, txt: ['Ocho', 'en línea', 'Crea una sala y pasa el código'], son: [0, .2, .4, .6, .8, 1, 1.2, 1.4].map((t, i) => ({ t: t + .02, name: 'ui_ok', vol: .55, pitch: 1 + i * .06 })) },
    { id: 'd2', c: 2, ajuste: 'TD.race()', txt: ['Web', 'y móvil', 'Sin instalar nada'] },
  ] },
  { id: 'final', pista: 3, semilla: 61, dif: 1, yo: { char: 0, kart: 0, paint: 0 }, planos: [
    { id: 'z1', c: 1, desde: giro(2), ajuste: 'orbita.race.me.cometT=orbita.race.me.shrinkT=orbita.race.meR.st.shrink=orbita.race.item=0', cam: { k: 'rel', ang: [95, 80], d: [4.8, 4.4], u: [.2, 0], lu: .1, fov: 50, muro: 0, rec: .8 }, slow: .55, card: { k: 'grande', a: 'Gira', fs: 2.5, y: 33 } },
  ] },
  { id: 'cierre', pista: 0, semilla: 71, dif: 0, yo: { char: 0, kart: 0, paint: 0 }, planos: [
    { id: 'z9', c: 4, desde: llega(392), max: 90, cam: { k: 'vuelo', s: [470, 610], lat: [0, 26], h: [16, 44], look: [60, 130], lh: [2, 34], fov: [62, 54], ease: 'lin' }, slow: .7, vol: .55, card: { k: 'final', a: 'Juega ya', b: 'orbita.nomatch.dev', w: 9.4, sale: 0, ta: 1.6, tb: 2.0 } },
  ] },
]
export const ORDEN = [
  'a1', 'a2', 'a3',                       // 0-3   bum-bum-palma: la grada y la parrilla
  'b1', 'b2', 'b3', 'b4', 'c1', 'c0',     // 4-11  estrofa: salida, curva peraltada, primer salto
  'g1', 'g2', 'g3', 'f1', 'f2', 'f3',     // 12-19 estribillo: Glacial, Fragua
  'k1', 'k2', 'k3', 'o1', 'o2', 'o3', 'o4', // 20-27 Kuiper y objetos
  'p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'd1', 'd2', // 28-35 puente: pilotos y multijugador
  'f5', 'z1', 'm1', 'g4', 'k4', 'k5', 'fin', // 36-43 último estribillo
  'z9',                                   // 44-47 cierre
]
