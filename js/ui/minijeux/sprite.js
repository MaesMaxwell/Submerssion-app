/** Une case d'une planche d'images des mini-jeux (web/img/minijeux). */
import { images } from '../../contenu/images.js';
import { el } from '../dom.js';

/**
 * Élément qui montre la case `i` de `minijeux/<nom>`, à l'échelle du pixel d'art (ou `echelle`).
 * Image inconnue : un élément vide, jamais une erreur. `choisirCase(element, i)` change de case.
 */
export function sprite(nom, i = 0, classe = '') {
  const img = images[`minijeux/${nom}`];
  const n = el('span', { class: `sprite ${classe}`.trim(), 'aria-hidden': 'true' });
  if (!img) return n;
  n.setAttribute('style', `--l:${img.l};--h:${img.h};--n:${img.n};--i:${i};background-image:url('${img.src}')`);
  return n;
}

export const choisirCase = (element, i) => element.style.setProperty('--i', i);
