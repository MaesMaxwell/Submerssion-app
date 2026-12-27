/**
 * Où flotte le radeau à l'écran : la mer monte avec les jours et ne redescend pas.
 * La hauteur se déduit du jour seul : même place à terre, en mer, de nuit et après
 * un rechargement. Fonctions pures, communes au pixel art et au SVG de secours.
 */
export const MONTEE_MAX = 283;
/** Flottaison en fraction de la hauteur d'écran : premier jour, puis dernier. */
const DEPART = 0.44; // sous les repères, et au-dessus d'une carte ordinaire
const DERNIER = 0.21; // le radeau touche le haut, à moitié derrière les repères
const SORTIE = -24; // temps écoulé : entièrement hors de l'écran (px CSS)

const borner = (v) => Math.min(1, Math.max(0, v));
const melange = (a, b, k) => a + (b - a) * k;

/**
 * Hauteur d'eau au jour `jour` sur `total` : 0 au premier jour, MONTEE_MAX au
 * dernier ; le double quand le temps est écoulé (le radeau sort de l'écran).
 */
export const hauteurEau = (jour, total) => (jour > total ? 2 * MONTEE_MAX
  : borner((jour - 1) / Math.max(1, total - 1)) * MONTEE_MAX);

/** Ordonnée (px CSS) de la flottaison pour un écran de `H` de haut et une eau `eau`. */
export function flottaison(H, eau) {
  if (eau <= MONTEE_MAX) return melange(H * DEPART, H * DERNIER, borner(eau / MONTEE_MAX));
  return melange(H * DERNIER, SORTIE, borner(eau / MONTEE_MAX - 1));
}
