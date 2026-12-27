/**
 * La nuit (ARCHI § 6.6) : soins, maladies, événement d'équipe, dîner, famine,
 * puis clôture. `etat.nuit` retient où l'on en est entre deux écrans.
 */
import { REGLES } from './constantes.js';
import { changerMoral, moralEquipe } from './moral.js';
import { famine, besoin, aPayer, deciderCorps, sacrifier } from './famine.js';
import { nuitDesMalades, soinsUtiles } from './maladie.js';
import { evenementEquipe, momentPositif } from './evenements.js';
import { inaptes } from './equipage.js';
import { gagnerXp } from './competences.js';
import { terminer } from './fin.js';
import { moralRepasBonus } from './combos.js';
import { bonusChef } from './bonus.js';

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
  inaptes: inaptes(etat), outils: etat.inventaire.outils,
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
  etat.nuit.close = true;
  return { type: 'bilanNuit' };
}

/** Le repas, quand les vivres suffisent. Sert aussi au quai. */
export function manger(ctx) {
  const { etat, contenu } = ctx;
  const n = aPayer(etat, contenu);
  etat.repasOffert = false;
  etat.vivres -= n;
  ctx.ligne(n ? `Le repas du soir : ${n} ration${n > 1 ? 's' : ''}.` : 'Le repas du soir : offert par le chef.');
  const avant = moralEquipe(etat);
  changerMoral(ctx, REGLES.moralRepas + moralRepasBonus(etat, contenu) + bonusChef(etat, contenu, 'moralSoir'));
  // Au quai il n'y a pas de nuit en cours : rien à retenir.
  if (etat.nuit) etat.nuit.repasMoral = moralEquipe(etat) - avant; // redit avec le malus des réserves
}

/** Disette : la famine si rien n'a changé depuis, puis la clôture. */
function disette(ctx) {
  const { etat, contenu } = ctx;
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

/** Commence la nuit ; les soins, s'ils sont possibles, passent avant tout [DÉC-12]. */
export function passerLaNuit(ctx) {
  const { etat } = ctx;
  etat.nuit = { corps: 0, avant: photo(etat), lignes: [], victimes: [] };
  if (soinsUtiles(etat)) {
    ctx.nouveaute('soins');
    return { type: 'soins' };
  }
  return veillee(ctx);
}

export const finDesSoins = (ctx) => veillee(ctx);
export const reponseCorps = (ctx, accepter) => deciderCorps(ctx, accepter) ?? cloturer(ctx);
export const reponseSacrifices = (ctx, nombre) => sacrifier(ctx, nombre) ?? cloturer(ctx);
