/** Navigation, météo et arrivée (ARCHI § 6.3). */
import { REGLES } from './constantes.js';
import { gagnerXp, atout } from './competences.js';
import { entier, reel, chance } from './hasard.js';
import { inaptes, souvenir, recruter } from './equipage.js';
import { moralEquipe, changerMoral, vitesseDuMoral } from './moral.js';
import { terminer } from './fin.js';
import { bonusVitesse, comptes, comboActif } from './combos.js';
import { bonusChef, plusABord } from './bonus.js';
import { tomber } from './sauvetage.js';
import { proposerPeche, proposerMouette } from './minijeux.js';
import { proposerImposee } from './negociations.js';
import { abimer, user } from './radeau.js';
import { TEMPETE, prevue, programmer, tirerJour, reporter, ouvrir as ouvrirEpreuve } from './epreuves.js';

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
    * bonusVitesse(etat, contenu)
    * (atout(etat, contenu, 'voileRecousue') ? 1 + REGLES.atouts.voileRecousue : 1)
    * (atout(etat, contenu, 'coqueLegere') ? 1 + REGLES.atouts.coqueLegere : 1);
}

/** Durée annoncée, en jours, pour `miles` à la vitesse moyenne [CORR]. */
export function estimation(etat, contenu, miles) {
  const v = vitesse(etat, contenu);
  return v > 0 ? Math.max(1, Math.ceil(miles / v)) : 1;
}

/** Miles à parcourir pour atteindre `lieu` : sa distance écrite, réduite par le réglage (les épreuves prennent des jours). */
export const distanceDe = (lieu) => Math.round(lieu.distance * REGLES.distances);

const moyenne = (lieux) => lieux.reduce((s, l) => s + distanceDe(l), 0) / lieux.length;

/**
 * Jours de mer prévus jusqu'au refuge, avant arrondi (0 : arrivé, ou personne à bord).
 * Chaque traversée compte sa durée moyenne plus un demi-jour (un jour entamé est perdu), la dernière
 * a la distance du refuge. Les épreuves ne sont pas comptées : leur place est secrète. L'équipage grossit en route de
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
  const lieuRefuge = ileParId(contenu, etat.paquets.refuges[0]);
  const refuge = lieuRefuge ? distanceDe(lieuRefuge) : moyenne(contenu.refuges);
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
  etat.milesRestants = distanceDe(ileParId(contenu, etat.destination));
  // Vent gagné dans une épreuve : environ un jour de route en moins, une fois.
  if (etat.epreuves.vent) {
    etat.milesRestants = Math.max(1, etat.milesRestants - Math.round(vitesse(etat, contenu)));
    etat.epreuves.vent = false;
  }
  // Demi-journée gagnée un soir à terre (voile réglée) : elle vaut pour ce trajet.
  if (etat.activites?.vent) {
    etat.milesRestants = Math.max(1, etat.milesRestants - Math.round(vitesse(etat, contenu) * etat.activites.vent));
    etat.activites = { ...etat.activites, vent: 0 };
  }
}

/** Une étape de 4 heures. Renvoie true si l'île est atteinte. */
function etape(ctx, part = 1) {
  const { etat, rng } = ctx;
  const pas = Math.max(1, Math.round((vitesse(etat, ctx.contenu, reel(rng, 0.85, 1.15)) / 2) * part));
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
  // Ligne de traîne : une prise à chaque île, s'il y a un Marin pour la tenir.
  if (atout(etat, contenu, 'ligneDeTraine') && comptes(etat, contenu).mer >= 1) {
    etat.vivres += REGLES.atouts.ligneDeTraine;
    ctx.ligne(`La ligne de traîne rapporte ${REGLES.atouts.ligneDeTraine} rations.`, 'bon');
  }
  const trajet = bilanTrajet(etat);
  if (trajet) ctx.ligne(trajet);
  etat.trajet = null;
  user(ctx, ile);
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
  // Les sauveteurs : une personne de plus sur chaque île (pas au refuge, la partie est gagnée).
  const reperes = ile.estRefuge ? 0 : comboActif(etat, contenu, 'recrue');
  if (reperes) ctx.ligne('Les sauveteurs repèrent quelqu\'un sur l\'île.', 'bon');
  for (let i = 0; i < reperes; i += 1) recruter(ctx);
  gagnerXp(ctx, REGLES.xp.ile);
  return ile;
}

/** Accoste, sauf si une épreuve attend encore : la tempête éclate juste avant, les autres sont reportées. */
export function arriver(ctx) {
  const entree = prevue(ctx.etat);
  if (entree?.id === TEMPETE && ctx.etat.equipage.length) return ouvrirEpreuve(ctx, entree, { avantAccoster: true });
  if (entree) reporter(ctx.etat, entree);
  const ile = accoster(ctx);
  return { type: 'arrivee', ileId: ile.id };
}

const METEOS = [
  { cle: 'tempete', ton: 'mauvais', miles: [5, 14], sens: 1, moral: -8 },
  { cle: 'vents', ton: 'bon', miles: [8, 19], sens: -1, moral: 3 },
  { cle: 'brouillard', ton: 'mauvais', miles: [3, 9], sens: 1, moral: -2 },
  { cle: 'calme', ton: 'mauvais', miles: [5, 11], sens: 1, moral: -3 },
];

