# Cómo se hace una pista

Órbita 500 es un juego de karts en el navegador (three.js, WebGL2, 60 fps). La pista 0, `saturno`, está hecha y marca el listón: **mírala antes de empezar** (`bun tools/view.ts 0 .cap/x.png '[{"s":20},{"s":300,"h":8},…]' 1280 720`). Cada pista nueva tiene que verse igual de rica o más, y ser inconfundiblemente otro lugar.

## Reglas de convivencia
Varias personas trabajan a la vez en este mismo directorio. Toca SOLO tus archivos (`<id>` = glacial | fragua | kuiper):
- `shared/pistas/<id>.ts` — trazado (tramos: `shared/track.ts` interfaz `Seg`, `Feat`)
- `tools/bake/<id>.ts` (y `tools/bake/<id>_*.ts` si quieres partirlo) → escribe `public/gen/<id>.o5`
- `client/render/temas/<id>.ts` — luz, cielo, agua, materiales y objetos animados propios (`Theme.mats`, `Theme.extra`, ver `client/render/world.ts`)

No edites kit.ts, road.ts, pack.ts, mats.ts, world.ts, shaders.ts, sky.ts, track.ts, kart.ts: si algo no te sirve, haz tu variante en tus archivos; si crees que hay un bug común, dilo en el informe final. No hagas commits ni toques git. Hay un servidor de desarrollo ya corriendo en http://localhost:5173 (empaqueta al vuelo): no lo pares ni arranques otro ahí. Temporales en `.cap/<id>/` (tools/view.ts usa `.cap/_v*.png`: copia `tools/view.ts` a `.cap/<id>/view.ts` con otro prefijo para no pisaros).

## El trazado
- `bun tools/plot.ts` dibuja plantas y dice `err` (tiene que cerrar: err ≲ 2, usa `flex:true` en 2–3 rectas para que cierre). Longitud 2450–3600 m, vuelta ≈ 50–70 s. Curvas de radio ≥ 75–80 m y, **después de cada recepción, al menos 180 m de recta**: el que aterriza lanzado tiene que poder gastar esa velocidad.
- `bun tools/sim.ts <n>` corre una vuelta con bots: 0 caídas, y mira los golpes contra el muro.
- El jugador quiere saltos **tipo NASCAR Rumble / Crash Nitro Kart: vuelos largos dando vueltas de campana en el aire**. Mínimo 2 vacíos grandes (2–3,5 s en el aire; `gap:true` precedido de rampa con `g` alta y seguido de recepción que baja, `grav` 0,72–0,85) y 2–3 `ramp` sueltas. Que las dos mitades del salto se vean espectaculares desde el aire: es el momento estrella.
- Curvas amplias con peralte generoso, ancho 13–19, nunca un codo cerrado sin peralte. Tramos con nombre (`zone`) para colocar el decorado. 3–4 filas de cajas `items`, tuercas, turbos. 1–3 `hazard` móviles si aportan (el objeto visible lo pones en `extra`, posición con `tr.hazardLat(h, t)`).

## Los atajos
- `atajos: [{ s0, l0, s1, l1, alto, junta: 94, tenso, turbo, rampa, abierto }]`: empieza en `s0` por el lado `l0` (-1 izquierda, 1 derecha) y termina en `s1` por `l1`. No hay que volver a hornear.
- Criterio: radio ≥ 42 m, cambios de rasante con radio ≥ 100 m (si no, el kart despega y pierde la dirección), pendiente ≤ 0,36, ahorro de 30–170 m y poco decorado en medio. Un turbo cada 60–70 m.
- Tiene que ganar 1–3 s a quien va por la pista y no tirar a nadie, y quien va a por él tiene que entrar casi siempre: `bun tools/atajos.ts <n>` obliga a los bots a intentarlo y cuenta cuántos entran (hoy, 95–100 %); con `no` al final, cuántos entran sin querer (hoy, 0–1 %).
- Las pistas sin suelo (`free: true`, Cinta Infinita) llevan la gravedad pegada a la cinta y el cierre lo calcula `infinita.cierre.ts`.

## El horneado
Sigue el patrón de `tools/bake/saturno.ts`: campo de terreno → isla/estructura con SDF + surface nets → calzada (`buildRoad`) → decorado con `G` (`tools/geo/builder.ts`) y `kit` → prototipos instanciados (`proto:nombre:parte`, con LOD `…1`) → AO horneada → `writeWorld`. Con `--quick` para iterar (segundos), horneado completo al final (que no pase de ~2 min).
Piezas de `proto:` y `meta.inst`, `meta.crowd` (público), `meta.flags`, `meta.hoops` (aros del salto) ya las dibuja `world.ts`.
Presupuesto: archivo ≤ 6 MB; en cualquier punto de la pista ≤ 900 k triángulos y ≤ 180 draw calls en calidad 2 (`view.ts` imprime [draw calls, triángulos], incluye sombras), y ≤ 280 k / 110 en calidad 0 (último argumento de view.ts = calidad). Usa LODs, trocea por celdas, quita lo que nunca se ve.
Efectos animados propios: pocos draw calls, sin texturas externas, sin asignar memoria por fotograma. El shader debe usar `LIGHT_PARS`/`fogIt` como los de `mats.ts` y escribir alfa 1 (el alfa es la máscara del desenfoque de movimiento). Nunca `pow()` de negativo (da NaN y explota el resplandor).

## Dirección de arte
Mundo de juguete caro: formas grandes y redondeadas, siluetas claras, color plano con variación pintada, AO generosa, materiales creíbles. Referencia de calidad: Mario Kart 8 Deluxe, Crash Team Racing Nitro-Fueled, Ratchet & Clank. Fotogramas de referencia en `C:/Users/vicen/AppData/Local/Temp/claude/357c5ebbd9191fab/dfdf6f0a-c9e4-49ec-ac42-34242ee64721/scratchpad/ref/*.jpg`. Nada de grises aburridos, nada de primitivas sueltas flotando, nada que parezca de relleno. Composición por capas: primer plano que pasa rápido (barreras, postes, público, plantas), plano medio con hitos memorables (1 por zona), y fondo espectacular (cielo, planeta, siluetas).
Los textos de carteles, en español y con gracia; las marcas inventadas ya están en `client/render/atlas.ts` (puedes usar `K.text` para letras 3D).

## Cómo se trabaja
Primera versión fea de principio a fin cuanto antes. Después, la mayor parte del tiempo: renderizar 8–12 vistas a lo largo de la pista (altura de cámara de juego: `h` 2.6–3.5), **abrir las imágenes y mirarlas de verdad**, hacer zoom, apuntar lo peor, arreglarlo y volver a mirar. Al menos cinco rondas. Mira también desde dentro del salto, hacia atrás y desde arriba. Comprueba fotogramas consecutivos (parámetro `time`) para detectar parpadeo. Lo que siga raro tras dos ajustes, se tira y se rehace.
Comandos rápidos: que ninguno pase de ~1 min salvo el horneado final.

## Informe final
Qué hay, cifras (longitud, vuelta de bot, caídas, tamaño, draw calls y triángulos máximos por calidad), rutas de tus 6 mejores capturas en `.cap/<id>/`, qué sigue flojo y qué no pudiste comprobar.
