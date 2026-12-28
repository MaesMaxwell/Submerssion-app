/**
 * La nuit (ARCHI § 6.6) : soins, maladies, événement d'équipe, dîner, famine,
 * puis clôture. `etat.nuit` retient où l'on en est entre deux écrans.
 */
import { REGLES } from './constantes.js';
import { changerMoral, changerMoralDe, moralEquipe } from './moral.js';
import { famine, besoin, aPayer, deciderCorps, sacrifier } from './famine.js';
import { nuitDesMalades, soinsUtiles } from './maladie.js';
import { evenementEquipe, momentPositif } from './evenements.js';
import { inaptes } from './equipage.js';
import { gagnerXp, atout } from './competences.js';
import { terminer } from './fin.js';
import { moralRepasBonus, comboActif } from './combos.js';
import { bonusChef } from './bonus.js';
import { proposerSoiree, faireActivite, activiteParId } from './activites.js';
import { ouvrirMini } from './minijeux.js';
import { prendLEau, colmater, finDeNuit } from './radeau.js';

/** Niveau des stocks selon le nombre de repas d'avance [ORIG]. */
export function niveauStock(etat, contenu) {
  const ratio = etat.vivres / besoin(etat, contenu);
  if (ratio < 0.5) return { libelle: 'Famine', moral: -8 };
  if (ratio < 1.5) return { libelle: 'Rationnement', moral: -3 };
  if (ratio < 3) return { libelle: 'Équilibre', moral: 0 };
  return { libelle: 'Abondance', moral: 2 };
}

/** Photo de l'équipe, pour montrer avant → après sur une nuit à plusieurs écrans. */
export const photo = (etat) => ({
  ids: etat.equipage.map((m) => m.id), vivres: etat.vivres, moral: moralEquipe(etat),
  inaptes: inaptes(etat), outils: etat.inventaire.outils, radeau: etat.radeau,
});

/** Moral des stocks (une seule fois [CORR]), puis jour suivant. */
function cloturer(ctx) {
  const { etat, contenu } = ctx;
  if (etat.equipage.length) {
    const stock = niveauStock(etat, contenu);
    if (stock.moral) {
      const avant = moralEquipe(etat);
      changerMoral(ctx, stock.moral);
      const ecart = moralEquipe(etat) - avant;
      // Les deux parts sont dites : le total peut monter malgré les réserves maigres.
      const repas = etat.nuit.repasMoral > 0 ? ` Le repas avait rendu +${etat.nuit.repasMoral}.` : '';
      ctx.ligne(stock.moral > 0 ? `Beaucoup de nourriture : le moral monte (+${ecart}).`
        : `Peu de nourriture : le moral baisse (−${-ecart}).${repas}`, stock.moral > 0 ? 'bon' : 'mauvais');
    }
    gagnerXp(ctx, REGLES.xp.nuit);
  }
  etat.encouragementUtilise = false;
  etat.jour += 1;
  if (etat.jour > etat.joursTotal) {
    terminer(etat, false, 'submersion');
    ctx.ligne('L\'eau recouvre tout.', 'mauvais');
  }
  // Après le test des jours : « plus de jours » l'emporte la même nuit.
  finDeNuit(ctx);
  etat.nuit.close = true;
  return { type: 'bilanNuit' };
}

/** Le repas, quand les vivres suffisent. Sert aussi au quai. */
export function manger(ctx) {
  const { etat, contenu } = ctx;
  const n = aPayer(etat, contenu);
  etat.repasOffert = false;
  etat.vivres -= n;
  const offert = etat.nuit?.soupe ? 'Le repas du soir : soupe de rien.' : 'Le repas du soir : offert par le chef.';
  ctx.ligne(n ? `Le repas du soir : ${n} ration${n > 1 ? 's' : ''}.` : offert);
  const avant = moralEquipe(etat);
  changerMoral(ctx, REGLES.moralRepas + moralRepasBonus(etat, contenu) + bonusChef(etat, contenu, 'moralSoir'));
  // Repas chaud : +1 pour chacun, sans les caractères (un si petit gain se perdrait à l'arrondi).
  if (atout(etat, contenu, 'repasChaud')) for (const m of etat.equipage) changerMoralDe(m, REGLES.atouts.repasChaud);
  // Au quai il n'y a pas de nuit en cours : rien à retenir.
  if (etat.nuit) etat.nuit.repasMoral = moralEquipe(etat) - avant; // redit avec le malus des réserves
}

