/**
 * Le quai (PLAN_V4) : choix du chef, attente d'arrivées, repas du soir et départ.
 */
import { REGLES } from './constantes.js';
import { creerMembre, fiche, souvenir } from './equipage.js';
import { bonusChef } from './bonus.js';
import { besoin } from './famine.js';
import { manger } from './nuit.js';
import { partir } from './traversee.js';

const enfant = (contenu, id) => fiche(contenu, id)?.age === 'enfant';

/** Personnages proposés dès le départ, plus ceux que le profil a débloqués. */
export function debloques(profil, contenu) {
  const rares = new Set(contenu.deblocages.map((d) => d.id));
  return contenu.equipiers.map((e) => e.id).filter((id) => !rares.has(id) || profil?.debloques?.includes(id));
}

/** Personnes qu'on peut prendre pour chef : débloquées et adultes. */
export const chefsPossibles = (etat, contenu) => debloques(etat.profil, contenu).filter((id) => !enfant(contenu, id));

/** Le chef monte seul ; son bonus de départ s'applique une fois. */
export function choisirChef(ctx, id) {
  const { etat, contenu, rng } = ctx;
  etat.chef = id;
  const membre = creerMembre(rng, id, etat.jour);
  etat.equipage = [membre];
  etat.pioche = debloques(etat.profil, contenu).filter((x) => x !== id);
  etat.vivres += bonusChef(etat, contenu, 'rationsDepart');
  etat.inventaire.medicaments += bonusChef(etat, contenu, 'medicamentsDepart');
  etat.joursTotal += bonusChef(etat, contenu, 'joursEnPlus');
  souvenir(membre, 'Chef du radeau.');
  ctx.ligne(`${fiche(contenu, id).nom} est votre chef.`, 'bon');
  return { type: 'quai' };
}

/** Raison pour laquelle on ne peut plus attendre, ou ''. */
export function refusAttente(etat, contenu) {
  if (etat.quai.jours >= REGLES.quai.joursMax) return 'Le quai est sous l\'eau. Il faut partir.';
  // Le repas compte les deux arrivants : on ne fait jamais attendre quelqu'un qu'on ne peut pas nourrir.
  if (etat.vivres < besoin(etat, contenu) + REGLES.quai.arrivees) return 'Pas assez de rations pour attendre.';
  const reste = etat.pioche.some((id) => !etat.quai.refuses.includes(id));
  return reste && etat.equipage.length < REGLES.equipageMax ? '' : 'Plus personne à attendre.';
}

/** Une journée d'attente : les arrivées passent en file, le repas viendra après la dernière. */
export function attendre(ctx) {
  const { etat, contenu } = ctx;
  const n = REGLES.quai.arrivees + (etat.quai.jours === 0 ? bonusChef(etat, contenu, 'arriveeEnPlus') : 0);
  for (let i = 0; i < n; i += 1) etat.enAttente.push({ genre: 'quai' });
  Object.assign(etat.quai, { repasDu: true, total: n, relance: false });
  return { type: 'quai' };
}

/** Après la dernière arrivée : le repas de tous, puis un jour passe. Les refusés reviendront. */
export function finirAttente(ctx) {
  const { etat } = ctx;
  if (!etat.quai.repasDu) return;
  etat.quai.repas = besoin(etat, ctx.contenu);
  manger(ctx);
  etat.jour += 1;
  etat.quai.jours += 1;
  Object.assign(etat.quai, { repasDu: false, refuses: [] });
  ctx.ligne('1 jour passe.');
}

/** Départ du quai : la mer tout de suite, sans fouille. */
export const quitterLeQuai = (ctx) => partir(ctx);
