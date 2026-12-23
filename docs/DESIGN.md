# ÓRBITA 500 — documento de diseño (fuente de verdad)

Kart racer arcade en web: la velocidad en pelotón, los peraltes y las gradas de un superóvalo de stock-cars,
pero sobre islas flotantes en el espacio, con rampas gigantes y saltos de baja gravedad con trucos.
Referencias: CTR Nitro-Fueled (cámara baja, color, humo+fuego, ruedas que brillan), Mario Kart 8/World
(claridad, arcos, agua), NASCAR Daytona (doble línea amarilla, muro blanco con patrocinadores, catch-fence,
gradas llenas, torre de tiempos con dorsales).

## Dirección de arte: "programa de carreras de 1974 impreso en una colonia espacial"
- Retro-futurismo cálido (pinturas NASA de colonias O'Neill + carteles de Daytona). NO cyberpunk cian/morado genérico.
- Paleta de marca: tinta `#1B1A2E`, crema `#F7E8CC`, bermellón `#F0432A`, mango `#FFB01F`, turquesa `#12A7A0`, azul cobalto `#2B4BD8`, rosa chicle `#FF7DA8`.
- Formas: franjas diagonales de carrera, cuadros, dorsales enormes, tipografía ultra-ancha itálica.
- Idioma de la interfaz: español (con textos cortos y naturales).

## Pilotos (id = índice)
| # | id | nombre | dorsal | qué es | color principal | color 2 |
|--|--|--|--|--|--|--|
|0|kiro|Kiro|08|ajolote de branquias elásticas|#FF7DA8|#12A7A0|
|1|inti|Inti|17|llama con gafas de aviador y bufanda|#FFB01F|#F0432A|
|2|tuerca|Tuerca|55|robot retro con cara de televisor|#8FE0C2|#F7E8CC|
|3|rexa|Rexa|66|T-rex de brazos diminutos|#5DBB3F|#FF8A1F|
|4|pulpa|Pulpa|88|pulpo|#8A4FE0|#FFD23F|
|5|bongo|Bongo|99|gorila astronauta|#2B4BD8|#F7F7F7|
|6|nebula|Nébula|21|gata piloto|#1F2A5C|#FFE14A|
|7|pip|Pip|03|pollito con casco de cascarón|#FFE14A|#F0432A|

## Chasis: 0 Stocker (stock car achatado), 1 Cohete (cigarro años 50 con aletas), 2 Rover (buggy lunar), 3 Manta (cuña con alas)

## Pistas: 0 `saturno` Superóvalo Saturno (colonia verde, lago y cascada al vacío, gradas, planeta anillado),
1 `glacial` Cometa Glacial (hielo, cristales, aurora), 2 `fragua` Fragua de Ío (lava, industria, estrella cercana),
3 `kuiper` Neón Kuiper (ciudad orbital nocturna, sacacorchos)

## Objetos (id)
0 nada · 1 nitro (turbo) · 2 nitro x3 · 3 tapacubos (disco recto que rebota) · 4 cometa (misil que persigue al de delante)
· 5 plasma (mancha trampa) · 6 burbuja (escudo) · 7 singularidad (agujero negro que se lanza hacia delante y atrae) · 8 pulso (EMP a todos los de delante)
· 9 modo cometa (piloto automático a toda velocidad, para los últimos)

## Mecánicas
Salida con turbo (acelerar justo en el 1), derrape con 3 niveles de carga (azul, naranja, violeta), rebufo,
trucos en el aire (pulsar derrape al saltar; al aterrizar dan turbo), tuercas (0-10, más velocidad punta), pads de turbo.
Un solo botón (derrape) = salto corto + truco + derrape.

### Destrucción (`shared/ruina.ts`, `client/render/ruina.ts`)
El espacio se parte en celdas de Voronoi con la misma función en JS y en GLSL. Un `Golpe` {posición, radio, fuerza, segundo, duración, tipo} lo numera la sala y lo reparte: con la lista de golpes y el reloj de carrera, todos los clientes y los bots ven los mismos agujeros sin mandar ni un trozo. Los sombreadores descartan lo que cae en celda rota y los trozos se recortan de la malla original, con sus colores; el interior lo pone `Theme.ruina`.
Rompen: cometa, plasma, disco (agrieta el muro en cada rebote), singularidad, la estela del modo cometa, el pulso y los choques fuertes. Se rehace en 10–20 s. `k.firmeT`: recién reaparecido, los agujeros te sostienen. `RuinaVista.ensayo()` compila y reserva todo en la pantalla de carga para que el primer golpe no dé tirón.

### Atajos (`shared/atajo.ts`, `client/render/atajos.ts`)
Señales: columna de luz, letrero que crece con la distancia y se dibuja con la profundidad acortada (nada lo tapa), aros en la boca, flechas en la calzada desde 165 m antes y aviso en el HUD desde 210 m (`HudState.atajo`, con signo según el lado). Entrar perdona: lanzado y a menos de `IMAN` metros del muro, sin girar hacia fuera, el atajo tira del kart; volando a más de 1,7 m se pasa por encima del muro.

Si cambia un trazado, sube `TRAZADO` (`shared/types.ts`): los récords y fantasmas anteriores dejan de contar porque ya no son la misma pista. En la base de datos no se borra nada, van con otra clave.

Un `Atajo` es un `Track` abierto que sale en Y de la pista y vuelve a fundirse con ella. En las dos juntas va pegado y en el mismo plano; lo único que lo separa es el muro de siempre, que hay que reventar (turbo, modo cometa o > `ROMPE` m/s). `k.rama` dice por dónde se va (-1 = pista) y `k.rs` la posición en el atajo; `k.s` sigue siendo la de la pista, para puestos y vueltas. `k.lat` y `k.h` se miden en la vía actual: **quien compare dos cosas por `lat` tiene que comprobar antes que van por la misma rama** (`Track.via`, `Track.comun`). Karts y objetos mandan su rama por red.
`despeja()` aparta al cargar el decorado que estorba y hunde el terreno.

## Arquitectura
- `shared/` simulación pura TS (sin DOM ni three): pistas, física, objetos, bots, `Room`, protocolo. La usan cliente y servidor.
- `client/` render three.js (WebGL2, pipeline propio), entrada, UI en DOM, audio WebAudio.
- `server/` Bun 1.5 (compilado con `--aot`): estáticos + WebSocket.
- `tools/` generación offline de geometría/modelos/sonido y capturas.
- El kart propio es autoridad del cliente (cero latencia); la sala es autoridad de objetos, impactos, vueltas, bots y clasificación.
- En solitario la misma `Room` corre dentro de la página.
- Rendimiento: 60 fps siempre. Resolución dinámica + niveles de calidad. Nada de asignaciones por fotograma en bucles calientes.
