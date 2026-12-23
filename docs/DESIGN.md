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

## Arquitectura
- `shared/` simulación pura TS (sin DOM ni three): pistas, física, objetos, bots, `Room`, protocolo. La usan cliente y servidor.
- `client/` render three.js (WebGL2, pipeline propio), entrada, UI en DOM, audio WebAudio.
- `server/` Bun 1.5 (compilado con `--aot`): estáticos + WebSocket.
- `tools/` generación offline de geometría/modelos/sonido y capturas.
- El kart propio es autoridad del cliente (cero latencia); la sala es autoridad de objetos, impactos, vueltas, bots y clasificación.
- En solitario la misma `Room` corre dentro de la página.
- Rendimiento: 60 fps siempre. Resolución dinámica + niveles de calidad. Nada de asignaciones por fotograma en bucles calientes.
