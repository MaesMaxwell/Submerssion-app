/** Construction du DOM : le texte passe toujours par des nœuds texte, jamais par du HTML. */
import { logErreur } from '../commun/journal.js';

/** Gestionnaire confiné : une erreur dans un clic est loguée, jamais propagée. */
const confiner = (action) => (evenement) => {
  try {
    action(evenement);
  } catch (erreur) {
    logErreur('ui.evenement', 'action impossible', evenement?.type ?? null, erreur);
  }
};

/** Pose un écouteur confiné sur un élément ; `options` : celles de `addEventListener` (passive, capture). */
export const surEvenement = (noeud, type, action, options) => noeud.addEventListener(type, confiner(action), options);

/** Crée un élément ; `attrs.clic` pose un écouteur, les autres clés sont des attributs. */
export function el(balise, attrs = {}, ...enfants) {
  const noeud = document.createElement(balise);
  for (const [cle, valeur] of Object.entries(attrs)) {
    if (cle === 'clic') noeud.addEventListener('click', confiner(valeur));
    else noeud.setAttribute(cle, valeur);
  }
  noeud.append(...enfants.flat(Infinity).filter((e) => e !== null && e !== undefined && e !== ''));
  return noeud;
}

/** Bouton d'action : libellé et, dessous, sa conséquence. */
export function bouton(libelle, clic, detail = '', classe = '') {
  return el('button', { type: 'button', class: `action ${classe}`.trim(), clic },
    el('span', { class: 'action-libelle' }, libelle),
    detail ? el('span', { class: 'action-detail' }, detail) : null);
}

/** Écran standard : zone de lecture qui défile et actions en bas. */
export function ecran(zone, actions) {
  return el('main', { class: 'ecran' },
    el('div', { class: 'zone' }, zone),
    el('div', { class: 'actions' }, actions));
}

/** Titre d'écran, focalisable. */
export const titre = (texte) => el('h1', { tabindex: '-1' }, texte);
