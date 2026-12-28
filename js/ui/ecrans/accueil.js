/** Cartes hors partie : menu et avertissement, posées sur la mer. */
import { el, bouton } from '../dom.js';

/** Carte fixe (sans glisser) : contenu puis boutons. */
const page = (contenu, actions) => el('article', { class: 'carte page' },
  el('div', { class: 'interieur' }, contenu, el('div', { class: 'actions' }, actions)));
const titre = (texte) => el('h1', { tabindex: '-1' }, texte);

/** Menu principal. */
export function menu(accueil, nav) {
  const r = accueil.resume;
  return page(
    [el('h1', { tabindex: '-1', class: 'titre-jeu' }, 'Submerssion'),
      el('p', { class: 'recit' }, 'La mer monte. Emmenez votre équipage au refuge.'),
      accueil.alerte ? el('p', { class: 'aide' }, accueil.alerte) : null],
    [accueil.enCours ? bouton('Reprendre la partie', nav.reprendre,
      r ? `Jour ${r.jour} · étape ${r.etape} sur ${r.etapes}` : '', 'principal') : null,
      bouton('Nouvelle partie', nav.nouvelle, '10 à 15 minutes', accueil.enCours ? '' : 'principal'),
      el('div', { class: 'duo' }, bouton('Comment jouer', nav.aide), bouton('Compétences', nav.savoirs)),
      nav.reglagesDuSon(),
      el('button', { type: 'button', class: 'lien', clic: nav.avertissement }, 'Avertissement')],
  );
}

/** Avertissement sur le ton du jeu. */
export function avertissement(accueil, accepter, retour) {
  return page(
    [titre('Avertissement'), accueil.avertissement.map((t) => el('p', { class: 'recit' }, t))],
    [bouton('J\'ai compris', accepter, '', 'principal'), bouton('Retour', retour)],
  );
}

/** Annonce unique d'une partie arrêtée par la mise à jour. */
export function arret(accueil, fermer) {
  return page(
    [titre('Mise à jour'), el('p', { class: 'recit' }, accueil.partieArretee)],
    [bouton('Continuer', fermer, '', 'principal')],
  );
}

/** Annonce unique : les anciens bonus sont devenus des compétences, les points sont rendus. */
export function majArbres(accueil, fermer) {
  return page(
    [titre('Mise à jour'), el('p', { class: 'recit' }, accueil.majArbres)],
    [bouton('Continuer', fermer, '', 'principal')],
  );
}

/** Annonce unique de la remise à zéro ; `fermer` efface les anciennes données. */
export function remise(accueil, fermer) {
  return page(
    [titre('Tout a coulé'), el('p', { class: 'recit' }, accueil.remiseAZero)],
    [bouton('Compris, on repart', fermer, '', 'principal')],
  );
}
