/** Écrans hors partie : menu, avertissement et choix de difficulté. */
import { el, bouton, ecran, titre } from '../dom.js';
import { scene } from '../composants/scene.js';

const SCENE_MENU = { lieu: 'mer', moment: 'jour', decor: null, equipage: 6 };
const NOMS = { facile: 'Facile', normal: 'Normal', difficile: 'Difficile' };

/** Menu principal. */
export function menu(accueil, nav) {
  const r = accueil.resume;
  return ecran(
    [scene(SCENE_MENU), titre('Submerssion'),
      el('p', { class: 'accroche' }, 'Menez votre équipage au refuge avant que la mer recouvre tout.'),
      accueil.alerte ? el('p', { class: 'situation juste' }, accueil.alerte) : null,
      el('p', { class: 'discret' }, 'Version 1.0 · partie de 10 à 15 minutes, enregistrée sur cet appareil.')],
    [accueil.enCours ? bouton('Reprendre la partie', nav.reprendre,
      r ? `Jour ${r.jour} · étape ${r.etape} sur ${r.etapes} · ${NOMS[r.difficulte]}` : '', 'principal') : null,
      bouton('Nouvelle partie', nav.nouvelle, '', accueil.enCours ? '' : 'principal'),
      el('div', { class: 'duo' },
        bouton('Comment jouer', nav.aide), bouton('Savoirs', nav.savoirs)),
      el('button', { type: 'button', class: 'lien', clic: nav.avertissement }, 'Avertissement')],
  );
}

/** Avertissement sur le ton du jeu. */
export function avertissement(accueil, accepter, retour) {
  return ecran(
    [titre('Avertissement'), accueil.avertissement.map((t) => el('p', {}, t))],
    [bouton('J\'ai compris', accepter, '', 'principal'), bouton('Retour', retour)],
  );
}

const DIFFICULTES = [
  ['facile', 'Facile', 'Pour découvrir. Les effets des choix sont chiffrés.'],
  ['normal', 'Normal', 'Les effets sont décrits sans chiffres.'],
  ['difficile', 'Difficile', 'Vous choisissez sans connaître les effets.'],
];

/** Choix de la difficulté, avec ce qu'elle change. */
export function difficulte(accueil, choisir, retour) {
  return ecran(
    [titre('Quelle traversée ?')],
    [DIFFICULTES.map(([cle, nom, phrase]) => {
      const d = accueil.difficultes[cle];
      return el('button', { type: 'button', class: 'action planche', clic: () => choisir(cle) },
        el('span', { class: 'planche-titre' }, el('span', {}, nom),
          cle === 'facile' ? el('span', { class: 'conseille' }, 'Conseillé') : null),
        el('span', {}, phrase),
        el('span', { class: 'action-detail' }, `${d.equipage} personnes · ${d.vivres} vivres · ${d.jours} jours`));
    }), el('button', { type: 'button', class: 'lien', clic: retour }, 'Retour')],
  );
}
