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
    jauge('vivres', 'vivres', b.vivres, b.soirs ? `${b.soirs} repas` : 'plus de repas', b.etats.vivres === 'danger'),
    jauge('equipage', 'equipage', b.equipage, b.inaptes ? `${b.inaptes} à soigner` : 'à bord', b.inaptes > 0),
    // Sans personne à bord, le moral n'existe plus.
    jauge('moral', 'moral', b.equipage ? b.moral : '—', b.equipage && b.etats.moral === 'danger' ? 'très bas' : 'moral',
      b.equipage && b.etats.moral === 'danger'),
  ];
}

/** Une pastille par étape ; la plus grosse est le boss, le losange le refuge. */
export function route(b) {
  return Array.from({ length: b.ilesTotal + 1 }, (_, i) => {
    const classes = [i < b.iles ? 'fait' : i === b.iles ? 'ici' : '', i === b.etapeBoss ? 'boss' : ''];
    return el('i', { class: classes.join(' ').trim() });
  });
}

/**
 * La pastille du boss (« Vos points 4/10 ») et les quatre fanions de groupe.
 * Tout se lit sans toucher ; un appui ouvre la fiche.
 */
export function reperes(vue, ouvrir) {
  const b = vue.boss;
  const pastille = b ? el('button', {
    type: 'button', class: `pastille ${b.total >= b.seuil ? 'pret' : 'court'}`, clic: ouvrir,
    'aria-label': `Contre la ${b.court} : ${b.total} point${b.total > 1 ? 's' : ''} sur ${b.seuil} si vous y allez maintenant. Voir les atouts.`,
  }, el('small', {}, 'Vos points'), el('b', {}, `${b.total}/${b.seuil}`)) : null;
  const fanions = vue.tablees.map((t) => el('button', {
    type: 'button', class: `fanion niveau-${t.niveau}`, clic: ouvrir,
    'aria-label': `${t.nom} : ${t.n} à bord${t.niveau ? ', bonus actif' : ', il en faut 3'}.`,
  }, el('small', {}, t.court), el('b', {}, t.niveau ? `${t.n} ${t.niveau === 2 ? '★★' : '★'}` : `${t.n}/3`)));
  return [pastille, ...fanions].filter(Boolean);
}
