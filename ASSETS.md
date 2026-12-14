# ASSETS.md · Activos tridimensionales y referencias geométricas (HORIZON 2.1)

## Modelos 3D propios (procedimentales)
Todos los activos tridimensionales de la escena RF se construyen de forma procedimental en TypeScript/Three.js bajo `p3_dashboard/web/src/three/models/` y se distribuyen bajo la licencia del repositorio (`LICENSE`), sin depender de descargas externas ni CDN en tiempo de ejecución:

- **`MicrowaveAntenna.tsx`**: reflector parabólico compacto con radomo plano de 0,30 m de diámetro, profundidad aproximada de 0,09 m y cubierta posterior metálica.
- **`OutdoorUnit.tsx`**: unidad exterior de radio (ODU) de 0,24 × 0,24 × 0,09 m acoplada a la parte trasera de la antena.
- **`MountBracket.tsx`**: abrazadera y soporte de montaje al mástil.
- **`Mast.tsx`**: mástil tubular metálico galvanizado de diámetro exterior 0,114 m.
- **`BasePlate.tsx`**: placa base estructural de anclaje.
- **`Obstacle.tsx`**: obstáculo parametrizable (ancho y profundidad exclusivamente visuales) cuya elevación superior sigue exactamente la salida `h(t)` del motor científico `HORIZON-Core`.

## Referencia geométrica comercial
- **Referencia:** CommScope / Andrew **VHLP1-26-D** (`https://www.andrew.com/products/microwave/antennas/vhlp1-26-d/`), antena microondas punto a punto de 0,3 m para la banda 24,25–26,50 GHz.
- **Alcance:** esta referencia se emplea **únicamente para proporciones geométricas y representación física**. Las características eléctricas de la hoja de datos comercial (ganancia, ancho de haz, polarización cruzada o patrón de radiación) **no** están incorporadas al motor matemático `HORIZON-Core` ni deben atribuirse a sus ecuaciones actuales.

## Iluminación y recursos locales
No se utilizan mapas de entorno descargados desde CDN (`Environment`) ni fuentes remotas (`Text` de drei). Las etiquetas de ingeniería se renderizan mediante superposiciones HTML locales y la iluminación emplea únicamente luces ambientales y direccionales nativas de Three.js.
