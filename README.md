# Órbita 500

Carreras de karts en el espacio, en el navegador: rampas gigantes, trompos y mortales en el aire, ocho pilotos, cinco circuitos, objetos y multijugador en línea para ocho. Se juega en <https://orbita.nomatch.dev>, en ordenador y en móvil.

## Cómo se juega

| | Teclado | Mando | Táctil |
|---|---|---|---|
| Girar | ← → / A D | stick izquierdo | volante a la izquierda |
| Acelerar / frenar | ↑ ↓ / W S | RT / LT | automático / Freno |
| Saltar y derrapar; en el aire, pirueta | Espacio o Mayús | A | botón rojo |
| Objeto / lanzarlo atrás | E o Intro / Q | X / B | botón redondo |
| Pausa | Esc | Start | ❚❚ |

Mantén el derrape para cargar uno de tres turbos. En un salto, mantén el mismo botón y el kart gira libre hacia donde apuntes (adelante, atrás, a los lados o en diagonal; en el táctil, moviendo el volante también arriba y abajo). Suelta para enderezarlo. Cada vuelta entera suma y al caer te la pagan en turbo; si aterrizas muy torcido, vale un nivel menos.

**Todo se rompe.** Un cometa, un charco de plasma, un disco, una singularidad o un buen trompazo contra el muro arrancan trozos de la propia pista, del muro y del decorado, y el agujero es de verdad: si no lo esquivas o lo saltas, te caes. Al cabo de diez o veinte segundos los mismos trozos vuelven volando a su sitio.

**Atajos.** En cada circuito hay un tramo de muro que se rompe (dos en los Anillos de Saturno y en la Cinta Infinita). Se anuncia desde lejos: columna de luz, letrero «ATAJO», flechas en el asfalto y aviso en pantalla con el lado y los metros. Sigue las flechas, pisa el turbo que hay justo antes y arrímate: el muro revienta como una cremallera y entras en una segunda cinta que ahorra entre uno y tres segundos. Sin turbo, rebotas; si llegas volando, pasas por encima. Mientras el muro no se rehace, el paso está abierto para todos.

## Desarrollo

```sh
bun install
bun run dev            # http://localhost:5173, sin multijugador
bun run build          # cliente en dist/
PORT=3000 bun server/index.ts   # servidor de verdad (sirve dist/ y /ws)
```

- `shared/` física, pistas, bots, salas y protocolo: el mismo código en cliente y servidor.
- `client/` motor de dibujo sobre Three.js (WebGL 2), juego, interfaz y sonido.
- `server/` servidor Bun: salas de ocho, bots de relleno y tabla de tiempos en SQLite.
- `tools/bake/` genera la geometría de cada pista (`public/gen/*.o5`); `tools/audio/` compone y mezcla música y efectos.
- `tools/trailer.ts` rueda y monta el tráiler dentro del propio motor (`fotos`, `previa` o `final`).
- `tools/sim.ts <pista>` corre bots sin dibujar y dice tiempos y caídas.

## Despliegue

`bash tools/deploy.sh` empaqueta, compila en el servidor un ejecutable de Bun con código nativo previo y reinicia el contenedor `orbita` detrás de Caddy. El servidor se indica en `deploy.local` (`SERVIDOR=usuario@host` y `RED_WEB=red-del-proxy`), que no se sube a Git.
