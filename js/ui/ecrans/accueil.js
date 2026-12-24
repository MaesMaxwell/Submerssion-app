/** Cartes hors partie : menu, avertissement et choix de difficulté, posées sur la mer. */
import { el, bouton } from '../dom.js';

const NOMS = { facile: 'Facile', normal: 'Normal', difficile: 'Difficile' };

/** Carte fixe (sans glisser) : contenu puis boutons. */
const page = (contenu, actions) => el('article', { class: 'carte page' },
  el('div', { class: 'interieur' }, contenu, el('div', { class: 'actions' }, actions)));
const titre = (texte) => el('h1', { tabindex: '-1' }, texte);

/** Menu principal. */
export function menu(accueil, nav) {
  const r = accueil.resume;
  return page(
    [titre('Submerssion'),
      el('p', { class: 'recit' }, 'La mer monte. Menez votre équipage au refuge.'),
      accueil.alerte ? el('p', { class: 'aide' }, accueil.alerte) : null],
    [accueil.enCours ? bouton('Reprendre la partie', nav.reprendre,
      r ? `Jour ${r.jour} · étape ${r.etape} sur ${r.etapes} · ${NOMS[r.difficulte]}` : '', 'principal') : null,
      bouton('Nouvelle partie', nav.nouvelle, '10 à 15 minutes', accueil.enCours ? '' : 'principal'),
      el('div', { class: 'duo' }, bouton('Comment jouer', nav.aide), bouton('Savoirs', nav.savoirs)),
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

const DIFFICULTES = [
  ['facile', 'Facile', 'Effets chiffrés. Conseillé.'],
  ['normal', 'Normal', 'Effets décrits sans chiffres.'],
  ['difficile', 'Difficile', 'Effets inconnus.'],
];

/** Choix de la difficulté, avec ce qu'elle change. */
export function difficulte(accueil, choisir, retour) {
  return page(
    [titre('Quelle traversée\u00a0?')],
    [DIFFICULTES.map(([cle, nom, phrase]) => {
      const d = accueil.difficultes[cle];
      return bouton(nom, () => choisir(cle), `${phrase} ${d.equipage} à bord · ${d.vivres} vivres · ${d.jours} jours`);
    }), el('button', { type: 'button', class: 'lien', clic: retour }, 'Retour')],
  );
}
