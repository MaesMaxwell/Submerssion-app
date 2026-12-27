/**
 * Objets spéciaux (PLAN_V6 § 2) : la moitié des îles de la route en cache un, la première fouille
 * le trouve, et on le garde toute la partie.
 */
import { melanger } from './hasard.js';

/** Vrai si l'objet est à bord. */
export const aObjet = (etat, id) => Array.isArray(etat.objets) && etat.objets.includes(id);

/** Nom affiché d'un objet, ou son identifiant s'il est inconnu. */
export const nomObjet = (contenu, id) => contenu.objets.find((o) => o.id === id)?.nom ?? id;

/** Cache 2 objets différents sur 2 des 4 îles que la route atteindra. Rend { ileId: objetId }. */
export function cacher(rng, contenu, iles) {
  const lieux = melanger(rng, iles.slice(0, 4)).slice(0, 2);
  const trouves = melanger(rng, contenu.objets.map((o) => o.id));
  return Object.fromEntries(lieux.map((ile, i) => [ile, trouves[i]]));
}

/** Première fouille de l'île : l'objet caché est trouvé à coup sûr. */
export function decouvrir(ctx) {
  const { etat, contenu } = ctx;
  const id = etat.caches?.[etat.ileActuelle];
  if (!id) return;
  delete etat.caches[etat.ileActuelle];
  if (aObjet(etat, id)) return;
  etat.objets.push(id);
  ctx.ligne(contenu.textes.objets.trouve.replace('{objet}', nomObjet(contenu, id)), 'bon', { objet: id });
}
