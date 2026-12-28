/**
 * Seul endroit qui compte les groupes et donne leurs bonus (PLAN_V4).
 * Tout se déduit des noms à bord : aucun compteur à tenir à jour.
 */
import { REGLES } from './constantes.js';
import { bonusChef, plusDe } from './bonus.js';
import { atout } from './competences.js';

export const NIVEAU_MAX = 3;

/** Groupe d'un équipier, ou undefined. */
export const tableeDe = (contenu, id) => contenu.tablees.find((t) => t.membres.includes(id));

/** Groupes dans lesquels `id` compte. */
export const groupesDe = (etat, contenu, id) => (plusDe(contenu, id)?.cle === 'joker' ? contenu.tablees
  : contenu.tablees.filter((t) => t.membres.includes(id))).map((t) => t.id);

/** Pour combien `id` compte dans chacun de ses groupes. */
export const poidsDe = (contenu, id) => (plusDe(contenu, id)?.cle === 'double' ? plusDe(contenu, id).valeur : 1);

/** Personnes comptées par groupe : { mer: 2, cambuse: 1, … }. */
export function comptes(etat, contenu, { vieuxLoup = true } = {}) {
  const n = Object.fromEntries(contenu.tablees.map((t) => [t.id, 0]));
  for (const m of etat.equipage) for (const g of groupesDe(etat, contenu, m.id)) n[g] += poidsDe(contenu, m.id);
  // Vieux loup : un Marin de plus, seulement s'il y en a déjà assez.
  if (vieuxLoup && n.mer >= REGLES.atouts.vieuxLoup && atout(etat, contenu, 'vieuxLoup')) n.mer += 1;
  // Chef Capitaine : un Marin de plus est compté, tant qu'il est à bord.
  n.mer += bonusChef(etat, contenu, 'marinEnPlus');
  return n;
}

/** Niveau d'un groupe de `n` personnes : de 0 à 3. */
export const niveauDe = (n) => Math.max(0, Math.min(NIVEAU_MAX, n));

/** Niveau d'un groupe dans l'équipage courant (0 si le groupe est inconnu). */
export const niveau = (etat, contenu, id) => niveauDe(comptes(etat, contenu)[id] ?? 0);

/**
 * Où en est chaque combo, d'après les personnes à bord : [{ combo, comptes: [a, b], manque: { a, b, reste },
 * compte, actif }]. `manque.reste` : places à prendre dans l'un ou l'autre groupe ; `compte` : sur `total`.
 * Tout se déduit de l'équipage : un mort peut éteindre un combo, rien à enregistrer.
 * Vieux loup n'y compte pas : un combo demande 5 vraies places (sinon les compétences dépassaient la cible).
 */
export function avancee(etat, contenu) {
  const n = comptes(etat, contenu, { vieuxLoup: false });
  const { total, min } = REGLES.combos;
  return (contenu.combos ?? []).map((combo) => {
    const [a, b] = combo.groupes.map((g) => n[g] ?? 0);
    const manqueA = Math.max(0, min - a);
    const manqueB = Math.max(0, min - b);
    const reste = Math.max(0, total - a - b - manqueA - manqueB);
    const manquent = manqueA + manqueB + reste;
    return {
      combo, comptes: [a, b], manque: { a: manqueA, b: manqueB, reste },
      compte: Math.max(0, total - manquent), actif: manquent === 0,
    };
  });
}

/** Force de l'effet `cle` si son combo est allumé, sinon 0. Seule lecture des combos par le moteur. */
export const comboActif = (etat, contenu, cle) => avancee(etat, contenu)
  .find((x) => x.combo.cle === cle && x.actif)?.combo.valeur ?? 0;

/** Marins : radeau plus rapide ; La grande voile s'y multiplie. */
export const bonusVitesse = (etat, contenu) => (1 + REGLES.groupes.vitesse[niveau(etat, contenu, 'mer')])
  * (1 + comboActif(etat, contenu, 'vitesse'));
/** Cuisine : rations mangées en moins chaque soir. */
export const rationsEnMoins = (etat, contenu) => {
  const n = niveau(etat, contenu, 'cambuse');
  // Table pour tous : une ration de plus économisée, Cuisine au complet.
  return REGLES.groupes.repas[n] + (n === NIVEAU_MAX && atout(etat, contenu, 'tablePourTous') ? REGLES.atouts.tablePourTous : 0);
};
/** Cuisine à 3 : moral gagné à chaque repas servi. */
export const moralRepasBonus = (etat, contenu) => (niveau(etat, contenu, 'cambuse') === 3 ? REGLES.groupes.moralRepas : 0);
/** Bricoleurs : rations trouvées en plus à chaque fouille. */
export const bonusFouille = (etat, contenu) => REGLES.groupes.fouille[niveau(etat, contenu, 'atelier')];
/** Rescapés : la guérison naturelle est deux fois plus probable. */
export const bonusGuerison = (etat, contenu) => (niveau(etat, contenu, 'rescapes') >= 1 ? 2 : 1);
/** Rescapés à 2 : moitié moins d'accidents en fouillant. */
export const facteurAccident = (etat, contenu) => (niveau(etat, contenu, 'rescapes') >= 2 ? REGLES.groupes.accident : 1);

/** Protection qui jouerait maintenant contre cette cause : « chef », « rescapes » ou null. */
function protection(etat, contenu, cause) {
  if (cause === 'cannibalisme') return null; // un sacrifice ordonné n'est jamais évité
  if (!etat.mortAnnulee && bonusChef(etat, contenu, 'premiereMort')) return 'chef';
  return !etat.mortEvitee && niveau(etat, contenu, 'rescapes') >= 3 ? 'rescapes' : null;
}

/** Vrai si une mort de cette cause serait évitée maintenant. Ne marque rien. */
export const mortEvitable = (etat, contenu, cause) => protection(etat, contenu, cause) !== null;

/**
 * Chef Noé : la première mort de la partie. Rescapés à 3 : la première après chaque île.
 * Marque l'usage et renvoie la protection employée, ou null.
 */
export function mortEvitee(etat, contenu, cause) {
  const p = protection(etat, contenu, cause);
  if (p === 'chef') etat.mortAnnulee = true;
  else if (p) etat.mortEvitee = true;
  return p;
}

/** Groupes qui changent de niveau entre deux états : [{ tablee, de, vers }]. */
export function changementsDeTablees(avant, apres, contenu) {
  return contenu.tablees
    .map((t) => ({ tablee: t, de: niveau(avant, contenu, t.id), vers: niveau(apres, contenu, t.id) }))
    .filter((c) => c.de !== c.vers);
}
