/** Bandeau : route, règle des jours, trois tuiles. Chaque zone ouvre son explication. */
import { el } from '../dom.js';
import { icone } from './icones.js';

const MARQUE = { juste: 'attention', danger: 'danger' };

/** Route : une bouée par étape, le radeau dessus, le drapeau au bout. */
function route(b) {
  const points = [];
  for (let i = 0; i < b.ilesTotal; i += 1) points.push(el('span', { class: i <= b.iles ? 'bouee passee' : 'bouee' }));
  const radeau = el('span', { class: 'radeau' });
  radeau.style.left = `${(100 * Math.min(b.ilesTotal, b.iles + b.progresEtape)) / b.ilesTotal}%`;
  return el('span', { class: 'route' }, points, el('span', { class: 'arrivee' }, icone('refuge')), radeau);
}

/** `expliquer(cle)` ouvre le panneau ; `avant` = bandeau précédent, pour signaler ce qui change. */
export function bandeau(b, expliquer, avant) {
  const tuile = (cle, nom, valeur, note, etat = 'ok') => {
    const change = avant && avant[cle] !== b[cle] ? ' change' : '';
    return el('button', { type: 'button', class: `tuile ${etat}${change}`, clic: () => expliquer(cle) },
      el('span', { class: 'tuile-nom' }, icone(MARQUE[etat] ?? cle), nom),
      el('strong', {}, String(valeur)),
      el('span', { class: 'tuile-note' }, note));
  };
  const crans = [];
  for (let i = 0; i < b.joursTotal; i += 1) {
    crans.push(el('span', { class: i < b.joursTotal - b.joursRestants ? 'cran noye' : 'cran' }));
  }
  const restant = b.ilesTotal - b.iles;
  return el('header', { class: 'bandeau' },
    el('button', {
      type: 'button', class: 'trajet', clic: () => expliquer('refuge'),
      'aria-label': `${b.iles} étapes sur ${b.ilesTotal} parcourues`,
    }, route(b), el('span', { class: 'reste' }, restant > 1 ? `Encore ${restant} étapes` : 'Dernière étape')),
    el('button', { type: 'button', class: `regle ${b.etats.jours}`, clic: () => expliquer('jours') },
      el('span', { class: 'crans' }, crans),
      el('span', { class: 'phrase' }, MARQUE[b.etats.jours] ? icone(MARQUE[b.etats.jours]) : null, b.phraseJours)),
    el('div', { class: 'tuiles' },
      tuile('vivres', 'Vivres', b.vivres,
        b.soirs ? `pour ${b.soirs} jour${b.soirs > 1 ? 's' : ''}` : 'plus rien', b.etats.vivres),
      tuile('equipage', 'À bord', b.equipage,
        b.inaptes ? `${b.inaptes} à soigner` : 'en forme',
        b.inaptes ? 'juste' : 'ok'),
      tuile('moral', 'Moral', b.moral, b.moralLibelle, b.etats.moral)));
}
