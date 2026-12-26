/** Navigation, météo et arrivée (ARCHI § 6.3). */
import { REGLES } from './constantes.js';
import { entier, reel, chance } from './hasard.js';
import { inaptes, choisirVictime, tuer, qualite, aTalent, souvenir, recruter } from './equipage.js';
import { mod, recompenserIle } from './competences.js';
import { moralEquipe, changerMoral } from './moral.js';
import { terminer } from './fin.js';
import { bonusVitesse, sansNoyade } from './combos.js';

/** Île ou refuge par identifiant. */
export const ileParId = (contenu, id) => [...contenu.iles, ...contenu.refuges, ...contenu.boss.map((b) => b.ile)]
  .find((i) => i.id === id);

/** Miles par jour ; alea = 1 donne la moyenne. */
export function vitesse(etat, contenu, alea = 1) {
  const pop = etat.equipage.length;
  if (!pop) return 0;
  return (67.5 * pop) / (2.75 + pop) * alea
    * (1 + (moralEquipe(etat) - 50) / 200)
    * (1 - (0.3 * inaptes(etat)) / pop)
    * (0.7 + 0.3 * qualite(etat, contenu)) // [DÉC-7]
    * (aTalent(etat, contenu, 'Navigateur') ? 1.1 : 1) * mod(etat, contenu, 'NavigationSpeed')
    * bonusVitesse(etat, contenu);
}

/** Durée annoncée, en jours, pour `miles` à la vitesse moyenne [CORR]. */
export function estimation(etat, contenu, miles) {
  const v = vitesse(etat, contenu);
  return v > 0 ? Math.max(1, Math.ceil(miles / v)) : 1;
}

/** Tire la prochaine île ; la dernière destination est toujours un refuge [DÉC-8]. */
export function choisirDestination(ctx) {
  const { etat, contenu } = ctx;
  if (etat.destination) return;
  if (etat.ilesAtteintes >= etat.ilesTotal - 1) {
    [etat.destination] = etat.paquets.refuges;
  } else {
    if (!etat.paquets.iles.length) {
      etat.paquets.iles = contenu.iles.map((i) => i.id).filter((id) => id !== etat.ileActuelle);
    }
    etat.destination = etat.paquets.iles.shift();
  }
  etat.milesRestants = ileParId(contenu, etat.destination).distance;
}

/** Une étape de 4 heures. Renvoie true si l'île est atteinte. */
function etape(ctx) {
  const { etat, rng } = ctx;
  const pas = Math.max(1, Math.round(vitesse(etat, ctx.contenu, reel(rng, 0.85, 1.15)) / 2));
  etat.milesRestants = Math.max(0, etat.milesRestants - pas);
  ctx.ligne(etat.milesRestants
    ? `Le radeau parcourt ${pas} miles. Il en reste ${etat.milesRestants}.`
    : `Le radeau parcourt les derniers miles.`);
  return etat.milesRestants === 0;
}

function arriver(ctx) {
  const { etat, contenu } = ctx;
  const ile = ileParId(contenu, etat.destination);
  etat.ilesAtteintes += 1;
  etat.lieu = 'ile';
  etat.ileActuelle = ile.id;
  etat.destination = null;
  etat.milesRestants = 0;
  etat.recurrence = 1;
  etat.mortEvitee = false; // une nouvelle chance à chaque île (Rescapés)
  changerMoral(ctx, REGLES.moralArrivee);
  ctx.ligne(`Terre ! Vous atteignez ${ile.nom}.`, 'bon');
  // Réplique d'arrivée [ORIG] : en rotation, sans tirage, donc jamais deux fois la même.
  if (etat.equipage.length && !ile.estRefuge) {
    const temoin = etat.equipage[etat.ilesAtteintes % etat.equipage.length];
    const mots = contenu.textes.repliques[ile.danger ? 'ileDure' : 'ileDouce'];
    ctx.ligne(`${ctx.nom(temoin)} : « ${mots[etat.ilesAtteintes % mots.length]} »`);
    souvenir(temoin, `Arrivée à ${ile.nom}.`);
  }
  // [CORR] Atteindre le refuge est une victoire immédiate, même le dernier jour.
  if (ile.estRefuge) {
    terminer(etat, true, 'victoire');
    ctx.ligne(ile.texteArrivee, 'bon');
  }
  recompenserIle(ctx);
  // Dernière île avant le boss : au moins un recrutement doit avoir eu lieu.
  if (etat.ilesAtteintes === REGLES.etapeBoss - 1 && !etat.compteurs.recrues && !etat.enAttente.length) {
    ctx.ligne('Quelqu\'un attend sur l\'île et demande à monter.', 'bon');
    recruter(ctx);
  }
  return { type: 'arrivee', ileId: ile.id };
}

