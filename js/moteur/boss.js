/**
 * Déroulé d'un boss (PLAN_V3 § 6) : annonce, halte, trois manches, verdict, butin.
 * Les points viennent de `forces.js` : ce qui est annoncé est ce qui est marqué.
 */
import { REGLES } from './constantes.js';
import {
  FORCES, points, payerRegle, payerPrix, payerTraversee, explorerManches,
  forcesDeManche, meilleurTotal,
} from './forces.js';
import { chance } from './hasard.js';
import { appliquerEffets } from './effets.js';
import { changerMoral, changerMoralDe } from './moral.js';
import { explorer } from './exploration.js';
import { recruter } from './equipage.js';
import { recompenserIle, gagnerXp } from './competences.js';
import { terminer } from './fin.js';
import { halteNeuve } from './etat.js';
import { recoursOuverts } from './halte.js';

export const bossParId = (contenu, id) => contenu.boss.find((b) => b.id === id);

/** Le boss encore à battre (un seul au lot 1), ou null. */
export const bossDeLActe = (etat, contenu) => contenu.boss.find((b) => !etat.bossFaits.includes(b.id)) ?? null;

/** Vrai quand le radeau est sur la dernière île avant le boss. */
export const aLaHalte = (etat, contenu) => etat.lieu === 'ile' && etat.ilesAtteintes === REGLES.etapeBoss - 1
  && Boolean(bossDeLActe(etat, contenu));

/** On ne peut rester que si la mer laisse un jour de plus. */
export const resterPossible = (etat) => etat.joursTotal - etat.jour + 1 >= 2;

/** Ce que le joueur a vécu avec ce boss, toutes parties confondues. */
function memoire(etat, id) {
  etat.profil.boss ??= {};
  etat.profil.boss[id] ??= { rencontres: 0, victoires: 0 };
  return etat.profil.boss[id];
}

/** La manche s'ouvre : on paie la règle spéciale avant de choisir. */
function ouvrirManche(ctx) {
  const { etat, contenu } = ctx;
  const b = bossParId(contenu, etat.boss.id);
  const { cout, penalite } = payerRegle(etat, b);
  etat.boss.penalite = penalite;
  etat.boss.taxe = cout;
  if (cout) ctx.ligne(`${b.nomRegle} : ${cout} vivre${cout > 1 ? 's' : ''}.`);
  if (penalite) ctx.ligne(`${b.nomRegle} impayée : −1 point pour cette manche.`, 'mauvais');
  // Plus aucun enchaînement n'atteint le seuil : on pourra conclure d'un geste.
  etat.boss.perdu = etat.boss.total + explorerManches(etat, contenu, b, {
    manche: etat.boss.manche, utilisees: etat.boss.utilisees, taxee: true, penalite,
  }).total < b.seuil;
  // Les forces proposées sont notées sur l'écran : la liste des actions reste juste sans le contenu.
  return { type: 'epreuve', forces: forcesDeManche(b, etat.boss.manche, etat.boss.utilisees) };
}

/** La traversée d'un jour puis la première manche : rien d'aléatoire ici. */
export function affronter(ctx) {
  const { etat, contenu } = ctx;
  const b = bossDeLActe(etat, contenu);
  const vu = memoire(etat, b.id);
  const replique = vu.victoires ? 'battu' : vu.rencontres ? 'retour' : 'premiere';
  vu.rencontres += 1;
  // Retenu pour le bilan : le total annoncé à la halte (le meilleur enchaînement).
  const possible = meilleurTotal(etat, contenu, b);
  // Les recours laissés de côté, pour les rappeler si la partie s'arrête là.
  const recours = possible < b.seuil ? recoursOuverts(etat, contenu, b) : [];
  payerTraversee(etat);
  etat.lieu = 'mer';
  etat.boss = { id: b.id, manche: 0, total: etat.halte?.points ?? 0, utilisees: [], penalite: 0, taxe: 0, perduA: 0, replique, possible, recours };
  ctx.ligne(`Vous traversez ${b.traversee}. ${b.nom} vous attend.`);
  return ouvrirManche(ctx);
}

/** Un jour de plus à la halte : la fouille si l'île est intacte, sinon du repos. */
export function rester(ctx) {
  const { etat } = ctx;
  if (etat.recurrence === 1) return explorer(ctx);
  // Repos sans hasard et sans caractère : le gain annoncé est le gain obtenu.
  for (const m of etat.equipage) changerMoralDe(m, REGLES.moralRepos);
  ctx.ligne(`Un jour de repos : +${REGLES.moralRepos} de moral.`, 'bon');
  return { type: 'rapport', titre: 'Un jour à quai' };
}

/** Victoire : on débarque au bureau du boss. */
function gagner(ctx, b) {
  const { etat } = ctx;
  memoire(etat, b.id).victoires += 1;
  const bras = etat.boss.utilisees.includes('bras');
  etat.ilesAtteintes += 1;
  etat.lieu = 'ile';
  etat.ileActuelle = b.ile.id;
  etat.destination = null;
  etat.milesRestants = 0;
  etat.recurrence = 1;
  etat.mortEvitee = false;
  etat.bossFaits.push(b.id);
  etat.boss = null;
  etat.halte = halteNeuve(); // le compteur est propre à chaque boss
  ctx.ligne(b.victoire, 'bon');
  changerMoral(ctx, REGLES.moralArrivee);
  // Le blessé des Bras se tire après le verdict : il ne change aucun point.
  if (bras && chance(ctx.rng, REGLES.pBlesseBoss)) appliquerEffets(ctx, { blesses: 1 });
  recompenserIle(ctx);
  gagnerXp(ctx, REGLES.xp.boss);
  return { type: 'butin' };
}

/** Une manche : on marque, on paie, puis manche suivante ou verdict. */
export function tenter(ctx, force) {
  const { etat, contenu } = ctx;
  const b = bossParId(contenu, etat.boss.id);
  const gain = points(etat, contenu, force, etat.boss.penalite);
  etat.boss.total += gain;
  etat.boss.utilisees.push(force);
  payerPrix(etat, contenu, force);
  ctx.ligne(`${(b.manches[etat.boss.manche].forces ? b.verbes : b.verbesFin)[force]} : ${FORCES[force].nom}, +${gain}.`,
    gain ? 'bon' : 'mauvais');
  etat.boss.manche += 1;
  // La manche où le seuil est devenu hors d'atteinte, pour le dire au bilan.
  const reste = explorerManches(etat, contenu, b, { manche: etat.boss.manche, utilisees: etat.boss.utilisees }).total;
  if (!etat.boss.perduA && etat.boss.total + reste < b.seuil) etat.boss.perduA = etat.boss.manche;
  if (etat.boss.manche < b.manches.length) return ouvrirManche(ctx);
  if (etat.boss.total >= b.seuil) return gagner(ctx, b);
  // Seuil manqué, même d'un point : fin, sans tirage de rattrapage.
  ctx.ligne(etat.equipage.some((m) => m.id === 'emma') ? b.defaiteSobre : b.defaite, 'mauvais');
  terminer(etat, false, 'boss');
  return { type: 'fin' };
}

/** Le butin choisi, puis la route reprend. */
export function prendreButin(ctx, genre) {
  if (genre === 'recrue') recruter(ctx, 'B');
  else {
    ctx.etat.inventaire.medicaments += REGLES.butinMedicaments;
    ctx.ligne(`Vous récupérez ${REGLES.butinMedicaments} médicaments.`, 'bon');
  }
}
