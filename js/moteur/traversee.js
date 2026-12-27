/** Navigation, météo et arrivée (ARCHI § 6.3). */
import { REGLES } from './constantes.js';
import { entier, reel, chance } from './hasard.js';
import { inaptes, qualite, souvenir } from './equipage.js';
import { mod, recompenserIle } from './competences.js';
import { moralEquipe, changerMoral, vitesseDuMoral } from './moral.js';
import { terminer } from './fin.js';
import { bonusVitesse, comptes } from './combos.js';
import { bonusChef, plusABord } from './bonus.js';
import { auBord, ouvrir as ouvrirTempete } from './tempete.js';

/** Île ou refuge par identifiant. */
export const ileParId = (contenu, id) => [...contenu.iles, ...contenu.refuges].find((i) => i.id === id);

/** Miles par jour ; alea = 1 donne la moyenne. */
export function vitesse(etat, contenu, alea = 1) {
  const pop = etat.equipage.length;
  if (!pop) return 0;
  const { base, ajout, moitie } = REGLES.vitesse;
  return (base * (pop + ajout)) / (pop + moitie) * alea
    * (1 + vitesseDuMoral(moralEquipe(etat)))
    * (1 - (0.3 * inaptes(etat)) / pop)
    * (0.7 + 0.3 * qualite(etat, contenu)) // [DÉC-7]
    * mod(etat, contenu, 'NavigationSpeed')
    * bonusVitesse(etat, contenu);
}

/** Durée annoncée, en jours, pour `miles` à la vitesse moyenne [CORR]. */
export function estimation(etat, contenu, miles) {
  const v = vitesse(etat, contenu);
  return v > 0 ? Math.max(1, Math.ceil(miles / v)) : 1;
}

const moyenne = (lieux) => lieux.reduce((s, l) => s + l.distance, 0) / lieux.length;

/**
 * Jours de mer prévus jusqu'au refuge, avant arrondi (0 : arrivé, ou personne à bord).
 * Chaque traversée compte sa durée moyenne plus un demi-jour (un jour entamé est perdu), la dernière
 * a la distance du refuge. La grande tempête compte comme une traversée ordinaire : une durée propre
 * à elle laisserait deviner sa place, qui est secrète. L'équipage grossit en route de
 * `REGLES.recruesParTrajet` par traversée, sans dépasser le radeau ni la pioche ; son moral monte de
 * `REGLES.moralParTrajet` par traversée suivante, jusqu'à `REGLES.moralEnRouteMax`.
 */
export function voyageExact(etat, contenu) {
  const restantes = etat.ilesTotal - etat.ilesAtteintes;
  const n = etat.equipage.length;
  const v = vitesse(etat, contenu);
  if (restantes <= 0 || !n || v <= 0) return 0;
  const { ajout, moitie } = REGLES.vitesse;
  const allure = (pop) => (pop + ajout) / (pop + moitie);
  const moral = moralEquipe(etat);
  const plafond = Math.min(REGLES.equipageMax, n + etat.pioche.filter((id) => !etat.equipage.some((m) => m.id === id)).length);
  const refuge = ileParId(contenu, etat.paquets.refuges[0])?.distance ?? moyenne(contenu.refuges);
  let jours = 0;
  for (let k = 0; k < restantes; k += 1) {
    let miles = k === restantes - 1 ? refuge : moyenne(contenu.iles);
    if (k === 0 && etat.destination) miles = etat.milesRestants;
    const pop = Math.max(n, Math.min(plafond, n + REGLES.recruesParTrajet * (k + 0.5)));
    // Un moral déjà au-dessus du plafond est gardé tel quel.
    const prevu = Math.max(moral, Math.min(REGLES.moralEnRouteMax, moral + REGLES.moralParTrajet * k));
    const elan = (1 + vitesseDuMoral(prevu)) / (1 + vitesseDuMoral(moral));
    jours += miles / ((v * elan * allure(pop)) / allure(n)) + 0.5;
  }
  return jours;
}

