/**
 * Négociations (PLAN_V6, annexe L ; redaction/negociations.md) : qui parle, la jauge à 5 cases, le résultat.
 * Sûr : +1. Osé : 2 chances sur 3 d'avoir +2. Gonflé : 1 sur 3 d'avoir +3, sinon −1. 5 cases : accord ;
 * 3 ou 4 : à moitié ; 0 à 2 : raté. Le tirage est fait et enregistré avant que la réponse soit affichée.
 * `etat.negociation` : { id, phase, orateur, tour, jauge, suite, derniere } ; phases `entree`, `dialogue`, `fin`.
 */
import { REGLES } from './constantes.js';
import { chance } from './hasard.js';
import { comptes, groupesDe } from './combos.js';
import { fiche } from './equipage.js';
import { appliquerEffets } from './effets.js';
import { gagnerXp } from './competences.js';
import { vitesse, ileParId } from './traversee.js';
import { deAnnexe } from './minijeux.js';

export const JAUGE_MAX = 5;
export const negociationParId = (contenu, id) => contenu.negociations.find((n) => n.id === id);

const vues = (etat) => (Array.isArray(etat.negociationsVues) ? etat.negociationsVues : []);

/**
 * Celui qui parle, choisi d'office : un adulte valide du bon groupe, sinon le chef, sinon un autre ; null sans
 * personne. Seul le groupe compte : une liste serait un toucher sans décision.
 */
export function orateur(etat, contenu, id) {
  const { groupe } = negociationParId(contenu, id);
  const valides = etat.equipage.filter((m) => fiche(contenu, m.id)?.age !== 'enfant' && !m.estBlesse && !m.estMalade);
  return (valides.find((m) => groupesDe(etat, contenu, m.id).includes(groupe))
    ?? valides.find((m) => m.id === etat.chef) ?? valides[0])?.id ?? null;
}

/** Une épreuve de la même famille attend dans cette traversée : on n'en montre pas deux. */
const doublon = (etat, id) => {
  const epreuve = { voile: 'pirates', guichet: 'douane' }[id];
  return Boolean(epreuve) && Boolean(etat.epreuves.programme?.some((x) => x.id === epreuve && x.traversee === etat.ilesAtteintes + 1));
};

/** Vrai si cette occasion peut se présenter maintenant (limites de l'annexe L.5). */
export function negociationPermise(etat, contenu, id) {
  const n = negociationParId(contenu, id);
  if (!n || etat.jour <= 1) return false;
  const liste = vues(etat);
  if (liste.length >= REGLES.negociations.parPartie || liste.some((x) => x.id === id)) return false;
  // Ni deux le même jour, ni le jour d'un mini-jeu ; une par île et une par traversée.
  if (liste.some((x) => x.jour === etat.jour) || (etat.miniJeuxJoues ?? []).some((x) => x.jour === etat.jour)) return false;
  if (liste.some((x) => x.lieu === n.lieu && x.iles === etat.ilesAtteintes)) return false;
  if (etat.vivres < n.requis || doublon(etat, id)) return false;
  return n.impose || orateur(etat, contenu, id) !== null;
}

/** Retient que l'occasion s'est présentée : jamais deux fois la même. */
export function noter(etat, contenu, id) {
  etat.negociationsVues = [...vues(etat),
    { id, jour: etat.jour, lieu: negociationParId(contenu, id).lieu, iles: etat.ilesAtteintes }];
}

/**
 * Ouvre l'occasion `id` (déjà notée ou non). `suite` : ce qui reprendra ; `phase` : `entree` (la carte avec
 * « Parler ») ou `dialogue` (le joueur a déjà touché « Parler »).
 */
export function ouvrirNegociation(ctx, id, suite, phase = 'entree') {
  const { etat, contenu } = ctx;
  if (!vues(etat).some((x) => x.id === id)) noter(etat, contenu, id);
  etat.negociation = { id, phase: 'entree', orateur: orateur(etat, contenu, id), tour: 0, jauge: 0, suite, derniere: null };
  return phase === 'dialogue' ? parler(ctx) : { type: 'negociation' };
}

/** « Parler » : la jauge part à 1 si l'orateur est du bon groupe ; personne pour parler : c'est raté. */
export function parler(ctx) {
  const { etat, contenu } = ctx;
  const g = etat.negociation;
  if (g.orateur === null) g.phase = 'fin';
  else {
    g.phase = 'dialogue';
    g.jauge = groupesDe(etat, contenu, g.orateur).includes(negociationParId(contenu, g.id).groupe) ? 1 : 0;
  }
  return { type: 'negociation' };
}

/** Ce que ferait la réplique `choix` (0 Sûr, 1 Osé, 2 Gonflé) : chances et cases. */
export function effetDe(choix) {
  const { ose, gonfle } = REGLES.negociations;
  return [{ p: 1, gain: 1, perte: 0 }, { p: ose, gain: 2, perte: 0 }, { p: gonfle, gain: 3, perte: -1 }][choix];
}

