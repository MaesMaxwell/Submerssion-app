/** Les deux boutons du son (PLAN_V6 § 8) : musique, bruitages. */
import { el, bouton } from '../dom.js';

const LIBELLES = { musique: 'Musique', bruitages: 'Bruitages' };

/**
 * `etat()` : { musique, bruitages } du moment ; `basculer(cle)` enregistre l'inverse.
 * Chaque bouton dit son état en toutes lettres et se met à jour sur place.
 */
export function boutonsSon(etat, basculer) {
  return el('div', { class: 'duo son' }, Object.keys(LIBELLES).map((cle) => {
    const texte = () => `${LIBELLES[cle]} : ${etat()[cle] ? 'oui' : 'non'}`;
    const b = bouton(texte(), () => {
      basculer(cle);
      b.querySelector('.action-libelle').textContent = texte();
      b.setAttribute('aria-pressed', String(etat()[cle]));
    });
    b.setAttribute('aria-pressed', String(etat()[cle]));
    return b;
  }));
}

/** « Mini-jeux : jouer / toujours passer » (design/mini-jeux.md § 4). `etat()` : 'jouer' ou 'passer'. */
export function boutonMiniJeux(etat, basculer) {
  const texte = () => `Mini-jeux : ${etat() === 'passer' ? 'toujours passer' : 'jouer'}`;
  const b = bouton(texte(), () => {
    basculer();
    b.querySelector('.action-libelle').textContent = texte();
  });
  return b;
}
