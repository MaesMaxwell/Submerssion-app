/**
 * Objets spéciaux (PLAN_V6 § 2) : la moitié des îles de la route en cache un, la première fouille
 * le trouve, et on le garde toute la partie.
 */
import { melanger } from './hasard.js';
import { atout } from './competences.js';
import { manquantes, reparer } from './radeau.js';

/** Écrans du soir où l'atelier peut servir. */
const SOIRS = ['rapport', 'arrivee'];

/** L'atelier : ce choix remet le radeau à neuf au lieu de fabriquer un objet. */
export const RADEAU = 'radeau';

/**
 * L'atelier : ce qu'on peut faire maintenant (liste vide hors d'un soir ou une fois servi). Le radeau à neuf
 * d'abord, s'il manque une planche, puis les objets qu'on n'a pas.
 */
export function fabricables(etat, contenu) {
  if (!SOIRS.includes(etat.ecran?.type) || etat.usages?.atelier || !atout(etat, contenu, 'lAtelier')) return [];
  const neuf = manquantes(etat) ? [{ id: RADEAU, nom: contenu.textes.radeau.atelier.choix }] : [];
  return [...neuf, ...contenu.objets.filter((o) => !aObjet(etat, o.id))];
}

/** Fabrique l'objet `id`, ou remet le radeau à neuf (l'appelant a vérifié `fabricables`). Une fois par partie. */
export function fabriquer(ctx, id) {
  ctx.etat.usages = { ...ctx.etat.usages, atelier: true };
  if (id === RADEAU) {
    reparer(ctx, manquantes(ctx.etat));
    ctx.ligne(ctx.contenu.textes.radeau.atelier.fait, 'bon');
    return;
  }
  ctx.etat.objets.push(id);
  ctx.ligne(`L'atelier fabrique un objet : ${nomObjet(ctx.contenu, id)}.`, 'bon', { objet: id });
}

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
