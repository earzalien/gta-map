/**
 * Géométrie du monde de GTA VI.
 *
 * Toutes les coordonnées sont exprimées en "unités de jeu" (pas en lat/lng).
 * Le monde fait 32768 × 32768 unités, centré sur l'origine : de -16384 à
 * +16384 dans les deux axes.
 *
 * Découpage en tuiles raster 256 px, 4 tuiles par côté au zoom 0, doublées à
 * chaque niveau (4 · 2^z), donc 32 unités par pixel au zoom 0 et 0,5 au zoom 6.
 *
 * Ces valeurs sont celles du jeu de tuiles gtadb (constantes `map3d6MapSize`,
 * `map3d6MapZero` et `tilesPerSide` dans maps.gtadb.org/maps3d.js).
 */

export type Extent = [number, number, number, number]

/** Demi-taille du monde, en unités de jeu. */
const HALF_WORLD = 16384

/** Emprise complète : [ouest, sud, est, nord]. */
export const MAP_EXTENT: Extent = [-HALF_WORLD, -HALF_WORLD, HALF_WORLD, HALF_WORLD]

export const TILE_SIZE = 256

/** Tuiles par côté au zoom 0. */
export const TILES_AT_ZERO = 4

export const MIN_ZOOM = 0
export const MAX_ZOOM = 6

/** Résolution (unités de jeu par pixel) de chaque niveau : 32 / 2^z. */
export const RESOLUTIONS: number[] = Array.from(
  { length: MAX_ZOOM - MIN_ZOOM + 1 },
  (_, z) => (HALF_WORLD * 2) / (TILES_AT_ZERO * 2 ** z * TILE_SIZE),
)

/**
 * Gabarit d'URL des tuiles. `{z}`, `{x}` et `{y}` sont remplacés.
 *
 * Défaut : arborescence gtadb telle quelle — le nom de fichier est `{z},{y},{x}`
 * (l'ordre y puis x), dans un dossier par zoom.
 *
 * En production on peut pointer vers un sous-domaine dédié :
 *   NEXT_PUBLIC_TILE_URL=https://tile.gta.ressegaire.com/day/{z}/{y}/{x}.jpg
 */
export const TILE_URL_TEMPLATE =
  process.env.NEXT_PUBLIC_TILE_URL ?? '/tiles/{z}/{z},{y},{x}.jpg'

export function tileUrl(z: number, x: number, y: number): string {
  return TILE_URL_TEMPLATE.replaceAll('{z}', String(z))
    .replaceAll('{x}', String(x))
    .replaceAll('{y}', String(y))
}

/** Couleur de fond quand une tuile n'existe pas (pleine mer) : #2f90b0. */
export const WATER_COLOR = '#2f90b0'
