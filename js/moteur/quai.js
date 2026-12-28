/**
 * Le quai (PLAN_V4) : choix du chef, attente d'arrivées, repas du soir et départ.
 */
import { REGLES } from './constantes.js';
import { creerMembre, fiche, souvenir } from './equipage.js';
import { bonusChef } from './bonus.js';
import { atout } from './competences.js';
import { choisir } from './hasard.js';
import { nomObjet } from './objets.js';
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
  atoutsDeDepart(ctx);
  return { type: 'quai' };
}

/** Les compétences qui agissent au départ (PLAN_V6, lot E) : données une seule fois, avec le chef. */
function atoutsDeDepart(ctx) {
  const { etat, contenu, rng } = ctx;
  const a = REGLES.atouts;
  const si = (cle, n) => (atout(etat, contenu, cle) ? n : 0);
  etat.vivres += si('gardeManger', a.gardeManger);
  etat.inventaire.medicaments += si('trousse', a.trousse);
  etat.joursTotal += si('leveTot', a.leveTot);
  etat.inventaire.armes += si('coucheTard', a.coucheTard);
  etat.inventaire.outils += si('boiteAOutils', a.boiteAOutils);
  if (atout(etat, contenu, 'doubleFond')) cacherEnPlus(etat, contenu, rng, a.doubleFond);
  if (!atout(etat, contenu, 'souvenir')) return;
  // Jamais un objet déjà caché sur une île : la fouille garde son intérêt.
  const caches = Object.values(etat.caches);
  const libres = contenu.objets.map((o) => o.id).filter((o) => !etat.objets.includes(o) && !caches.includes(o));
  if (!libres.length) return;
  const objet = choisir(rng, libres);
  etat.objets.push(objet);
  ctx.ligne(`Vous partez avec un souvenir : ${nomObjet(contenu, objet)}.`, 'bon', { objet });
}

/** Double fond : `n` îles de la route en plus cachent chacune un objet ni à bord ni déjà caché. */
function cacherEnPlus(etat, contenu, rng, n) {
  for (let i = 0; i < n; i += 1) {
    const iles = etat.paquets.iles.slice(0, 4).filter((id) => !etat.caches[id]);
    const caches = Object.values(etat.caches);
    const objets = contenu.objets.map((o) => o.id).filter((o) => !etat.objets.includes(o) && !caches.includes(o));
    if (!iles.length || !objets.length) return;
    etat.caches[choisir(rng, iles)] = choisir(rng, objets);
  }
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
