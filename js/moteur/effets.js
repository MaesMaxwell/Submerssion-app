/** Application du type unique `Effets`, pour les dilemmes et les événements (ARCHI § 4.2). */
import { entier, choisir } from './hasard.js';
import { changerMoral } from './moral.js';
import { recruter, choisirVictime, tuer } from './equipage.js';

const OBJETS = {
  outils: ['outil', 'outils'], armes: ['arme', 'armes'], medicaments: ['médicament', 'médicaments'],
  artefacts: ['objet ancien', 'objets anciens'],
};

/** Valeur d'un effet : entier fixe ou tirage dans [min, max]. */
export const tirerValeur = (rng, v) => (Array.isArray(v) ? entier(rng, v[0], v[1]) : v ?? 0);

/** Blesse ou rend malades n personnes encore valides. */
function atteindre(ctx, n, drapeau, phrase, notion) {
  for (let i = 0; i < n; i += 1) {
    const valides = ctx.etat.equipage.filter((m) => !m[drapeau]);
    if (!valides.length) return;
    const membre = choisir(ctx.rng, valides);
    membre[drapeau] = true;
    ctx.nouveaute(notion);
    ctx.ligne(`${ctx.nom(membre)} ${phrase}`, 'mauvais');
  }
}

/** Applique `effets` à l'état de travail de `ctx`. */
export function appliquerEffets(ctx, effets) {
  const { etat, rng } = ctx;
  const v = (cle) => tirerValeur(rng, effets[cle]);
  for (let i = v('recrues'); i > 0; i -= 1) recruter(ctx);
  for (let i = v('morts'); i > 0; i -= 1) {
    const victime = choisirVictime(ctx, 'accident');
    if (victime) tuer(ctx, victime, 'accident');
  }
  atteindre(ctx, v('blesses'), 'estBlesse', 'se blesse.', 'blessure');
  atteindre(ctx, v('malades'), 'estMalade', 'tombe malade.', 'maladie');
  const stock = etat.vivres;
  etat.vivres = Math.max(0, etat.vivres + v('vivres'));
  // La perte est dite en clair : le bilan du jour peut rester positif.
  if (etat.vivres < stock) ctx.ligne(`Rations en moins : ${stock - etat.vivres}.`, 'mauvais');
  // Premier objet d'un genre : on dit à quoi il sert.
  if (effets.armes) ctx.nouveaute('armes');
  if (effets.artefacts) ctx.nouveaute('artefacts');
  if (effets.medicaments) ctx.nouveaute('medicaments');
  changerMoral(ctx, v('moral'));
  if (effets.risque) etat.risque = Math.min(etat.risqueMax, Math.max(0.05, etat.risque + v('risque')));
  for (const objet of Object.keys(etat.inventaire)) {
    const avant = etat.inventaire[objet];
    etat.inventaire[objet] = Math.max(0, avant + v(objet));
    // Le récit dit ce qui a réellement changé (un stock vide ne peut pas baisser).
    const ecart = etat.inventaire[objet] - avant;
    if (!ecart || !OBJETS[objet]) continue;
    const n = Math.abs(ecart);
    ctx.ligne(`Vous ${ecart > 0 ? 'récupérez' : 'perdez'} ${n} ${OBJETS[objet][n > 1 ? 1 : 0]}.`, ecart > 0 ? 'bon' : 'mauvais');
  }
}
