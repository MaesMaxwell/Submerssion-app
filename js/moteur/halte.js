/**
 * Les recours de la halte (PLAN_V3 § 6.6) : payer (« Chercher des papiers ») et
 * sacrifier (« L'Octroi recrute »). La partie certaine de chaque recours est dans
 * une fonction qui sert à la fois à l'aperçu et à l'action : le total annoncé est
 * le total obtenu.
 */
import { REGLES } from './constantes.js';
import { chance } from './hasard.js';
import { appliquerEffets } from './effets.js';
import { besoin } from './famine.js';
import { fiche, RANGS } from './equipage.js';
import { tableeDe, niveau } from './combos.js';
import { meilleurTotal, copie } from './forces.js';
import { halteNeuve } from './etat.js';

const faite = (etat) => etat.halte ?? halteNeuve();

/** Prix en vivres de la prochaine fouille payante (hors repas du soir). */
export const coutFouille = (etat) => REGLES.halte.couts[faite(etat).fouilles] ?? 0;
/** Probabilité d'accident de la prochaine fouille payante. */
export const risqueFouille = (etat) => REGLES.halte.accidents[faite(etat).fouilles] ?? 0;

/** '' si l'on peut chercher des papiers, sinon la raison à montrer. */
export function refusPayer(etat, contenu, boss) {
  if (!boss) return 'Aucun boss à préparer';
  if (meilleurTotal(etat, contenu, boss) >= boss.seuil) return 'Vous avez déjà assez de points';
  // Sans jour de reste, fouiller ne servirait à rien : c'est la seule raison à donner.
  if (etat.joursTotal - etat.jour + 1 < 2) return 'Plus de jour à perdre';
  if (etat.recurrence === 1) return 'Fouillez d\'abord l\'île';
  if (faite(etat).fouilles >= REGLES.halte.couts.length) return 'Trois achats, c\'est le maximum';
  // Le repas du soir compte : on ne peut pas s'affamer en payant.
  const n = coutFouille(etat) + besoin(etat, contenu);
  return etat.vivres < n ? `Il faut ${n} rations, repas compris` : '';
}

/** La part certaine d'une fouille payante : le prix et le point. */
function solderFouille(etat) {
  etat.vivres -= coutFouille(etat);
  etat.halte = { ...faite(etat), fouilles: faite(etat).fouilles + 1, points: faite(etat).points + 1 };
}

/** Total annoncé après la recherche et sa soirée, sans compter l'accident. */
export function totalApresPayer(etat, contenu, boss) {
  const e = copie(etat);
  solderFouille(e);
  e.vivres = Math.max(0, e.vivres - besoin(e, contenu));
  e.jour += 1;
  return meilleurTotal(e, contenu, boss);
}

/** Cherche des papiers : ni vivres, ni moral, ni expérience, ni événement d'île. */
export function payer(ctx) {
  const { etat } = ctx;
  const cout = coutFouille(etat);
  const risque = risqueFouille(etat);
  solderFouille(etat);
  ctx.ligne(`Des papiers, contre ${cout} rations : +1 point.`, 'bon');
  // Un blessé au plus, jamais un mort ; le point reste acquis.
  if (chance(ctx.rng, risque)) {
    ctx.ligne('Un accident survient pendant l\'achat des papiers.', 'mauvais');
    appliquerEffets(ctx, { blesses: 1 });
  }
  return { type: 'rapport', titre: 'Acheter des papiers' };
}

/** Points rapportés par le départ de `id` : base, rang B ou plus, tablée allumée. */
export function gainDe(etat, contenu, id) {
  const tablee = tableeDe(contenu, id);
  return REGLES.halte.pointsBase
    + (RANGS.indexOf(fiche(contenu, id).rang) >= RANGS.indexOf('B') ? 1 : 0)
    + (tablee && niveau(etat, contenu, tablee.id) ? 1 : 0);
}

/** '' si le guichet peut encore embaucher, sinon la raison. */
export function refusSacrifice(etat, contenu, boss) {
  if (!boss) return 'Aucun boss à préparer';
  if (faite(etat).sacrifice) return 'Une seule personne peut rester';
  if (meilleurTotal(etat, contenu, boss) >= boss.seuil) return 'Vous avez déjà assez de points';
  if (etat.equipage.length < REGLES.halte.equipageMin) return `Il faut être ${REGLES.halte.equipageMin} à bord`;
  return etat.equipage.some((m) => !refusPersonne(m)) ? '' : 'Personne n\'est en état de partir';
}

/** '' si cette personne peut prendre le poste. Emma n'est jamais proposée. */
export function refusPersonne(membre) {
  if (!membre || membre.id === 'emma') return 'Cette personne n\'est pas proposée';
  return membre.estBlesse || membre.estMalade ? 'Pas d\'arrêt maladie pendant la période d\'essai' : '';
}

/** Les personnes que le guichet accepterait ; vide si le recours est fermé. */
export const candidats = (etat, contenu, boss) => (refusSacrifice(etat, contenu, boss) ? []
  : etat.equipage.filter((m) => !refusPersonne(m)).map((m) => m.id));

/**
 * Le départ lui-même, sans tirage : points, place libérée et moral. La personne
 * n'est pas morte : ni deuil, ni cause, et elle ne retourne pas dans la pioche.
 */
export function partirAuGuichet(etat, contenu, id) {
  const points = gainDe(etat, contenu, id);
  const tablee = tableeDe(contenu, id);
  etat.equipage = etat.equipage.filter((m) => m.id !== id).map((m) => {
    const perte = tablee?.membres.includes(m.id) ? REGLES.halte.moralTablee : REGLES.halte.moralTous;
    return { ...m, moral: Math.max(0, m.moral - perte) };
  });
  etat.halte = { ...faite(etat), sacrifice: id, points: faite(etat).points + points };
  return points;
}

/** Laisse quelqu'un au guichet ; l'écran reste la halte. */
export function abandonner(ctx, id) {
  const { etat, contenu } = ctx;
  const boss = contenu.boss.find((b) => !etat.bossFaits.includes(b.id));
  const nom = fiche(contenu, id).nom;
  const sobre = etat.equipage.some((m) => m.id === 'emma');
  const points = partirAuGuichet(etat, contenu, id);
  // Avec l'enfant à bord, aucune plaisanterie.
  ctx.ligne(sobre ? boss.halte.sobre : boss.halte.apres, 'neutre');
  ctx.ligne(`${nom} reste à la Douane : +${points} points.`, 'bon');
  return { type: 'halte' };
}

/** Les recours encore ouverts, pour les rappeler au bilan d'une défaite. */
export function recoursOuverts(etat, contenu, boss) {
  return [
    refusPayer(etat, contenu, boss) ? '' : 'acheter des papiers',
    refusSacrifice(etat, contenu, boss) ? '' : 'laisser quelqu\'un à la Douane',
  ].filter(Boolean);
}
