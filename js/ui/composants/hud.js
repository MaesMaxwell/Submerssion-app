/** HUD : quatre jauges toujours visibles et la route vers le refuge. */
import { el } from '../dom.js';
import { icone } from './icones.js';

const signe = (n) => (n > 0 ? `+${n}` : `−${-n}`);

/**
 * `b` = vue.bandeau ; `ouvrir(cle)` ouvre le panneau de la jauge touchée ; `prevu` = variations certaines
 * pendant le glisser ; `avant` = bandeau précédent, pour faire sauter ce qui change.
 */
export function jauges(b, ouvrir, prevu = {}, avant = null) {
  const jauge = (cle, champ, valeur, legende, alerte) => {
    const delta = prevu[cle];
    const change = avant && avant[champ] !== b[champ] ? ' saute' : '';
    return el('button', {
      type: 'button', class: `jauge${alerte ? ' alerte' : ''}${change}`, 'data-cle': cle, clic: () => ouvrir(cle),
    }, el('span', { class: 'jauge-valeur' }, icone(cle), el('b', {}, String(valeur)),
      delta ? el('span', { class: 'prevu' }, signe(delta)) : null),
    el('small', {}, alerte ? `! ${legende}` : legende));
  };
  // Sous le nombre, le libellé seul ; l'urgence se lit à la couleur et au « ! ».
  const jours = b.joursRestants > 1 ? 'jours restants' : 'jour restant';
  return [
    jauge('jours', 'joursRestants', b.joursRestants, jours, b.etats.jours === 'danger'),
    jauge('vivres', 'vivres', `${b.vivres}`, b.soirs ? `${b.soirs} soir${b.soirs > 1 ? 's' : ''}` : 'rien ce soir',
      b.etats.vivres === 'danger'),
    jauge('equipage', 'equipage', b.equipage, b.inaptes ? `${b.inaptes} à soigner` : 'à bord', b.inaptes > 0),
    // Sans personne à bord, le moral n'existe plus.
    jauge('moral', 'moral', b.equipage ? b.moral : '—', b.equipage && b.etats.moral === 'danger' ? 'très bas' : 'moral',
      b.equipage && b.etats.moral === 'danger'),
  ];
}

/** Une pastille par étape ; le losange est le refuge. */
export function route(b) {
  return Array.from({ length: b.ilesTotal + 1 }, (_, i) => {
    return el('i', { class: i < b.iles ? 'fait' : i === b.iles ? 'ici' : '' });
  });
}

/** Les quatre fanions de groupe : tout se lit sans toucher ; un appui ouvre le panneau du groupe (`ouvrirGroupe(id)`). */
export function reperes(vue, ouvrirGroupe) {
  return vue.tablees.map((t) => el('button', {
    type: 'button', class: `fanion niveau-${t.niveau}`, clic: () => ouvrirGroupe(t.id),
    'aria-label': `${t.nom} : ${t.n} à bord${t.niveau ? ', bonus actif' : ', aucun bonus'}.`,
  }, el('small', {}, t.court), el('b', {}, `${t.niveau}/3`)));
}
