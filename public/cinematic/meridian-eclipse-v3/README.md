# Meridian Day Eclipse Plates

Four new paintings made with the built-in image generator. Each file is a
full-bleed, opaque square. No chapter pixels, alpha cutouts, or new matte images
were used. The Education upper-right artwork was only a style reference.

Shared prompt: make an original full-bleed watercolor material for a daylight
satellite, with white paper as the dominant pigment, granular wet-edge mineral
blooms, flowing weather bands, and intact paper fibers. No disc silhouette,
rims, horizons, text, framing, or transparency. Keep the original painted scene
and its lighting separate from the material.

| Material | Seasonal palette and detail |
| --- | --- |
| `default-light.webp` | White paper, ash gray pigment, and antique gold mineral flecks |
| `fall-light.webp` | Ivory paper, ash, amber and apricot washes, and tiny maple leaves |
| `spring-light.webp` | White paper, mist gray, shell pink, and light cherry-blossom petals |
| `winter-light.webp` | Snow white, icy blue washes, crystalline grain, and pale champagne flecks |

These are the source paintings. Register their paper whites to Home's skies,
then refresh the light-mode fallback paintings without touching any mattes:

```sh
node scripts/register-meridian-day-paper.mjs
node scripts/build-meridian-home.mjs --eclipse-only --appearance=light
```
