# Órbita 500

Carreras de karts en el espacio, en el navegador: rampas gigantes, trompos y mortales en el aire, ocho pilotos, cuatro circuitos, objetos y multijugador en línea para ocho. Se juega en <https://orbita.nomatch.dev>, en ordenador y en móvil.

## Cómo se juega

| | Teclado | Mando | Táctil |
|---|---|---|---|
| Girar | ← → / A D | stick izquierdo | volante a la izquierda |
| Acelerar / frenar | ↑ ↓ / W S | RT / LT | automático / Freno |
| Saltar y derrapar; en el aire, pirueta | Espacio o Mayús | A | botón rojo |
| Objeto / lanzarlo atrás | E o Intro / Q | X / B | botón redondo |
| Pausa | Esc | Start | ❚❚ |

Mantén el derrape para cargar uno de tres turbos. En un salto, mantén el mismo botón y el kart gira libre hacia donde apuntes (adelante, atrás, a los lados o en diagonal; en el táctil, moviendo el volante también arriba y abajo). Suelta para enderezarlo. Cada vuelta entera suma y al caer te la pagan en turbo; si aterrizas muy torcido, vale un nivel menos.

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
