/** Moral (ARCHI § 6.2). Le moral d'équipe n'est jamais stocké : c'est la moyenne [CORR]. */
import { REGLES } from './constantes.js';
import { mod } from './competences.js';

const borner = (v) => Math.min(100, Math.max(0, Math.round(v)));

/** Moyenne arrondie des moraux individuels (50 si plus personne). */
export function moralEquipe(etat) {
  if (!etat.equipage.length) return 50;
  return Math.round(etat.equipage.reduce((s, m) => s + m.moral, 0) / etat.equipage.length);
}

/** Ce que le moral ajoute (ou retire) à la vitesse : 0,1 = 10 % plus rapide. Lu par la vitesse et l'écran. */
export const vitesseDuMoral = (moral) => (moral - 50) / 200;

/** Change le moral d'une personne. */
export function changerMoralDe(membre, d) {
  membre.moral = borner(membre.moral + d);
}

/** Changement collectif, modulé par l'optimisme (gains) ou la résilience (pertes) [DÉC-5]. */
export function changerMoral(ctx, d) {
  if (!d) return;
  const { etat, contenu } = ctx;
  const facteur = d > 0
    ? mod(etat, contenu, 'MoraleBoost') * mod(etat, contenu, 'MoraleDown')
    : 1;
  for (const m of etat.equipage) {
    // Un moral déjà haut monte deux fois moins vite : il ne reste pas collé au maximum.
    const usure = d > 0 && m.moral >= REGLES.moralHaut ? REGLES.freinMoralHaut : 1;
    changerMoralDe(m, d * facteur * usure * (d > 0 ? 0.5 + m.traits.optimisme : 1.5 - m.traits.resilience));
  }
}

/** Applique le deuil cumulé d'une action, plafonné à 15 par survivant [DÉC-6]. */
export function appliquerDeuil(etat, deuil) {
  if (deuil <= 0) return;
  const perte = Math.min(REGLES.deuilMax, deuil);
  for (const m of etat.equipage) changerMoralDe(m, -perte);
}
