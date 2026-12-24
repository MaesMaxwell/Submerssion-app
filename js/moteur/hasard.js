/**
 * Hasard reproductible (mulberry32). L'état du générateur est un entier 32 bits
 * rangé dans `porteur.hasard`, donc sauvegardé avec la partie (ARCHI § 3.3).
 * Toutes les autres fonctions reçoivent `rng`, une fonction renvoyant [0;1[.
 */

/** Avance le générateur de `porteur` et renvoie un réel dans [0;1[. */
export function suivant(porteur) {
  porteur.hasard = (porteur.hasard + 0x6d2b79f5) | 0;
  let t = porteur.hasard;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Entier uniforme entre a et b, bornes incluses : U{a..b}. */
export const entier = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));

/** Réel uniforme entre a et b : U(a;b). */
export const reel = (rng, a, b) => a + rng() * (b - a);

/** Vrai avec la probabilité p. Ne consomme aucun tirage si l'issue est certaine. */
export function chance(rng, p) {
  if (p <= 0) return false;
  if (p >= 1) return true;
  return rng() < p;
}

/** Élément uniforme d'une liste non vide. */
export const choisir = (rng, liste) => liste[Math.floor(rng() * liste.length)];

/** Élément d'une liste non vide, tiré proportionnellement à poids(élément). */
export function pondere(rng, liste, poids) {
  const valeurs = liste.map((e) => Math.max(0, poids(e)));
  let reste = rng() * valeurs.reduce((s, v) => s + v, 0);
  for (let i = 0; i < liste.length; i += 1) {
    reste -= valeurs[i];
    if (reste < 0) return liste[i];
  }
  return liste[liste.length - 1];
}

/** Copie mélangée (Fisher-Yates) ; la liste reçue n'est pas modifiée. */
export function melanger(rng, liste) {
  const copie = [...liste];
  for (let i = copie.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copie[i], copie[j]] = [copie[j], copie[i]];
  }
  return copie;
}