/** Soupe de rien : le repas gratuit sert le premier soir où les rations ne suffisent pas. */
function servirSoupe(ctx) {
  const { etat, contenu } = ctx;
  if (!soupePrete(etat, contenu)) return;
  etat.usages = { ...etat.usages, soupe: true };
  etat.repasOffert = true;
  if (etat.nuit) etat.nuit.soupe = true;
}

/** Vrai si la Soupe de rien nourrira tout le monde ce soir (rations insuffisantes, pas encore servie). */
export const soupePrete = (etat, contenu) => !etat.usages?.soupe && etat.vivres < aPayer(etat, contenu)
  && atout(etat, contenu, 'soupeDeRien');

/** Disette : la famine si rien n'a changé depuis, puis la clôture. */
function disette(ctx) {
  const { etat, contenu } = ctx;
  servirSoupe(ctx);
  if (etat.vivres < aPayer(etat, contenu)) return famine(ctx) ?? cloturer(ctx);
  manger(ctx);
  return cloturer(ctx);
}

/**
 * Dîner, maladies puis événement du soir. Quand les vivres suffisent, on mange
 * avant tout tirage : le prélèvement est exactement le repas annoncé à l'écran.
 */
function veillee(ctx) {
  const { etat, contenu } = ctx;
  servirSoupe(ctx);
  const servi = etat.vivres >= aPayer(etat, contenu);
  const finir = () => (servi ? cloturer(ctx) : disette(ctx));
  if (servi) manger(ctx);
  etat.nuit.corps = nuitDesMalades(ctx);
  if (!etat.equipage.length) return cloturer(ctx);
  evenementEquipe(ctx);
  if (!etat.equipage.length) return cloturer(ctx);
  momentPositif(ctx);
  return finir();
}

/**
 * Le bouillon : tous les malades et blessés guérissent, avant les soins et avant tout tirage de mort,
 * pour qu'aucun médicament ne soit dépensé pour rien.
 */
function bouillon(ctx) {
  const { etat, contenu } = ctx;
  if (!comboActif(etat, contenu, 'soins')) return;
  const gueris = etat.equipage.filter((m) => m.estMalade || m.estBlesse);
  if (!gueris.length) return;
  for (const m of gueris) {
    m.estMalade = false;
    m.estBlesse = false;
  }
  ctx.ligne(`Le bouillon remet tout le monde debout : ${gueris.map((m) => ctx.nom(m)).join(', ')}.`, 'bon');
}

/** Commence la nuit ; les soins, s'ils sont possibles, passent avant tout [DÉC-12]. */
export function passerLaNuit(ctx) {
  const { etat } = ctx;
  etat.nuit = { corps: 0, avant: photo(etat), lignes: [], victimes: [] };
  bouillon(ctx);
  // Le radeau qui prend l'eau passe avant les soins ; pas de soirée ce soir-là.
  if (prendLEau(etat)) return { type: 'fuite' };
  return avantDeDormir(ctx, true);
}

/** Les soins s'ils sont utiles, sinon la soirée éventuelle (`soiree`), puis la veillée. */
function avantDeDormir(ctx, soiree) {
  if (soinsUtiles(ctx.etat)) {
    ctx.nouveaute('soins');
    return { type: 'soins' };
  }
  // Un soir de soins n'a pas d'activité ; les autres en proposent parfois.
  return (soiree && proposerSoiree(ctx)) || veillee(ctx);
}

/** Réponse à la carte d'alerte : `outil`, `bricoleur` ou `null`, puis la nuit. */
export function reponseFuite(ctx, id) {
  colmater(ctx, id);
  return avantDeDormir(ctx, false);
}

/**
 * Réponse à l'écran du soir : `id` nul pour dormir, puis la nuit comme d'habitude. Une activité qui a son
 * mini-jeu l'ouvre ; la nuit reprend à sa conclusion.
 */
export function finDeSoiree(ctx, id) {
  const jeu = id ? activiteParId(ctx.contenu, id).jeu : null;
  if (jeu) return ouvrirMini(ctx, jeu, { type: 'veillee' });
  if (id) faireActivite(ctx, id);
  return veillee(ctx);
}

export const finDesSoins = (ctx) => veillee(ctx);
export const reponseCorps = (ctx, accepter) => deciderCorps(ctx, accepter) ?? cloturer(ctx);
export const reponseSacrifices = (ctx, nombre) => sacrifier(ctx, nombre) ?? cloturer(ctx);