/** La même durée en jours entiers, telle qu'on l'annonce. */
export function voyage(etat, contenu) {
  const jours = voyageExact(etat, contenu);
  return jours ? Math.max(1, Math.round(jours)) : 0;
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
  // Voile bien tenue dans la tempête : environ un jour de route en moins, une fois.
  if (etat.tempete.vent && etat.tempete.faite) {
    etat.milesRestants = Math.max(1, etat.milesRestants - Math.round(vitesse(etat, contenu)));
    etat.tempete.vent = false;
  }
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

/**
 * « Traversée : 8 jours. » La durée prévue n'est pas dite ; la cause, seulement si elle a joué et changé la durée.
 * Rien sans trajet noté (tempête, ou partie commencée avant cette phrase).
 */
export function bilanTrajet(etat) {
  const t = etat.trajet;
  if (!t) return '';
  const reel = etat.jour - t.jourDepart + 1;
  const jours = `${reel} jour${reel > 1 ? 's' : ''}`;
  let cause = '';
  if (reel > t.prevu && t.gros) cause = ' Le mauvais temps vous a ralentis.';
  if (reel < t.prevu && t.vent) cause = ' Le vent vous a aidés.';
  return `Traversée : ${jours}.${cause}`;
}

/** Le radeau touche la destination : moral, récit, expérience. Renvoie l'île. */
export function accoster(ctx) {
  const { etat, contenu } = ctx;
  const ile = ileParId(contenu, etat.destination);
  etat.ilesAtteintes += 1;
  etat.lieu = 'ile';
  etat.ileActuelle = ile.id;
  etat.destination = null;
  etat.milesRestants = 0;
  etat.recurrence = 1;
  etat.mortEvitee = false; // une nouvelle chance à chaque île (Rescapés)
  etat.repasOffert = bonusChef(etat, contenu, 'repasGratuit') > 0;
  changerMoral(ctx, REGLES.moralArrivee);
  ctx.ligne(`Terre ! Vous atteignez ${ile.nom}.`, 'bon');
  const trajet = bilanTrajet(etat);
  if (trajet) ctx.ligne(trajet);
  etat.trajet = null;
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
  return ile;
}

function arriver(ctx) {
  const ile = accoster(ctx);
  return { type: 'arrivee', ileId: ile.id };
}

const METEOS = [
  { cle: 'tempete', ton: 'mauvais', miles: [5, 14], sens: 1, moral: -8 },
  { cle: 'vents', ton: 'bon', miles: [8, 19], sens: -1, moral: 3 },
  { cle: 'brouillard', ton: 'mauvais', miles: [3, 9], sens: 1, moral: -2 },
  { cle: 'calme', ton: 'mauvais', miles: [5, 11], sens: 1, moral: -3 },
];

/** Météo du jour : retard ou avance et moral. Elle ne noie plus personne (PLAN_V6 § 3). */
function meteo(ctx) {
  const { etat, contenu, rng } = ctx;
  if (!chance(rng, REGLES.pMeteo)) return;
  const m = METEOS[entier(rng, 0, METEOS.length - 1)];
  const ecart = entier(rng, m.miles[0], m.miles[1]);
  // Plusieurs formulations par météo, en rotation.
  const textes = [contenu.textes.meteo[m.cle], ...(contenu.textes.meteoBis?.[m.cle] ?? [])];
  const texte = textes[etat.compteurs.meteos % textes.length];
  etat.compteurs.meteos += 1;
  // La tempête est marquée pour l'affichage seul (`scene.meteo`) : aucune règle ne la lit.
  // Chef Amiral : le mauvais temps frappe toujours, mais ne ralentit plus.
  const abrite = m.sens > 0 && bonusChef(etat, contenu, 'sansMauvaisTemps') > 0;
  ctx.ligne(abrite ? `${texte} Votre chef garde l'allure.`
    : `${texte} ${m.sens > 0 ? `Vous perdez ${ecart} miles.` : `Vous gagnez ${ecart} miles.`}`, m.ton,
    m.cle === 'tempete' ? { meteo: 'tempete' } : undefined);
  // Retenu pour la phrase d'arrivée : ce qui a réellement joué sur ce trajet.
  if (etat.trajet && !abrite) etat.trajet[m.sens > 0 ? 'gros' : 'vent'] = true;
  if (!abrite) etat.milesRestants = Math.max(0, etat.milesRestants + m.sens * ecart);
  changerMoral(ctx, m.moral);
  const ile = ileParId(contenu, etat.destination);
  const courant = Math.round(10 * ile.effetMeteo);
  if (courant && !(courant < 0 && bonusChef(etat, contenu, 'sansMauvaisTemps'))) {
    etat.milesRestants = Math.max(0, etat.milesRestants - courant);
    ctx.ligne(`${ile.texteMeteo} : ${courant > 0 ? `${courant} miles de gagnés` : `${-courant} miles de perdus`}.`);
  }
}

/**
 * Fin de journée en mer : météo puis seconde étape. `arret` : on est allé voir, la demi-journée est
 * prise (PLAN_V6 § 4) et il n'y a pas de seconde étape ; la météo peut quand même faire arriver.
 */
export function finirTraversee(ctx, { arret = false } = {}) {
  ctx.marquer?.();
  meteo(ctx);
  // Le vent peut suffire à faire arriver.
  if (!ctx.etat.equipage.length) return { type: 'rapport', titre: 'En mer' };
  if (ctx.etat.milesRestants === 0) return arriver(ctx);
  if (arret) ctx.ligne('Le détour a pris une demi-journée.');
  else if (etape(ctx)) return arriver(ctx);
  return { type: 'rapport', titre: 'La nuit tombe en mer' };
}

/** Première étape d'une journée en mer. */
export function jourEnMer(ctx) {
  const { etat, contenu } = ctx;
  const peche = bonusChef(etat, contenu, 'pecheJour') + plusABord(etat, contenu, 'pecheJour')
    + bonusChef(etat, contenu, 'pecheParMarin') * comptes(etat, contenu).mer;
  if (peche) {
    etat.vivres += peche;
    ctx.ligne(`La pêche rapporte ${peche} ration${peche > 1 ? 's' : ''}.`, 'bon');
  }
  if (etape(ctx)) return arriver(ctx);
  if (chance(ctx.rng, REGLES.pApparition)) {
    ctx.etat.compteurs.apparitions += 1;
    return { type: 'apparition' };
  }
  return finirTraversee(ctx);
}

/** Quitte l'île vers la destination ; sur la dernière île avant elle, c'est la tempête. */
export function partir(ctx) {
  choisirDestination(ctx);
  if (auBord(ctx.etat)) return ouvrirTempete(ctx);
  // La même durée que celle annoncée sur l'île, pour la redire à l'arrivée.
  ctx.etat.trajet = { jourDepart: ctx.etat.jour, prevu: estimation(ctx.etat, ctx.contenu, ctx.etat.milesRestants) };
  ctx.etat.lieu = 'mer';
  ctx.ligne(`Vous prenez la mer vers ${ileParId(ctx.contenu, ctx.etat.destination).nom}.`);
  return jourEnMer(ctx);
}
