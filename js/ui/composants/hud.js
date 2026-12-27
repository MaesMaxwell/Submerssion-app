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
  const joursCourts = b.etats.jours === 'danger';
  // Un seul libellé, accordé ; l'urgence se lit à la couleur et au « ! ».
  const jours = b.joursRestants > 1 ? 'jours restants' : 'jour restant';
  return [
    jauge('jours', 'joursRestants', b.joursRestants, jours, joursCourts),
    jauge('vivres', 'vivres', b.vivres, b.soirs ? `${b.soirs} repas` : 'plus de repas', b.etats.vivres === 'danger'),
    jauge('equipage', 'equipage', b.equipage, b.inaptes ? `${b.inaptes} à soigner` : 'à bord', b.inaptes > 0),
    // Sans personne à bord, le moral n'existe plus.
    jauge('moral', 'moral', b.equipage ? b.moral : '—', b.equipage && b.etats.moral === 'danger' ? 'très bas' : 'moral',
      b.equipage && b.etats.moral === 'danger'),
  ];
}

/** Une pastille par étape ; la plus grosse est la tempête, le losange le refuge. */
export function route(b) {
  return Array.from({ length: b.ilesTotal + 1 }, (_, i) => {
    const classes = [i < b.iles ? 'fait' : i === b.iles ? 'ici' : '', i === b.etapeTempete ? 'orage' : ''];
    return el('i', { class: classes.join(' ').trim() });
  });
}

/**
 * La pastille de la tempête (« Tempête dans 2 îles ») et les quatre fanions de groupe.
 * Tout se lit sans toucher ; un appui sur la pastille dit ce que chaque groupe y fera
 * (`ouvrir`), un appui sur un fanion le panneau de son groupe (`ouvrirGroupe(id)`).
 */
export function reperes(vue, ouvrir, ouvrirGroupe) {
  const o = vue.orage;
  const pastille = o ? el('button', {
    type: 'button', class: 'pastille', clic: ouvrir, 'aria-label': `Tempête ${o.quand}. Ce que fait chaque groupe.`,
  }, el('small', {}, 'Tempête'), el('b', {}, o.quand)) : null;
  const fanions = vue.tablees.map((t) => el('button', {
    type: 'button', class: `fanion niveau-${t.niveau}`, clic: () => ouvrirGroupe(t.id),
    'aria-label': `${t.nom} : ${t.n} à bord${t.niveau ? ', bonus actif' : ', aucun bonus'}.`,
  }, el('small', {}, t.court), el('b', {}, t.niveau ? `${t.n} ${'★'.repeat(t.niveau)}` : `${t.n}`)));
  return [pastille, ...fanions].filter(Boolean);
}