/** Météo du jour : retard ou avance et moral. Rend sa clé, ou undefined par temps ordinaire. */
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
  const chef = m.sens > 0 && bonusChef(etat, contenu, 'sansMauvaisTemps') > 0;
  // Vent lu : le premier mauvais temps de la partie que le chef n'a pas déjà paré.
  const lu = m.sens > 0 && !chef && !etat.usages?.vent && atout(etat, contenu, 'ventLu');
  if (lu) etat.usages = { ...etat.usages, vent: true };
  const abrite = chef || lu;
  let effet = m.sens > 0 ? `Vous perdez ${ecart} miles.` : `Vous gagnez ${ecart} miles.`;
  if (abrite) effet = chef ? 'Votre chef garde l\'allure.' : 'Vous lisez le vent : aucun retard.';
  ctx.ligne(`${texte} ${effet}`, m.ton, m.cle === 'tempete' ? { meteo: 'tempete' } : undefined);
  // Le gros temps casse une planche, même quand le chef ou Vent lu évite le retard.
  if (m.cle === 'tempete') abimer(ctx, 1, 'tempete');
  // Retenu pour la phrase d'arrivée : ce qui a réellement joué sur ce trajet.
  if (etat.trajet && !abrite) etat.trajet[m.sens > 0 ? 'gros' : 'vent'] = true;
  if (!abrite) etat.milesRestants = Math.max(0, etat.milesRestants + m.sens * ecart);
  changerMoral(ctx, m.moral);
  const ile = ileParId(contenu, etat.destination);
  const courant = Math.round(10 * ile.effetMeteo);
  // Un courant contraire est un retard : l'Amiral le pare toujours, Vent lu avec le mauvais temps qu'il a lu
  // (« aucun retard »). Un courant favorable reste gagné.
  if (courant && !(courant < 0 && (lu || bonusChef(etat, contenu, 'sansMauvaisTemps')))) {
    etat.milesRestants = Math.max(0, etat.milesRestants - courant);
    ctx.ligne(`${ile.texteMeteo} : ${courant > 0 ? `${courant} miles de gagnés` : `${-courant} miles de perdus`}.`);
  }
  return m.cle;
}

/** Virage court : le prochain arrêt ne coûte-t-il rien ? Une fois par partie. */
export const arretGratuit = (etat, contenu) => !etat.usages?.arret && atout(etat, contenu, 'virageCourt');

/** S'arrêter en mer. Rend false quand le Virage court offre cet arrêt : aucun temps perdu. */
export function coutArret(ctx) {
  if (!arretGratuit(ctx.etat, ctx.contenu)) return true;
  ctx.etat.usages = { ...ctx.etat.usages, arret: true };
  ctx.ligne('Virage court : aucun temps perdu.', 'bon');
  return false;
}

/**
 * Fin de journée en mer : météo puis seconde étape. `arret` : on est allé voir, la seconde étape est
 * perdue à hauteur de `REGLES.detour` (PLAN_V6 § 4 : toute la demi-journée).
 * Par gros temps quelqu'un peut tomber : la carte s'ouvre et la journée reprend après le choix.
 */
export function finirTraversee(ctx, { arret = false } = {}) {
  ctx.marquer?.();
  if (meteo(ctx) === 'tempete' && tomber(ctx, arret)) return { type: 'aLEau' };
  return apresMeteo(ctx, { arret });
}

/** La suite de la journée, une fois la météo (et l'éventuel sauvetage) passée. */
export function apresMeteo(ctx, { arret = false } = {}) {
  // Le vent peut suffire à faire arriver.
  if (!ctx.etat.equipage.length) return { type: 'rapport', titre: 'En mer' };
  if (ctx.etat.milesRestants === 0) return arriver(ctx);
  if (arret) ctx.ligne('Le détour a pris une demi-journée.');
  // Détour complet : aucune seconde étape (`etape` avancerait sinon d'au moins 1 mile).
  const part = arret ? 1 - REGLES.detour : 1;
  if (part > 0 && etape(ctx, part)) return arriver(ctx);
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
  const grandePeche = comboActif(etat, contenu, 'peche');
  if (grandePeche) {
    etat.vivres += grandePeche;
    ctx.ligne(`La grande pêche rapporte ${grandePeche} ration${grandePeche > 1 ? 's' : ''}.`, 'bon');
  }
  // Le jour de l'épreuve : elle prend la journée, le radeau n'avance pas et rien d'autre n'arrive.
  const entree = prevue(etat);
  if (entree && etat.equipage.length && etat.jour - (etat.trajet?.jourDepart ?? etat.jour) + 1 >= (etat.trajet?.jourEpreuve ?? 1)) {
    return ouvrirEpreuve(ctx, entree);
  }
  if (etape(ctx)) return arriver(ctx);
  if (chance(ctx.rng, REGLES.pApparition)) {
    // Une voile noire, la Douane ou un mini-jeu prennent parfois la place de la rencontre : jamais par-dessus.
    const special = proposerImposee(ctx) ?? proposerPeche(ctx, { type: 'traversee' })
      ?? proposerMouette(ctx, { type: 'traversee' });
    if (special) return special;
    ctx.etat.compteurs.apparitions += 1;
    return { type: 'apparition' };
  }
  return finirTraversee(ctx);
}

/** Quitte l'île vers la destination. Au départ du quai, le programme des épreuves est tiré. */
export function partir(ctx) {
  if (!ctx.etat.epreuves.programme) programmer(ctx);
  choisirDestination(ctx);
  // La même durée que celle annoncée sur l'île, pour la redire à l'arrivée.
  ctx.etat.trajet = { jourDepart: ctx.etat.jour, prevu: estimation(ctx.etat, ctx.contenu, ctx.etat.milesRestants) };
  if (prevue(ctx.etat)) ctx.etat.trajet.jourEpreuve = tirerJour(ctx.rng, ctx.etat.trajet.prevu);
  ctx.etat.lieu = 'mer';
  ctx.ligne(`Vous prenez la mer vers ${ileParId(ctx.contenu, ctx.etat.destination).nom}.`);
  return jourEnMer(ctx);
}
