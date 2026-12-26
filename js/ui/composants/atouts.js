/** Les règles du boss : barème des atouts et exemple chiffré (`r` vient de moteur/vue.js). */
import { el } from '../dom.js';

/** Un atout par ligne : ce qui compte, les quatre paliers et ce qu'il coûte. */
const tableau = (atouts) => el('ul', { class: 'atouts' }, atouts.map((a) => el('li', {},
  el('strong', {}, a.nom), ` (${a.compte}) `,
  el('b', {}, a.paliers.join(' / ')),
  el('span', { class: 'discret' }, ` · coût : ${a.cout}`))));

/** L'exemple chiffré, ou rien si le boss n'en a pas. */
export const exemple = (r) => (r.exemple.length
  ? el('div', { class: 'exemple' }, el('strong', {}, 'Exemple'), r.exemple.map((t) => el('p', {}, t))) : null);

/** « Comment marquer » : la 2e carte d'annonce. */
export const regleAtouts = (r) => el('div', { class: 'regle-atouts' },
  el('p', {}, el('strong', {}, '1 / 2 / 3 / 4 points :')), tableau(r.atouts), el('p', {}, r.groupes), exemple(r));

/** Tout le boss d'un coup, pour le relire depuis les atouts. */
export const reglesCompletes = (r) => el('div', {},
  [r.seuil, r.peage, r.force].map((t) => el('p', {}, t)), regleAtouts(r));
