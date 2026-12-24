/** HUD : quatre jauges toujours visibles et la route vers le refuge. */
import { el } from '../dom.js';
import { icone } from './icones.js';

const signe = (n) => (n > 0 ? `+${n}` : `−${-n}`);

/**
 * `b` = vue.bandeau ; `expliquer(cle)` ouvre l'aide ; `prevu` = variations certaines
 * pendant le glisser ; `avant` = bandeau précédent, pour faire sauter ce qui change.
 */
export function jauges(b, expliquer, prevu = {}, avant = null) {
  const jauge = (cle, champ, valeur, legende, alerte) => {
    const delta = prevu[cle];
    const change = avant && avant[champ] !== b[champ] ? ' saute' : '';
    return el('button', {
      type: 'button', class: `jauge${alerte ? ' alerte' : ''}${change}`, 'data-cle': cle, clic: () => expliquer(cle),
    }, el('span', { class: 'jauge-valeur' }, icone(cle), el('b', {}, String(valeur)),
      delta ? el('span', { class: 'prevu' }, signe(delta)) : null),
    el('small', {}, alerte ? `! ${legende}` : legende));
  };
  const joursCourts = b.etats.jours === 'danger';
  // Un seul libellé, accordé ; l'urgence se lit à la couleur et au « ! ».
  const jours = b.joursRestants > 1 ? 'jours restants' : 'jour restant';
  return [
    jauge('jours', 'joursRestants', b.joursRestants, jours, joursCourts),
    jauge('vivres', 'vivres', b.vivres, b.soirs ? `pour ${b.soirs} j` : 'plus de repas', b.etats.vivres === 'danger'),
    jauge('equipage', 'equipage', b.equipage, b.inaptes ? `${b.inaptes} à soigner` : 'à bord', b.inaptes > 0),
    jauge('moral', 'moral', b.moral, b.etats.moral === 'danger' ? 'très bas' : 'moral', b.etats.moral === 'danger'),
  ];
}

/** Une pastille par étape ; la dernière, en losange, est le refuge. */
export function route(b) {
  return Array.from({ length: b.ilesTotal + 1 }, (_, i) => el('i', { class: i < b.iles ? 'fait' : i === b.iles ? 'ici' : '' }));
}