/** Noyés d'une tempête : seulement si l'équipage dépasse leur nombre. */
function noyades(ctx) {
  const { etat, contenu } = ctx;
  const n = entier(ctx.rng, 1, 2);
  if (etat.equipage.length <= n) return;
  if (sansNoyade(etat, contenu)) {
    ctx.ligne('Les Gens de mer tiennent tout le monde à bord.', 'bon');
    return;
  }
  const marin = aTalent(etat, contenu, 'Marin') ? 1 : 0;
  if (marin) ctx.ligne('Votre marin sauve quelqu\'un de la noyade.', 'bon');
  // Les savoirs de prudence laissent une chance d'échapper à la vague.
  const evite = 1 - mod(etat, contenu, 'AccidentReduction') * mod(etat, contenu, 'AccidentIncrease');
  for (let i = 0; i < n - marin; i += 1) {
    if (chance(ctx.rng, evite)) continue;
    tuer(ctx, choisirVictime(ctx, 'noyade'), 'noyade');
  }
}

const METEOS = [
  { cle: 'tempete', ton: 'mauvais', miles: [5, 14], sens: 1, moral: -8, avant: noyades },
  { cle: 'vents', ton: 'bon', miles: [8, 19], sens: -1, moral: 3 },
  { cle: 'brouillard', ton: 'mauvais', miles: [3, 9], sens: 1, moral: -2 },
  { cle: 'calme', ton: 'mauvais', miles: [5, 11], sens: 1, moral: -3 },
];

function meteo(ctx) {
  const { etat, contenu, rng } = ctx;
  if (!chance(rng, REGLES.pMeteo)) return;
  const m = METEOS[entier(rng, 0, METEOS.length - 1)];
  const ingenieur = aTalent(etat, contenu, 'Ingenieur');
  let ecart = entier(rng, m.miles[0], m.miles[1]);
  if (ingenieur && m.sens > 0) ecart = Math.round(ecart / 2);
  // Plusieurs formulations par météo, en rotation.
  const textes = [contenu.textes.meteo[m.cle], ...(contenu.textes.meteoBis?.[m.cle] ?? [])];
  const texte = textes[etat.compteurs.meteos % textes.length];
  etat.compteurs.meteos += 1;
  // La tempête est marquée pour l'affichage seul (`scene.meteo`) : aucune règle ne la lit.
  ctx.ligne(`${texte} ${m.sens > 0 ? `Vous perdez ${ecart} miles.` : `Vous gagnez ${ecart} miles.`}`, m.ton,
    m.cle === 'tempete' ? { meteo: 'tempete' } : undefined);
  m.avant?.(ctx);
  etat.milesRestants = Math.max(0, etat.milesRestants + m.sens * ecart);
  changerMoral(ctx, m.moral);
  const ile = ileParId(contenu, etat.destination);
  const courant = Math.round(10 * ile.effetMeteo);
  if (courant) {
    etat.milesRestants = Math.max(0, etat.milesRestants - courant);
    ctx.ligne(`${ile.texteMeteo} : ${courant > 0 ? `${courant} miles de gagnés` : `${-courant} miles de perdus`}.`);
  }
}

/** Fin de journée en mer : météo puis seconde étape. */
export function finirTraversee(ctx) {
  ctx.marquer?.();
  meteo(ctx);
  // Le vent peut suffire à faire arriver.
  if (!ctx.etat.equipage.length) return { type: 'rapport', titre: 'En mer' };
  if (ctx.etat.milesRestants === 0 || etape(ctx)) return arriver(ctx);
  return { type: 'rapport', titre: 'La nuit tombe en mer' };
}

/** Première étape d'une journée en mer. */
export function jourEnMer(ctx) {
  if (aTalent(ctx.etat, ctx.contenu, 'Pecheur')) {
    ctx.etat.vivres += REGLES.vivresPecheur;
    ctx.ligne(`La pêche rapporte ${REGLES.vivresPecheur} vivres.`, 'bon');
  }
  if (etape(ctx)) return arriver(ctx);
  if (chance(ctx.rng, REGLES.pApparition)) {
    ctx.etat.compteurs.apparitions += 1;
    return { type: 'apparition' };
  }
  return finirTraversee(ctx);
}

/** Quitte l'île vers la destination. */
export function partir(ctx) {
  choisirDestination(ctx);
  ctx.etat.lieu = 'mer';
  ctx.ligne(`Vous prenez la mer vers ${ileParId(ctx.contenu, ctx.etat.destination).nom}.`);
  return jourEnMer(ctx);
}
