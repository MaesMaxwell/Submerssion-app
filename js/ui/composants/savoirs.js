/** Contenu du panneau Savoirs : une liste par rang, avec le prix ou la raison du blocage. */
import { el, bouton } from '../dom.js';

const noeuds = (n, max) => el('span', { class: 'noeuds', role: 'img', 'aria-label': `niveau ${n} sur ${max}` },
  Array.from({ length: max }, (_, i) => el('span', { class: i < n ? 'noeud plein' : 'noeud' })));

/** Les savoirs pas encore découverts d'un rang tiennent en une seule ligne. */
function inconnus(n) {
  if (!n) return null;
  return el('li', { class: 'savoir discret' }, n > 1
    ? `${n} savoirs à découvrir en atteignant des îles.` : '1 savoir à découvrir en atteignant une île.');
}

function savoir(s, apprendre) {
  let geste;
  if (s.refus === 'Maîtrisé') geste = el('p', { class: 'bon' }, 'Maîtrisé');
  else {
    geste = bouton(`Apprendre (${s.cout})`, () => (s.refus ? null : apprendre(s.id)), s.refus);
    if (s.refus) geste.setAttribute('aria-disabled', 'true');
  }
  return el('li', { class: 'savoir' },
    el('p', { class: 'savoir-nom' }, el('strong', {}, s.nom), noeuds(s.niveau, s.max)),
    el('p', {}, s.description), geste);
}

/** `v` : vue des savoirs ; `apprendre(id)` et `oublier()` viennent de l'application. */
export function savoirs(v, apprendre, oublier) {
  if (!v.ouvert) {
    const barre = el('progress', { max: String(v.seuil), value: String(v.xpTotal) });
    return [el('p', {}, 'Les savoirs sont des bonus définitifs, gagnés en jouant.'),
      el('p', {}, `Ils s'ouvrent à ${v.seuil} d'expérience. Vous en avez ${v.xpTotal}.`), barre];
  }
  return [
    el('p', { class: 'xp' }, el('strong', {}, `Expérience à dépenser : ${v.xpDisponible}`)),
    el('p', { class: 'discret' }, 'Gagnée en jouant, conservée entre les parties.'),
    v.rangs.map((r) => el('section', {}, el('h3', {}, `Rang ${r.rang}`),
      el('ul', { class: 'savoirs' }, r.savoirs.filter((s) => s.connu).map((s) => savoir(s, apprendre)),
        inconnus(r.savoirs.filter((s) => !s.connu).length)))),
    el('button', { type: 'button', class: 'lien', clic: oublier }, 'Tout oublier'),
  ];
}
