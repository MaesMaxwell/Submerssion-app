/**
 * Lit le bonus du chef et les « petits plus » des personnes à bord (contenu/chefs.js).
 * Le bonus du chef dure toute la partie, même après sa mort ; un plus demande d'être à bord.
 * Les deux se cumulent.
 */

/** Valeur du bonus de chef de cette clé, ou 0. */
export function bonusChef(etat, contenu, cle) {
  const c = contenu.chefs.find((x) => x.id === etat.chef);
  return c?.cle === cle ? c.valeur : 0;
}

/** Somme des « plus » de cette clé parmi les personnes à bord (0 sans personne concernée). */
export const plusABord = (etat, contenu, cle) => contenu.plus
  .filter((p) => p.cle === cle && etat.equipage.some((m) => m.id === p.id))
  .reduce((s, p) => s + p.valeur, 0);

/** Le « plus » d'une personne, ou null. */
export const plusDe = (contenu, id) => contenu.plus.find((p) => p.id === id) ?? null;
