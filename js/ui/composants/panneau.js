/** Panneau par-dessus l'écran (journal, explications, équipage, savoirs). */
import { el, bouton } from '../dom.js';
import { icone } from './icones.js';
import { planches } from './hud.js';

/** Contenu du journal, jour le plus récent en premier. */
export function journal(entrees) {
  if (!entrees.length) return [el('p', {}, 'Rien à signaler pour le moment.')];
  const jours = [...new Set(entrees.map((e) => e.jour))].reverse();
  return jours.map((j) => el('section', {},
    el('h3', {}, `Jour ${j}`),
    el('ul', { class: 'lignes' }, entrees.filter((e) => e.jour === j).map((e) => el('li', { class: e.type }, e.texte)))));
}

/** « Comment jouer » ; `bandeau` (en partie) ajoute les valeurs du moment. */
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

/** Panneau d'une jauge ; `f` vient de vue.jauges. L'aide complète reste dans le menu. */
export function ficheJauge(f) {
  const liste = (lignes) => el('ul', { class: 'lignes' }, lignes.map((t) => el('li', {}, t)));
  return [el('p', { class: 'fiche-total' }, f.valeur),
    el('h3', {}, 'Ce que ça change'), liste(f.effets),
    el('h3', {}, f.titreHausse), liste(f.hausse),
    el('p', { class: 'discret' }, 'Toutes les règles : menu « … », puis « Aide ».')];
}

/** Force du bonus d'un groupe, sur 3 : au-delà de 3 personnes, rien de plus. */
const force = (niveau) => `Bonus ${niveau}/3${niveau === 3 ? ' (maximum)' : ''}`;
/** Les trois niveaux d'un groupe, celui en cours en gras. */
const niveaux = (t) => t.effets.map((e, i) => el(i + 1 === t.niveau ? 'b' : 'span', {}, `À ${i + 1} : ${e} `));

/** Panneau d'un groupe (`t` vient de vue.tablees) ; `tout()` ouvre la liste de tous les groupes. */
export function ficheGroupe(t, tout) {
  return [el('p', { class: 'fiche-total' }, `${t.n} à bord. ${force(t.niveau)}.`),
    el('ul', { class: 'lignes' },
      t.effets.map((e, i) => el('li', {}, `À ${i + 1} : ${e}`))),
    el('h3', {}, 'Qui en fait partie'),
    el('ul', { class: 'lignes' }, t.membres.map((m) => el('li', {}, m.abord ? `${m.nom} (à bord)` : m.nom))),
    el('button', { type: 'button', class: 'lien', clic: tout }, 'Voir tous les groupes')];
}

/** Le radeau, en tête du panneau de la route ; `r` vient de vue.route.radeau. */
export function ficheRadeau(r) {
  return el('section', { class: 'fiche-radeau' },
    planches({ radeau: r.planches, planchesMax: r.max }),
    el('p', { class: 'fiche-total' }, r.titre),
    el('ul', { class: 'lignes' }, r.phrases.map((t) => el('li', {}, t))));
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
    // Grande carte : la marge, ou le retard annoncé.
    r.voyage ? (r.jours >= r.voyage ? `Vous avez ${n(r.jours - r.voyage, 'jour')} d'avance.` : `Il vous manque ${n(r.voyage - r.jours, 'jour')}.`) : null,
    `Avant que l'eau recouvre tout : ${n(r.jours, 'jour')}.`,
  ].filter(Boolean).map((t) => el('li', {}, t)));
}

/**
 * « Les groupes » (design/specs/17) : un bouton par groupe (sa fiche), la règle, puis les six combos.
 * `combos` vient de vue.combos, déjà trié ; « Allumé » est écrit, pas seulement coloré.
 */
export function groupesEtCombos(tablees, combos, regle, ouvrirGroupe) {
  return [el('div', { class: 'groupes-boutons' }, tablees.map((t) => el('button', {
    type: 'button', class: 'groupe-bouton', clic: () => ouvrirGroupe(t.id),
  }, el('strong', {}, t.nom), el('span', {}, `${Math.min(t.n, 3)}/3`)))),
  el('p', { class: 'regle-combos' }, regle),
  el('ul', { class: 'combos' }, combos.map((c) => el('li', { class: c.actif ? 'allume' : '' },
    el('p', { class: 'combo-nom' }, el('strong', {}, c.actif ? `${c.etat.toUpperCase()} · ${c.nom}` : c.nom), el('span', {}, c.avec)),
    el('p', {}, c.texte),
    c.actif ? null : el('p', { class: 'discret' }, c.manque))))];
}

/** Panneau modal. `boutons` remplace le bouton Fermer (confirmations). */
export function panneau(nom, contenu, fermer, boutons) {
  return el('div', { class: 'panneau', role: 'dialog', 'aria-modal': 'true', 'aria-label': nom },
    el('div', { class: 'zone' }, el('h2', { tabindex: '-1' }, nom), contenu),
    el('div', { class: 'actions' }, boutons ?? bouton('Fermer', fermer)));
}
