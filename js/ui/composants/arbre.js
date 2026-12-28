/**
 * L'écran des compétences (design/specs/11-arbres-et-fin.md § 1) : onglets, 8 nœuds, fiche et achat.
 * Prix, états et textes d'effet viennent du moteur (vue des arbres) : ici on ne calcule rien.
 */
import { el, bouton, surEvenement } from '../dom.js';
import { fond } from '../scene/pixels.js';

/** Image en pixel art, décorative ; rien si elle n'est pas chargée. */
export const logo = (cle) => {
  const style = fond(cle);
  return style ? el('span', { class: 'logo-arbre', style, 'aria-hidden': 'true' }) : null;
};

/** Deuxième ligne d'un nœud : son état, écrit (la couleur n'est jamais le seul signe). */
const ETATS = {
  acquis: () => ['✓ Acquise'],
  payable: (n) => [`${n.prix} points`],
  manque: (n) => [`Encore ${n.manque} point${n.manque > 1 ? 's' : ''}`],
  ferme: (n) => [logo('icones/cadenas'), `${n.prix} points`],
  bientot: () => ['Bientôt'],
};

/** Ce qu'on affiche à l'ouverture : la compétence visée, sinon la plus proche. */
export function choixInitial(vue, cible) {
  const id = cible ?? vue.prochaine?.id;
  const onglet = vue.arbres.find((a) => a.noeuds.some((n) => n.id === id)) ?? vue.arbres[0];
  return { onglet: onglet.id, noeud: id ?? onglet.noeuds[0].id, acquis: '' };
}

/** Le nœud à montrer quand on change d'onglet : le moins cher qui reste ouvert, sinon le premier. */
function parDefaut(arbre) {
  const ouverts = arbre.noeuds.filter((n) => n.etat === 'payable' || n.etat === 'manque');
  return [...ouverts].sort((a, b) => a.prix - b.prix)[0] ?? arbre.noeuds[0];
}

/** Rangée d'onglets ; flèches gauche et droite pour passer de l'un à l'autre. */
function onglets(vue, choix, aller) {
  const barre = el('div', { class: 'onglets', role: 'tablist', 'aria-label': 'Les cinq arbres' },
    vue.arbres.map((a) => el('button', {
      type: 'button', role: 'tab', class: 'onglet', 'data-id': a.id, 'aria-selected': String(a.id === choix.onglet),
      tabindex: a.id === choix.onglet ? '0' : '-1', clic: () => aller(a.id),
    }, logo(a.image), el('span', {}, a.nom), el('small', {}, `${a.acquises}/${a.total}`))));
  surEvenement(barre, 'keydown', (e) => {
    const pas = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!pas) return;
    e.preventDefault();
    const i = vue.arbres.findIndex((a) => a.id === choix.onglet);
    aller(vue.arbres[(i + pas + vue.arbres.length) % vue.arbres.length].id);
  });
  return barre;
}

/**
 * Compose l'écran. `choix` : { onglet, noeud, acquis } (modifié en place) ; `gestes` :
 * { redessiner(cleDuFocus), apprendre(noeud), fermer(), oublier() }. Rend { corps, boutons }.
 */
export function arbre(vue, choix, gestes) {
  const a = vue.arbres.find((x) => x.id === choix.onglet) ?? vue.arbres[0];
  const n = a.noeuds.find((x) => x.id === choix.noeud) ?? parDefaut(a);
  const aller = (id) => {
    const suite = vue.arbres.find((x) => x.id === id);
    Object.assign(choix, { onglet: id, noeud: parDefaut(suite).id, acquis: '' });
    gestes.redessiner(`[data-id="${id}"]`);
  };
  // Toucher un nœud remplit la fiche, il n'achète rien.
  const noeud = (x) => el('button', {
    type: 'button', class: `noeud-arbre ${x.etat} rang-${x.rang}`, 'data-id': x.id, 'aria-pressed': String(x.id === n.id),
    clic: () => { Object.assign(choix, { noeud: x.id, acquis: '' }); gestes.redessiner(`[data-id="${x.id}"]`); },
  }, logo(x.etat === 'ferme' ? x.imageFerme : x.image),
    el('span', {}, el('strong', {}, x.nom), el('small', {}, ETATS[x.etat](x))));
  const fiche = el('div', { class: 'fiche-arbre' },
    el('p', {}, el('strong', {}, n.nom)),
    el('p', {}, n.effet),
    n.demande ? el('p', { class: 'discret' }, `Demande : ${n.demande}.`) : null,
    el('p', { class: 'acquis-dit', role: 'status' }, choix.acquis));
  const corps = [
    onglets(vue, choix, aller),
    el('div', { class: 'noeuds-arbre', role: 'tabpanel', 'aria-label': a.nom }, a.noeuds.map(noeud),
      el('span', { class: 'ou', 'aria-hidden': 'true' }, 'ou')),
    fiche,
    el('button', { type: 'button', class: 'lien', clic: gestes.oublier }, 'Tout oublier'),
  ];
  // Le bouton d'achat n'existe que si l'achat est possible.
  const boutons = [bouton('Fermer', gestes.fermer),
    n.etat === 'payable' ? bouton(`Débloquer · ${n.prix}`, () => gestes.apprendre(n), '', 'principal') : null]
    .filter(Boolean);
  return { corps, boutons, points: `${vue.xpDisponible} point${vue.xpDisponible > 1 ? 's' : ''}` };
}
