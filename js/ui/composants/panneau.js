/** Panneau par-dessus l'écran (journal, explications, équipage, savoirs). */
import { el, bouton } from '../dom.js';
import { icone } from './icones.js';

/** Contenu du journal, jour le plus récent en premier. */
export function journal(entrees) {
  if (!entrees.length) return [el('p', {}, 'Rien à signaler pour le moment.')];
  const jours = [...new Set(entrees.map((e) => e.jour))].reverse();
  return jours.map((j) => el('section', {},
    el('h3', {}, `Jour ${j}`),
    el('ul', { class: 'lignes' }, entrees.filter((e) => e.jour === j).map((e) => el('li', { class: e.type }, e.texte)))));
}

/** « Ce que ça veut dire » ; `bandeau` (en partie) ajoute les valeurs du moment. */
export function explications(regles, bandeau) {
  const actuel = {
    equipage: bandeau?.noms.length ? `Avec vous : ${bandeau.noms.join(', ')}.` : '',
    objet: bandeau ? `Outils à bord : ${bandeau.outils}.` : '',
    blesse: bandeau ? `Médicaments à bord : ${bandeau.medicaments}.` : '',
  };
  return regles.map((r) => el('section', { class: 'entree', 'data-cle': r.cle },
    el('h3', {}, icone(r.cle), r.titre),
    el('p', {}, r.texte),
    actuel[r.cle] ? el('p', { class: 'discret' }, actuel[r.cle]) : null));
}

/** La route : où l'on va, ce qu'il reste à faire et le temps dont on dispose. */
export function itineraire(r) {
  const n = (k, mot) => `${k} ${mot}${k > 1 ? 's' : ''}`;
  return el('ul', { class: 'lignes' }, [
    r.destination ? `Destination : ${r.destination}.` : 'Destination : pas encore choisie.',
    r.traversee ? `Cette traversée : environ ${n(r.traversee, 'jour')}.` : null,
    `Étapes faites : ${r.faites} sur ${r.total}.`,
    r.restantes ? `Il reste ${n(r.restantes, 'étape')} ; la dernière est le refuge.` : 'Le refuge est atteint.',
    r.voyage ? `Jusqu'au refuge : environ ${n(r.voyage, 'jour')} de mer.` : null,
    `Temps avant la submersion : ${n(r.jours, 'jour')}.`,
  ].filter(Boolean).map((t) => el('li', {}, t)));
}

/** Fiche des forces et des tablées : ce que l'on vaut contre le boss, et ce qui manque. */
export function fiche(boss, tablees) {
  const reste = boss ? boss.seuil - boss.total : 0;
  const forces = boss ? [
    el('p', { class: 'fiche-total' }, `${boss.total} / ${boss.seuil} points possibles aujourd'hui.`),
    boss.halte ? el('p', {}, `Dont ${boss.halte} obtenu${boss.halte > 1 ? 's' : ''} à la halte.`) : null,
    el('p', {}, boss.regle),
    boss.pistes.length ? el('p', {}, el('strong', {}, `Encore ${reste} point${reste > 1 ? 's' : ''} à trouver. Chaque piste compte seule : `),
      `${boss.pistes.join(' ; ou ')}.`) : null,
    el('ul', { class: 'forces' }, boss.forces.map((f) => el('li', { class: f.employee ? 'employee' : '' },
      el('strong', {}, `${f.nom} : ${f.points} point${f.points > 1 ? 's' : ''}${f.employee ? ' (déjà employée)' : ''}`),
      el('span', {}, `${f.valeur}${f.tablee ? ` · tablée +${f.tablee}` : ''}`),
      el('span', { class: 'discret' }, [f.prochain === null ? (f.tablee < 2 ? 'palier maximal : seule la tablée ajoute' : 'au plus haut') : `point suivant à ${f.prochain}`, `prix : ${f.prix}`].join(' · '))))),
  ] : [];
  return [
    ...forces,
    el('h3', {}, 'Tablées : 3 à bord l\'allument, 4 la complètent'),
    el('ul', { class: 'forces' }, tablees.map((t) => el('li', {},
      el('strong', {}, `${t.nom} : ${t.n} à bord${t.niveau ? ` ${t.niveau === 2 ? '★★' : '★'}` : ''}`),
      el('span', {}, `À 3 : ${t.effets[0]}. À 4 : ${t.effets[1]}.`),
      el('span', { class: 'discret' }, t.membres.map((m) => `${m.abord ? '✓ ' : ''}${m.nom}`).join(' · '))))),
  ];
}

/** Panneau modal. `boutons` remplace le bouton Fermer (confirmations). */
export function panneau(nom, contenu, fermer, boutons) {
  return el('div', { class: 'panneau', role: 'dialog', 'aria-modal': 'true', 'aria-label': nom },
    el('div', { class: 'zone' }, el('h2', { tabindex: '-1' }, nom), contenu),
    el('div', { class: 'actions' }, boutons ?? bouton('Fermer', fermer)));
}
