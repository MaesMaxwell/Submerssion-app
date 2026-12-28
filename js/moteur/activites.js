/**
 * Le soir (PLAN_V6, annexe D) : certains soirs, l'équipage propose 2 activités au plus ; on peut toujours dormir.
 * Données : contenu/activites.js.
 */
import { REGLES } from './constantes.js';
import { chance, choisir, melanger } from './hasard.js';
import { groupesDe } from './combos.js';
import { atout } from './competences.js';
import { aPayer } from './famine.js';
import { changerMoral } from './moral.js';
import { vitesse } from './traversee.js';
import { aObjet } from './objets.js';
import { manquantes, reparer } from './radeau.js';
import { jeuPermis } from './frequence.js';

export const activiteParId = (contenu, id) => contenu.activites.find((a) => a.id === id);

/** Personnes en forme qui comptent dans un des groupes de l'activité : elles seules y participent. */
const participants = (etat, contenu, a) => etat.equipage.filter((m) => !m.estBlesse && !m.estMalade
  && groupesDe(etat, contenu, m.id).some((g) => a.groupes.includes(g)));

/** Rations que coûte l'activité ce soir ; Grande marmite en retire une au grand repas. */
export const coutEnRations = (etat, contenu, a) => Math.max(0, (a.cout?.vivres ?? 0)
  - (a.id === 'repas' && atout(etat, contenu, 'grandeMarmite') ? REGLES.atouts.grandeMarmite : 0));

/** Un texte d'activité avec ses nombres et, s'il y a lieu, un nom. */
export function direActivite(etat, contenu, a, texte, nom = '') {
  const v = { ...a.gain, cout: coutEnRations(etat, contenu, a), nom };
  return texte.replace(/\{(\w+)\}/g, (_, cle) => v[cle] ?? '');
}

/** Vrai si l'équipage peut faire `a` ce soir : les bons groupes en forme, de quoi payer, et de quoi l'occuper. */
function faisable(etat, contenu, a) {
  const enForme = participants(etat, contenu, a);
  if (!a.groupes.every((g) => enForme.some((m) => groupesDe(etat, contenu, m.id).includes(g)))) return false;
  // Une activité jouée au pouce suit la fréquence des mini-jeux : pas proposée plutôt que tirée sans jeu.
  if (a.jeu && !jeuPermis(etat, a.jeu)) return false;
  // On ne chante pas le jour d'une mort.
  if (a.id === 'chanson' && etat.jourDeuil === etat.jour) return false;
  if (a.mer && etat.lieu !== 'mer') return false;
  if (a.atout && !atout(etat, contenu, a.atout)) return false;
  if (a.malade && !etat.equipage.some((m) => m.estMalade)) return false;
  if (a.sansObjet && aObjet(etat, a.sansObjet)) return false;
  if (a.gain.radeau && !manquantes(etat)) return false;
  // Le coût ne doit jamais prendre le repas du soir.
  if (coutEnRations(etat, contenu, a) && etat.vivres < coutEnRations(etat, contenu, a) + aPayer(etat, contenu)) return false;
  return etat.inventaire.outils >= (a.cout?.outils ?? 0);
}

/** Les activités faisables ce soir. */
export const activitesPossibles = (etat, contenu) => (contenu.activites ?? []).filter((a) => faisable(etat, contenu, a));

/**
 * L'écran du soir, ou null : jamais deux soirs de suite, jamais un soir de famine, et environ un soir sur
 * trois. Sans activité possible, aucun tirage.
 */
export function proposerSoiree(ctx) {
  const { etat, contenu, rng } = ctx;
  if (etat.activites?.dernier === etat.jour - 1 || etat.vivres < aPayer(etat, contenu)) return null;
  const liste = activitesPossibles(etat, contenu);
  if (!liste.length || !chance(rng, REGLES.soir.chance)) return null;
  etat.activites = { ...etat.activites, dernier: etat.jour };
  return { type: 'soiree', choix: melanger(rng, liste).slice(0, REGLES.soir.choix).map((a) => a.id) };
}

/**
 * Une demi-journée gagnée : sur la traversée en cours ou choisie, sinon gardée pour la prochaine
 * (traversee.js, choisirDestination).
 */
export function gagnerDemiJournee(ctx) {
  const { etat, contenu } = ctx;
  if (!etat.destination) {
    etat.activites = { ...etat.activites, vent: (etat.activites?.vent ?? 0) + 0.5 };
    return;
  }
  etat.milesRestants = Math.max(1, etat.milesRestants - Math.round(vitesse(etat, contenu) / 2));
  if (etat.trajet) etat.trajet.vent = true;
}

/** Applique un gain ou une perte ; `qui` est la personne que le texte nomme. */
function appliquerIssue(ctx, effets = {}, qui) {
  const { etat } = ctx;
  if (effets.vivres) etat.vivres += effets.vivres;
  if (effets.moral) changerMoral(ctx, effets.moral);
  if (effets.outils) etat.inventaire.outils += effets.outils;
  if (effets.radeau) reparer(ctx, effets.radeau);
  if (effets.medicaments) etat.inventaire.medicaments += effets.medicaments;
  if (effets.objet && !aObjet(etat, effets.objet)) etat.objets.push(effets.objet);
  if (effets.demiJournee) gagnerDemiJournee(ctx);
  if (effets.guerison && qui) qui.estMalade = false;
  if (effets.malade && qui) {
    qui.estMalade = true;
    ctx.nouveaute('maladie');
  }
}

/** Résout l'activité `id` au tirage (l'appelant a vérifié qu'elle est proposée) et la raconte. */
export function faireActivite(ctx, id) {
  const { etat, contenu, rng } = ctx;
  const a = activiteParId(contenu, id);
  const enForme = participants(etat, contenu, a);
  etat.vivres -= coutEnRations(etat, contenu, a);
  etat.inventaire.outils -= a.cout?.outils ?? 0;
  const reussi = a.p >= 1 || chance(rng, a.p);
  const effets = reussi ? a.gain : a.perte;
  // La personne nommée : le malade soigné, sinon un des participants.
  const malades = etat.equipage.filter((m) => m.estMalade);
  const candidats = effets?.guerison ? malades : enForme;
  const qui = (effets?.guerison || effets?.malade) && candidats.length ? choisir(rng, candidats) : null;
  appliquerIssue(ctx, effets, qui);
  const texte = reussi ? a.reussi : a.echec;
  ctx.ligne(direActivite(etat, contenu, a, texte, qui ? ctx.nom(qui) : ''), reussi ? 'bon' : 'mauvais');
}
