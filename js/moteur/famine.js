/** Famine, corps et sacrifices (ARCHI § 6.7). */
import { REGLES } from './constantes.js';
import { choisirVictime, tuer } from './equipage.js';
import { changerMoral, moralEquipe } from './moral.js';
import { mod, aSavoirSpecial } from './competences.js';
import { rationsEnMoins } from './combos.js';

/**
 * Le repas de ce soir, terme par terme : 1 ration par personne, moins la Cuisine, puis les bonus
 * achetés ; au moins 1. `bonus` est positif quand ils font économiser, négatif quand ils coûtent ;
 * `plancher` dit que le minimum d'une ration a joué. L'écran et le repas lisent cette seule fonction.
 */
export function detailRepas(etat, contenu) {
  const aBord = etat.equipage.length;
  const cuisine = rationsEnMoins(etat, contenu);
  const brut = aBord - cuisine;
  const calcule = Math.round(brut * mod(etat, contenu, 'FoodEfficiency') * mod(etat, contenu, 'FoodWasting'));
  return {
    aBord, cuisine, bonus: brut > 0 ? brut - calcule : 0, total: Math.max(1, calcule), plancher: calcule < 1,
  };
}

/** Rations nécessaires ce soir. */
export const besoin = (etat, contenu) => detailRepas(etat, contenu).total;

/** Rations réellement prises ce soir : aucune pour le repas offert après une île. */
export const aPayer = (etat, contenu) => (etat.repasOffert ? 0 : besoin(etat, contenu));

/** Morts de faim. Le manque est calculé AVANT de consommer les vivres [CORR]. */
export function mortsDeFaim(vivres, besoinDuSoir, pop, survivant = false) {
  const manque = besoinDuSoir - vivres;
  if (manque <= 0 || pop <= 0) return 0;
  const nonNourris = Math.min(pop, Math.ceil((manque * pop) / besoinDuSoir));
  const morts = nonNourris - (survivant ? 1 : 0);
  return Math.max(0, Math.min(morts, Math.ceil(pop / 2))); // au plus la moitié [DÉC-15]
}

const mortsAttendus = (ctx) => mortsDeFaim(ctx.etat.vivres, besoin(ctx.etat, ctx.contenu),
  ctx.etat.equipage.length);

const manque = (ctx) => besoin(ctx.etat, ctx.contenu) - ctx.etat.vivres;

const augmenterRisque = (etat, n) => { etat.risque = Math.min(etat.risqueMax, etat.risque + n); };

/** Sacrifices possibles : des armes, un moral effondré et plus d'une personne [ORIG]. */
export function maxSacrifices(ctx) {
  const { etat } = ctx;
  const m = manque(ctx);
  if (m <= 0 || etat.inventaire.armes < 1 || etat.equipage.length < 2) return 0;
  if (moralEquipe(etat) >= REGLES.moralSeuilSacrifice) return 0;
  return Math.min(etat.equipage.length - 1, Math.ceil(m / REGLES.vivresParSacrifice));
}

/** Résolution finale : on mange si c'est possible (sans bonus), sinon la faim frappe. */
function resoudre(ctx) {
  const { etat, contenu } = ctx;
  const n = aPayer(etat, contenu);
  if (etat.vivres >= n) {
    etat.repasOffert = false;
    etat.vivres -= n;
    ctx.ligne(`Le repas du soir : ${n} ration${n > 1 ? 's' : ''}.`);
    return null;
  }
  const morts = mortsAttendus(ctx);
  ctx.ligne('Les rations ne suffisent pas. La famine frappe.', 'mauvais');
  etat.vivres = 0;
  for (let i = 0; i < morts; i += 1) tuer(ctx, choisirVictime(ctx, 'famine'), 'famine');
  changerMoral(ctx, REGLES.moralFamine);
  return null;
}

/**
 * Passe à la question suivante : sacrifices s'ils sont possibles, sinon résolution.
 * Renvoie un écran, ou null quand la nuit peut se clore.
 */
export function apresCorps(ctx) {
  const max = maxSacrifices(ctx);
  if (!max) return resoudre(ctx);
  // Les victimes sont tirées maintenant : l'écran peut annoncer exactement ce qui arrivera.
  let restants = [...ctx.etat.equipage];
  ctx.etat.nuit.victimes = [];
  for (let i = 0; i < max; i += 1) {
    const v = choisirVictime(ctx, 'cannibalisme', restants);
    ctx.etat.nuit.victimes.push(v.id);
    restants = restants.filter((m) => m !== v);
  }
  return { type: 'sacrifices', max };
}

/** Début d'une famine. Renvoie un écran (corps, sacrifices) ou null. */
export function famine(ctx) {
  const { etat, contenu } = ctx;
  const mots = contenu.textes.repliques.penurie;
  const temoin = etat.equipage[etat.jour % etat.equipage.length];
  ctx.ligne(`${ctx.nom(temoin)} : « ${mots[etat.jour % mots.length]} »`, 'mauvais');
  ctx.nouveaute('famine');
  if (!etat.reserveUtilisee && aSavoirSpecial(etat, contenu)) {
    etat.reserveUtilisee = true;
    etat.vivres = 0;
    ctx.ligne('Votre dernière réserve nourrit tout le monde ce soir.', 'bon');
    return null;
  }
  if (etat.nuit.corps > 0) return { type: 'corps' };
  return apresCorps(ctx);
}

/** Réponse à l'écran des corps. */
export function deciderCorps(ctx, accepter) {
  const { etat } = ctx;
  const n = etat.nuit.corps;
  if (accepter) {
    etat.vivres += REGLES.vivresParCorps * n;
    etat.compteurs.cannibalisme += n;
    changerMoral(ctx, REGLES.moralParCorps * n);
    augmenterRisque(etat, etat.risqueCannibalisme / 2);
    ctx.ligne('La faim l\'a emporté. Les corps ont été mangés.', 'mauvais');
  } else {
    changerMoral(ctx, REGLES.moralSepulture);
    ctx.ligne('Les morts ont été rendus à la mer.');
  }
  return apresCorps(ctx);
}

/** Sacrifie les `nombre` premières victimes tirées, puis résout la faim. */
export function sacrifier(ctx, nombre) {
  const { etat } = ctx;
  for (const id of etat.nuit.victimes.slice(0, nombre)) {
    const victime = etat.equipage.find((m) => m.id === id);
    if (!victime) continue;
    tuer(ctx, victime, 'cannibalisme');
    etat.compteurs.cannibalisme += 1;
    etat.vivres += REGLES.vivresParSacrifice;
    changerMoral(ctx, REGLES.moralSacrifice);
    augmenterRisque(etat, etat.risqueCannibalisme);
  }
  return resoudre(ctx);
}

/** Pour chaque nombre de sacrifices, les morts qui s'ensuivent (simulé sur une copie). */
export function previsionSacrifices(etat, contenu) {
  return Array.from({ length: (etat.ecran.max ?? 0) + 1 }, (_, n) => {
    const copie = structuredClone(etat);
    const ctx = {
      etat: copie, contenu, deuil: 0, rng: () => 0.5, ligne() {}, nouveaute() {}, nom: () => '',
    };
    const avant = copie.compteurs.famine;
    sacrifier(ctx, n);
    const faim = copie.compteurs.famine - avant;
    return { n, faim, total: n + faim };
  });
}
