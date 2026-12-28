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

/**
 * Les planches du radeau, pleines ou creuses (design/specs/18). `avant` : bandeau précédent, pour jouer la chute
 * ou la pose d'une planche. Décor : ce qu'il dit est dans `aria-label` de celui qui le porte.
 */
export function planches(b, avant = null) {
  const perdues = avant?.radeau ?? b.radeau;
  return el('span', { class: `planches${b.radeau ? '' : ' vide'}${perdues > b.radeau ? ' saute' : ''}`, 'aria-hidden': 'true' },
    Array.from({ length: b.planchesMax }, (_, i) => {
      const pleine = i < b.radeau;
      const change = !pleine && i < perdues ? ' tombe' : pleine && i >= perdues ? ' pose' : '';
      return el('i', { class: `${pleine ? 'pleine' : 'perdue'}${change}` });
    }));
}

/** En haut, une pastille par étape (le losange est le refuge) ; dessous, le radeau. */
export function route(b, avant = null) {
  // À 0 planche : un « ! », et en mer le nombre de soirs avant de couler. Jamais la couleur seule.
  const compte = b.radeau ? '' : b.fuite === null ? '!' : b.fuite > 1 ? `! ${b.fuite} soirs` : '! ce soir';
  return [
    el('span', { class: 'etapes' }, Array.from({ length: b.ilesTotal + 1 }, (_, i) => {
      return el('i', { class: i < b.iles ? 'fait' : i === b.iles ? 'ici' : '' });
    })),
    el('span', { class: `coque${b.radeau ? '' : ' alerte'}${b.fuite === 1 ? ' ce-soir' : ''}` },
      planches(b, avant), compte ? el('b', {}, compte) : null),
  ];
}

/** Les quatre fanions de groupe : tout se lit sans toucher ; un appui ouvre le panneau du groupe (`ouvrirGroupe(id)`). */
export function reperes(vue, ouvrirGroupe) {
  return vue.tablees.map((t) => el('button', {
    type: 'button', class: `fanion niveau-${t.niveau}`, clic: () => ouvrirGroupe(t.id),
    'aria-label': `${t.nom} : ${t.n} à bord${t.niveau ? ', bonus actif' : ', aucun bonus'}.`,
  }, el('small', {}, t.court), el('b', {}, `${t.niveau}/3`)));
}
