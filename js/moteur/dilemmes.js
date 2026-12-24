/** Dilemmes (ARCHI § 6.5). */
import { REGLES } from './constantes.js';
import { chance, melanger } from './hasard.js';
import { appliquerEffets } from './effets.js';
import { changerMoral } from './moral.js';
import { gagnerXp } from './competences.js';

export const dilemmeParId = (contenu, id) => contenu.dilemmes.find((d) => d.id === id);

/** Pioche un dilemme ; le paquet n'est remélangé qu'une fois épuisé. */
export function piocherDilemme(ctx) {
  const { etat, contenu, rng } = ctx;
  if (!etat.paquets.dilemmes.length) etat.paquets.dilemmes = melanger(rng, contenu.dilemmes.map((d) => d.id));
  return etat.paquets.dilemmes.shift();
}

/** Effets fixes, puis chaque risque tiré séparément, puis la part inhumaine. */
export function resoudreDilemme(ctx, id, index) {
  const choix = dilemmeParId(ctx.contenu, id).choix[index];
  ctx.etat.compteurs.dilemmes += 1;
  ctx.ligne(`Vous avez choisi : ${choix.libelle.toLowerCase()}.`);
  appliquerEffets(ctx, choix.effets);
  for (const r of choix.risques) {
    if (!chance(ctx.rng, r.p)) continue;
    ctx.ligne(r.texte);
    appliquerEffets(ctx, r.effets);
  }
  gagnerXp(ctx, REGLES.xp.dilemme);
  if (choix.inhumain) {
    ctx.etat.risque = Math.min(ctx.etat.risqueMax, ctx.etat.risque + REGLES.risqueCannibalisme);
    changerMoral(ctx, REGLES.moralInhumain);
    ctx.ligne('Ce que vous avez fait pèse sur les consciences.', 'mauvais');
  }
}
