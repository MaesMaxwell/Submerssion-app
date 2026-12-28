/**
 * Lit le bonus du chef et les « petits plus » des personnes à bord (contenu/chefs.js).
 * Le bonus du chef et le plus ne valent que tant que la personne est à bord (PLAN_V6 § 3) :
 * le chef mort, son bonus est perdu ; ses dons du départ (rations, médicaments, jour) restent acquis.
 * Les deux se cumulent.
 */

import { atout } from './competences.js';

/** Valeur du bonus de chef de cette clé, ou 0 (autre clé, ou chef qui n'est plus à bord). */
export function bonusChef(etat, contenu, cle) {
  // La relève : le bonus reste après la mort du chef.
  if (!etat.equipage.some((m) => m.id === etat.chef) && !atout(etat, contenu, 'releve')) return 0;
  const c = contenu.chefs.find((x) => x.id === etat.chef);
  return c?.cle === cle ? c.valeur : 0;
}

/** Somme des « plus » de cette clé parmi les personnes à bord (0 sans personne concernée). */
export const plusABord = (etat, contenu, cle) => contenu.plus
  .filter((p) => p.cle === cle && etat.equipage.some((m) => m.id === p.id))
  .reduce((s, p) => s + p.valeur, 0);

/** Le « plus » d'une personne, ou null. */
export const plusDe = (contenu, id) => contenu.plus.find((p) => p.id === id) ?? null;
