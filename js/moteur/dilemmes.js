/** Dilemmes (ARCHI § 6.5). */
import { REGLES } from './constantes.js';
import { chance, melanger } from './hasard.js';
import { appliquerEffets } from './effets.js';
import { changerMoral } from './moral.js';
import { gagnerXp } from './competences.js';
import { besoin } from './famine.js';

export const dilemmeParId = (contenu, id) => contenu.dilemmes.find((d) => d.id === id);

/**
 * Les deux choix de la carte telle qu'elle est posée : `parler` remplace l'un d'eux par « Parler », qui ne
 * donne ni ne coûte rien tant que le dialogue n'est pas fini. Le moteur et la vue passent par ici.
 */
export function choixDe(contenu, ecran) {
  const d = dilemmeParId(contenu, ecran.id);
  if (!d) return undefined;
  return d.choix.map((c, i) => (ecran.parler && d.negociation?.choix === i
    ? { libelle: 'Parler', effets: {}, risques: [], inhumain: false, parler: d.negociation.id } : c));
}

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

/** Ce qui manque à bord en ce moment : peu de repas d'avance, peu de monde, quelqu'un à soigner. */
export function manques(etat, contenu) {
  const { repas, monde } = REGLES.besoin;
  return {
    rations: etat.vivres < repas * besoin(etat, contenu),
    monde: etat.equipage.length < monde,
    remedes: etat.equipage.some((m) => m.estBlesse || m.estMalade),
  };
}

/**
 * Le choix tel qu'il vaut maintenant : ses gains sont plus gros quand on manque. Le moteur, la carte et la
 * carte de résultat passent tous par ici : ce qui est montré est ce qui est appliqué. Ne tire aucun hasard
 * et ne modifie ni l'état ni le contenu.
 */
export function selonBesoin(etat, contenu, choix) {
  const manque = manques(etat, contenu);
  const { rations, personnes, remedes } = REGLES.besoin;
  const ajouts = {
    vivres: manque.rations ? rations : 0,
    recrues: manque.monde ? personnes : 0,
    medicaments: manque.remedes ? remedes : 0,
  };
  const grossir = (effets) => Object.fromEntries(Object.entries(effets).map(([cle, v]) => {
    const n = ajouts[cle] ?? 0;
    // Une perte (valeur négative) reste telle qu'écrite.
    if (!n || (Array.isArray(v) ? v[0] : v) <= 0) return [cle, v];
    return [cle, Array.isArray(v) ? [v[0] + n, v[1] + n] : v + n];
  }));
  return { ...choix, effets: grossir(choix.effets), risques: choix.risques.map((r) => ({ ...r, effets: grossir(r.effets) })) };
}

/** Pioche un dilemme ; le paquet n'est remélangé qu'une fois épuisé. */
export function piocherDilemme(ctx) {
  const { etat, contenu, rng } = ctx;
  // Les cartes retirées restent dans le contenu (parties enregistrées) mais ne sortent plus.
  const piochable = (id) => !dilemmeParId(contenu, id)?.retire && !dilemmeParId(contenu, id)?.impose;
  etat.paquets.dilemmes = etat.paquets.dilemmes.filter(piochable);
  if (!etat.paquets.dilemmes.length) etat.paquets.dilemmes = melanger(rng, contenu.dilemmes.map((d) => d.id).filter(piochable));
  return etat.paquets.dilemmes.shift();
}

/** Ce que tout choix de rencontre compte, qu'il soit tiré ou joué à la gaffe. */
export function noterDilemme(ctx, id, index) {
  ctx.etat.compteurs.dilemmes += 1;
  ctx.ligne(`Vous avez choisi : ${dilemmeParId(ctx.contenu, id).choix[index].libelle.toLowerCase()}.`);
  gagnerXp(ctx, REGLES.xp.dilemme);
}

/** Effets fixes, puis chaque risque tiré séparément, puis la part inhumaine. */
export function resoudreDilemme(ctx, id, index) {
  // Le besoin se lit avant tout effet : c'est celui que la carte montrait.
  const choix = selonBesoin(ctx.etat, ctx.contenu, dilemmeParId(ctx.contenu, id).choix[index]);
  // Le carnet retient l'option : la prochaine fois, ses chiffres seront visibles.
  ctx.etat.profil.carnet ??= {};
  ctx.etat.profil.carnet[cleCarnet(id, index)] = true;
  noterDilemme(ctx, id, index);
  appliquerEffets(ctx, choix.effets);
  for (const r of choix.risques) {
    if (!chance(ctx.rng, r.p)) continue;
    ctx.ligne(r.texte);
    appliquerEffets(ctx, r.effets);
  }
  if (choix.inhumain) {
    ctx.etat.risque = Math.min(ctx.etat.risqueMax, ctx.etat.risque + REGLES.risqueCannibalisme);
    changerMoral(ctx, REGLES.moralInhumain);
    ctx.ligne('L\'équipage vit mal ce que vous avez fait.', 'mauvais');
  }
}