/** Dit une réplique : tirage, jauge, et fin au 3e tour ou à 5 cases. */
export function repliquer(ctx, choix) {
  const g = ctx.etat.negociation;
  const { p, gain, perte } = effetDe(choix);
  const reussi = chance(ctx.rng, p);
  const avant = g.jauge;
  g.jauge = Math.max(0, Math.min(JAUGE_MAX, g.jauge + (reussi ? gain : perte)));
  g.derniere = { tour: g.tour, choix, reussi, delta: g.jauge - avant };
  g.tour += 1;
  if (g.jauge >= JAUGE_MAX || g.tour >= 3) g.phase = 'fin';
  return { type: 'negociation' };
}

/** « accord », « moitie » ou « rate » d'après la jauge. */
export const issueDe = (jauge) => (jauge >= JAUGE_MAX ? 'accord' : jauge >= 3 ? 'moitie' : 'rate');

/** Jours gagnés au prochain trajet : sur la route en cours, sinon au prochain départ. */
function raccourcir(ctx, jours) {
  const { etat, contenu } = ctx;
  if (etat.destination && etat.milesRestants > 0) {
    etat.milesRestants = Math.max(1, etat.milesRestants - Math.round(jours * vitesse(etat, contenu)));
  } else etat.epreuves.vent = true; // pas de route en cours : le vent du prochain départ
}

/** Applique le résultat écrit avant de commencer, puis rend la suite à reprendre. */
export function conclureNegociation(ctx) {
  const { etat, contenu } = ctx;
  const g = etat.negociation;
  const n = negociationParId(contenu, g.id);
  const issue = issueDe(g.jauge);
  if (g.derniere) {
    const tour = n.tours[g.derniere.tour];
    ctx.ligne(g.derniere.reussi ? tour.prend : tour.rate);
  }
  ctx.ligne(n[issue].texte, issue === 'accord' ? 'bon' : issue === 'rate' ? 'mauvais' : 'neutre');
  const appliquer = ({ jours, trajet, ...effets }) => {
    // Un jour perdu ne descend pas sous 1 jour restant.
    if (jours) etat.jour = Math.min(etat.joursTotal, etat.jour - jours);
    if (trajet) raccourcir(ctx, trajet);
    appliquerEffets(ctx, effets);
  };
  appliquer(n[issue].effets);
  if (issue === 'accord' && (comptes(etat, contenu)[n.groupe] ?? 0) >= 2) appliquer(n.bonus.effets);
  etat.compteurs.dilemmes += 1;
  gagnerXp(ctx, REGLES.xp.dilemme);
  etat.negociation = null;
  return g.suite;
}

/** Actions permises pendant une négociation. */
export function actionsDeNegociation(etat, contenu) {
  const g = etat.negociation;
  if (!g) return [];
  if (g.phase === 'fin') return [{ type: 'CONTINUER' }];
  if (g.phase === 'dialogue') return [0, 1, 2].map((choix) => ({ type: 'REPLIQUE', choix }));
  const impose = contenu ? negociationParId(contenu, g.id)?.impose : true;
  return [{ type: 'PARLER' }, ...(impose ? [] : [{ type: 'PASSER_CHEMIN' }])];
}

// --- Quand elles se présentent ---

/** En mer, à la place d'une rencontre : la voile noire ou la Douane, imposées. Rend un écran ou null. */
export function proposerImposee(ctx) {
  const { etat, contenu } = ctx;
  const rng = deAnnexe(etat, 21);
  if (!chance(rng, REGLES.negociations.impose)) return null;
  const possibles = ['voile', 'guichet'].filter((id) => negociationPermise(etat, contenu, id));
  if (!possibles.length) return null;
  const id = possibles[Math.floor(rng() * possibles.length)];
  if (id === 'guichet') return ouvrirNegociation(ctx, id, { type: 'traversee' });
  // La voile noire garde sa carte : « Parler » ou « Résister ».
  noter(etat, contenu, id);
  return { type: 'dilemme', id: 'pirates', parler: true, impose: true };
}

/** Sur une île, à la place de rien : au plus une par île, décidée une fois pour toute l'île. */
export function proposerSurIle(ctx) {
  const { etat, contenu } = ctx;
  if (etat.lieu !== 'ile' || etat.ilesAtteintes < 1 || ileParId(contenu, etat.ileActuelle)?.estRefuge) return null;
  // Le jour est retiré du tirage : une seule chance par île, pas une par matin.
  const rng = deAnnexe({ graine: etat.graine, jour: 0 }, 100 + etat.ilesAtteintes);
  if (!chance(rng, REGLES.negociations.surIle)) return null;
  const possibles = ['voisin', 'gardien', 'ferrailleur'].filter((id) => negociationPermise(etat, contenu, id));
  if (!possibles.length) return null;
  return ouvrirNegociation(ctx, possibles[Math.floor(rng() * possibles.length)], { type: 'planification' });
}
