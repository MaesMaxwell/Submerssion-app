/** Dilemmes (ARCHI § 6.5). */
import { REGLES } from './constantes.js';
import { chance, melanger } from './hasard.js';
import { appliquerEffets } from './effets.js';
import { changerMoral } from './moral.js';
import { gagnerXp } from './competences.js';
import { probaRisque } from './combos.js';

export const dilemmeParId = (contenu, id) => contenu.dilemmes.find((d) => d.id === id);

/** Clé du carnet pour une option d'un dilemme. */
export const cleCarnet = (id, index) => `${id}:${index}`;
/** Vrai si cette option a déjà été choisie : ses effets complets sont alors montrés. */
export const connue = (profil, id, index) => profil?.carnet?.[cleCarnet(id, index)] === true;

const OBJET_REQUIS = { outils: 'aucun outil', armes: 'aucune arme', medicaments: 'aucun médicament', artefacts: 'aucun objet ancien' };

/** Pourquoi ce choix est impossible (il cède un objet que l'on n'a pas), ou '' s'il est permis. */
export function indisponible(etat, choix) {
  const manque = Object.keys(OBJET_REQUIS).find((o) => choix.effets[o] < 0 && etat.inventaire[o] < -choix.effets[o]);
  return manque ? `Impossible : ${OBJET_REQUIS[manque]}` : '';
}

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
  // Le carnet retient l'option : la prochaine fois, ses chiffres seront visibles.
  ctx.etat.profil.carnet ??= {};
  ctx.etat.profil.carnet[cleCarnet(id, index)] = true;
  ctx.ligne(`Vous avez choisi : ${choix.libelle.toLowerCase()}.`);
  appliquerEffets(ctx, choix.effets);
  // Les probabilités sont fixées au moment du choix, avec l'équipage d'alors.
  const probas = choix.risques.map((r) => probaRisque(ctx.etat, ctx.contenu, r));
  for (const [i, r] of choix.risques.entries()) {
    if (!chance(ctx.rng, probas[i])) continue;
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
