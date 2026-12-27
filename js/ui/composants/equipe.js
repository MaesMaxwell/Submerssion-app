/** Contenu du panneau Équipage : une ligne par personne, dépliable. */
import { el, bouton, surEvenement } from '../dom.js';
import { icone } from './icones.js';
import { visage } from '../dessins/personnages.js';
import { fond } from '../scene/pixels.js';

function jauge(moral) {
  const barre = el('span', { class: 'jauge', 'aria-hidden': 'true' }, el('span', {}));
  barre.firstChild.style.width = `${moral}%`;
  return barre;
}

const geste = (libelle, g, clic) => {
  const b = bouton(libelle, () => (g.possible ? clic() : null), g.raison);
  if (!g.possible) b.setAttribute('aria-disabled', 'true');
  return b;
};

/** En tête du panneau : les objets gardés toute la partie, avec leur logo. */
export function objetsABord(objets) {
  if (!objets?.length) return el('p', { class: 'discret' }, 'Objets : aucun. Fouillez les îles.');
  return el('div', { class: 'objets-a-bord' }, el('p', {}, el('strong', {}, 'Objets')),
    el('ul', {}, objets.map((o) => {
      const style = fond(`objets/${o.id}`);
      return el('li', {}, style ? el('span', { class: 'logo-objet', style, 'aria-hidden': 'true' }) : null,
        el('span', {}, el('strong', {}, o.nom), ` · ${o.texte}`));
    })));
}

/** `ouverts` garde les fiches dépliées d'un affichage à l'autre. */
export function equipage(membres, ouverts, envoyer) {
  return el('ul', { class: 'equipe' }, membres.map((m) => {
    const fiche = el('details', ouverts.has(m.id) ? { open: '' } : {},
      el('summary', {},
        visage(m.id),
        el('span', { class: 'membre-texte' },
          el('span', { class: 'membre-nom' }, el('strong', {}, m.nom), m.talent ? ` · ${m.talent}` : ''),
          el('span', { class: 'membre-etat' },
            el('span', { class: m.inapte ? 'mauvais' : 'discret' }, m.inapte ? icone('blesse') : null, m.etat),
            el('span', {}, `Moral ${m.moral}`, jauge(m.moral))))),
      el('p', {}, m.talentEffet),
      m.particularites ? el('p', {}, `En particulier : ${m.particularites}.`) : null,
      el('p', { class: 'discret' }, `Caractère : ${m.traits}.`),
      m.souvenirs.length ? el('ul', { class: 'lignes' }, m.souvenirs.map((s) => el('li', {}, s))) : null,
      el('div', { class: 'membre-gestes' },
        geste('Encourager', m.encourager, () => envoyer({ type: 'ENCOURAGER', id: m.id })),
        m.soigner ? geste('Soigner', m.soigner, () => envoyer({ type: 'SOIGNER', id: m.id })) : null));
    surEvenement(fiche, 'toggle', () => (fiche.open ? ouverts.add(m.id) : ouverts.delete(m.id)));
    return el('li', {}, fiche);
  }));
}
