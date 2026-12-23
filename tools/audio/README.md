# Audio de Órbita 500

Todo es síntesis propia; no hay muestras de terceros.

| Orden | Qué hace |
|--|--|
| `bun tools/audio/build.ts` | Regenera todo (≈40 s): WAV en `.cache/`, AAC en `public/audio/`, `client/audio/manifest.ts` |
| `bun tools/audio/build.ts kuiper sfx` | Solo esas piezas (`menu saturno glacial fragua kuiper infinita results sfx voices amb`) |
| `bun tools/audio/preview.ts` | Página en http://localhost:5177 para escucharlo todo, motores incluidos |
| `bun tools/audio/check.ts` | Prueba en Chrome headless: carga, señal, errores (`--noworklet`, `--offline`) |
| `bun tools/audio/check-loop.ts` | Costura de los bucles y sincronía de la capa de última vuelta |
| `bun tools/audio/look.ts saturno` | Espectrograma y onda en `.cache/saturno.png` |
| `bun tools/audio/mix.ts` | Ejemplo de 10 s del mezclador del tráiler (`mixTrailer`) |

- Partituras: `songs/*.ts` (notación en la cabecera de `song.ts`). `build` valida que cada compás sume 16 semicorcheas;
  el informe de choques armónicos y sonoridad por secciones queda en `.cache/<tema>.log`.
- Timbres: `patches.ts` e `inst.ts`. Efectos: `sfx.ts`. Voces: `voices.ts`. Mezcla en el juego: `client/audio/config.ts`.
- Cada fichero lleva una marca de sincronía a 0,125 s y márgenes circulares: el relleno del códec no afecta ni al bucle ni a la alineación.
- El códec preferido es `aac_mf` (Windows); en otros sistemas se usa el AAC de ffmpeg a más tasa.
