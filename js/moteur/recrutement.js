/**
 * Recrutement à deux candidats (PLAN_V3 § 3.3 et 10). Une recrue gagnée attend
 * dans `etat.enAttente` ; l'action se termine, puis l'écran « Qui monte ? » propose
 * un candidat par côté avant l'écran normal gardé dans `ecran.suite`.
 */
import { REGLES } from './constantes.js';
import { choisir, melanger } from './hasard.js';
import { mod } from './competences.js';
import { fiche, tirerFiche, creerMembre, souvenir, RANGS } from './equipage.js';
import { comptes, tableeDe } from './combos.js';

/** Deux candidats au plus : un tirage normal, puis de préférence quelqu'un qui complète une tablée. */
export function tirerCandidats(ctx, rangMin) {
  const { etat, contenu, rng } = ctx;
  const assez = (id) => !rangMin || RANGS.indexOf(fiche(contenu, id).rang) >= RANGS.indexOf(rangMin);
  // Plus personne du rang demandé : on revient à toute la pioche.
  const base = etat.pioche.some(assez) ? etat.pioche.filter(assez) : etat.pioche;
  if (!base.length) return [];
  const a = tirerFiche(rng, melanger(rng, base), contenu, 2 * mod(etat, contenu, 'RecruitChance'));
  const reste = base.length > 1 ? base.filter((id) => id !== a) : etat.pioche.filter((id) => id !== a);
  if (!reste.length) return [a];
  const n = comptes(etat, contenu);
  const tablees = contenu.tablees.filter((t) => (n[t.id] === 2 || n[t.id] === 3) && reste.some((id) => t.membres.includes(id)));
  const vivier = tablees.length ? (({ membres }) => reste.filter((id) => membres.includes(id)))(choisir(rng, tablees)) : reste;
  return [a, tirerFiche(rng, melanger(rng, vivier), contenu)];
}

/** Fait monter `id` : il quitte la pioche et apporte des vivres. */
export function embarquer(ctx, id) {
  const { etat, contenu, rng } = ctx;
  etat.pioche = etat.pioche.filter((p) => p !== id);
  const membre = creerMembre(rng, id, etat.jour);
  etat.equipage.push(membre);
  souvenir(membre, `A embarqué le jour ${etat.jour}.`);
  const mots = contenu.textes.repliques.recrue;
  ctx.ligne(`${fiche(contenu, id).nom} rejoint l'équipage : « ${mots[etat.compteurs.recrues % mots.length]} »`, 'bon');
  etat.vivres += REGLES.vivresParRecrue;
  ctx.ligne(`Dans son sac : ${REGLES.vivresParRecrue} rations.`, 'bon');
  etat.compteurs.recrues += 1;
}

/**
 * Écran du prochain choix en attente, ou null quand la file est vide. Un candidat
 * seul embarque sans question ; personne à proposer : quelques vivres.
 */
export function prochainRecrutement(ctx) {
  const { etat } = ctx;
  while (etat.enAttente.length) {
    const du = etat.enAttente[0];
    const plein = etat.equipage.length >= REGLES.equipageMax;
    const candidats = plein ? [] : tirerCandidats(ctx, du.rangMin);
    if (candidats.length === 2) return { type: 'recrutement', candidats };
    etat.enAttente.shift();
    if (candidats.length) embarquer(ctx, candidats[0]);
    else {
      etat.vivres += REGLES.vivresParRecrueImpossible;
      ctx.ligne('Personne d\'autre ne peut monter à bord. Le radeau récupère quelques rations.', 'neutre');
    }
  }
  return null;
}
