/** Fouille d'une île (ARCHI § 6.4). */
import { REGLES } from './constantes.js';
import { entier, chance } from './hasard.js';
import { inaptes, choisirVictime, tuer, qualite } from './equipage.js';
import { bonusFouille, facteurAccident, comptes } from './combos.js';
import { bonusChef, plusABord } from './bonus.js';
import { mod, gagnerXp } from './competences.js';
import { moralEquipe, changerMoral } from './moral.js';
import { appliquerEffets } from './effets.js';
import { evenementIle } from './evenements.js';
import { ileParId } from './traversee.js';

/** Vivres rapportés pour un tirage brut donné entre recolteMin et recolteMax. */
export function recolte(etat, contenu, tirage) {
  const pop = etat.equipage.length;
  const moral = moralEquipe(etat);
  const efficacite = Math.max(0.2, Math.min(1.2, Math.max(0.3, pop / 10))
    - (0.3 * inaptes(etat)) / Math.max(1, pop) + (moral - 50) / 200) * qualite(etat, contenu);
  let brut = Math.round(tirage * efficacite * mod(etat, contenu, 'ResourceMultiplier'));
  if (moral > 70) brut += 2;
  if (moral < 30) brut -= 1;
  if (inaptes(etat) > pop / 2) brut -= 2;
  brut += etat.inventaire.outils;
  // Les Bricoleurs ajoutent après le partage : le bonus annoncé est celui que l'on touche.
  // Chef Morgan : la 2e fouille d'une île vaut la 1re.
  const recurrence = etat.recurrence === 2 && bonusChef(etat, contenu, 'secondeFouille') ? 1 : etat.recurrence;
  return Math.max(1, Math.floor(brut / recurrence)) + bonusFouille(etat, contenu)
    + bonusChef(etat, contenu, 'fouilleParBricoleur') * comptes(etat, contenu).atelier
    + bonusChef(etat, contenu, 'fouille') + plusABord(etat, contenu, 'fouille');
}

/** Danger de l'île : blessés, mort ou vivres perdus, à parts égales [ORIG]. */
function danger(ctx, ile) {
  const { etat, contenu } = ctx;
  const p = ile.danger * mod(etat, contenu, 'AccidentReduction') * mod(etat, contenu, 'AccidentIncrease')
    * facteurAccident(etat, contenu);
  if (!chance(ctx.rng, p)) return;
  const sorte = entier(ctx.rng, 0, 2);
  if (sorte === 0) {
    ctx.ligne('Un accident survient pendant la fouille.', 'mauvais');
    appliquerEffets(ctx, { blesses: [1, 2], moral: -5 });
  } else if (sorte === 1) {
    // Un équipage réduit à une personne n'est pas tué par ce danger.
    if (ctx.etat.equipage.length > 1) {
      if (tuer(ctx, choisirVictime(ctx, 'accident'), 'accident', 'ne revient pas de la fouille.')) changerMoral(ctx, -10);
    } else {
      ctx.ligne('Vous échappez de peu au pire.', 'mauvais');
      changerMoral(ctx, -5);
    }
  } else {
    const perte = Math.min(ctx.etat.vivres, entier(ctx.rng, 1, 3));
    ctx.etat.vivres -= perte;
    ctx.ligne(`Un sac tombe à l'eau pendant la fouille. Rations perdues : ${perte}.`, 'mauvais');
    changerMoral(ctx, -3);
  }
}

/** Une journée de fouille : récolte, événement, danger. */
export function explorer(ctx) {
  const { etat, contenu, rng } = ctx;
  const ile = ileParId(contenu, etat.ileActuelle);
  const butin = recolte(etat, contenu, entier(rng, ile.recolteMin, ile.recolteMax));
  etat.vivres += butin;
  ctx.ligne(`La fouille rapporte ${butin} ration${butin > 1 ? 's' : ''}.`, 'bon');
  changerMoral(ctx, Math.round(5 / etat.recurrence)); // [DÉC-9]
  etat.recurrence += 1;
  etat.compteurs.explorations += 1;
  gagnerXp(ctx, REGLES.xp.exploration);
  evenementIle(ctx, ile);
  if (etat.equipage.length) danger(ctx, ile);
  return { type: 'rapport', titre: `Fouille : ${ile.nom}` };
}
