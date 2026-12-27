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

/** Étoiles d'un groupe : une par niveau de bonus. */
const etoiles = (niveau) => (niveau ? ` ${'★'.repeat(niveau)}` : '');
/** Les trois niveaux d'un groupe, celui en cours en gras. */
const niveaux = (t) => t.effets.map((e, i) => el(i + 1 === t.niveau ? 'b' : 'span', {}, `À ${i + 1} : ${e} `));

/** Panneau d'un groupe (`t` vient de vue.tablees) ; `tout()` ouvre la liste de tous les groupes. */
export function ficheGroupe(t, tout) {
  return [el('p', { class: 'fiche-total' }, `${t.n} à bord${etoiles(t.niveau)}.`),
    el('ul', { class: 'lignes' },
      t.effets.map((e, i) => el('li', {}, `À ${i + 1} : ${e}`)),
      el('li', {}, `Dans la tempête : ${t.tempete}`)),
    el('h3', {}, 'Qui en fait partie'),
    el('ul', { class: 'lignes' }, t.membres.map((m) => el('li', {}, m.abord ? `${m.nom} (à bord)` : m.nom))),
    el('button', { type: 'button', class: 'lien', clic: tout }, 'Voir tous les groupes')];
}

/** La grande tempête : ce que chaque groupe saura y faire et qui est à bord. Aucun problème n'est révélé. */
export function ficheTempete(orage) {
  return [el('p', { class: 'fiche-total' }, '4 problèmes vous attendent. Vous les verrez le moment venu.'),
    el('ul', { class: 'forces' }, orage.groupes.map((g) => el('li', {},
      el('strong', {}, `${g.nom} : ${g.phrase}`),
      el('span', { class: 'discret' }, g.aBord.length ? `À bord : ${g.aBord.join(', ')}.` : 'Personne à bord.'))))];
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
    `Avant que l'eau recouvre tout : ${n(r.jours, 'jour')}.`,
  ].filter(Boolean).map((t) => el('li', {}, t)));
}

/** Tous les groupes : bonus de chaque niveau, rôle dans la tempête et membres. */
export function fiche(tablees) {
  return el('ul', { class: 'forces' }, tablees.map((t) => el('li', {},
    el('strong', {}, `${t.nom} : ${t.n} à bord${etoiles(t.niveau)}`),
    el('span', {}, niveaux(t)),
    el('span', {}, `Tempête : ${t.tempete}`),
    el('span', { class: 'discret' }, t.membres.map((m) => `${m.abord ? '✓ ' : ''}${m.nom}`).join(' · ')))));
}

/** Panneau modal. `boutons` remplace le bouton Fermer (confirmations). */
export function panneau(nom, contenu, fermer, boutons) {
  return el('div', { class: 'panneau', role: 'dialog', 'aria-modal': 'true', 'aria-label': nom },
    el('div', { class: 'zone' }, el('h2', { tabindex: '-1' }, nom), contenu),
    el('div', { class: 'actions' }, boutons ?? bouton('Fermer', fermer)));
}
