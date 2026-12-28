/**
 * Le radeau s'abîme (docs/PLAN_V6_radeau.md). Seul module qui modifie `etat.radeau` (planches, de 0 au maximum)
 * et `etat.fuite` (soirs en mer avant de couler ; un nombre seulement à 0 planche).
 */
import { REGLES } from './constantes.js';
import { chance } from './hasard.js';
import { comptes, groupesDe } from './combos.js';
import { vitesse } from './traversee.js';
import { atout } from './competences.js';
import { terminer } from './fin.js';

/** Planches qui manquent. */
export const manquantes = (etat) => Math.max(0, REGLES.radeau.planches - etat.radeau);

/**
 * Enlève jusqu'à `n` planches, sans passer sous 0, et le dit avec la phrase de la `cause` (`mission`, `tempete`).
 * La dernière planche ouvre le compte des soirs ; à 0, plus rien ne change. Rend le nombre de planches perdues.
 */
export function abimer(ctx, n, cause) {
  const { etat, contenu } = ctx;
  const perdues = Math.min(Math.max(0, n), etat.radeau);
  if (!perdues) return 0;
  etat.radeau -= perdues;
  if (!etat.radeau) etat.fuite = REGLES.radeau.soirs;
  ctx.ligne(contenu.textes.radeau.perte[cause], 'mauvais');
  return perdues;
}

/**
 * La traversée use le radeau : une planche de moins toutes les `REGLES.radeau.usure` îles (0 : jamais).
 * Rien au refuge : la partie est gagnée.
 */
export function user(ctx, ile) {
  const tous = REGLES.radeau.usure;
  if (!tous || ile.estRefuge || ctx.etat.ilesAtteintes % tous) return;
  abimer(ctx, 1, 'usure');
}

/**
 * Planches qu'une journée de travail à terre rendrait maintenant (aperçu et résultat) : une, plus une par
 * Bricoleur à bord (Tesla et Merlin compris), plus une avec les Gants, jamais plus que ce qui manque.
 */
export function gainATerre(etat, contenu) {
  const { reparation, parBricoleur } = REGLES.radeau;
  const gants = atout(etat, contenu, 'gants') ? REGLES.atouts.gantsPlanche : 0;
  return Math.min(manquantes(etat), reparation + parBricoleur * comptes(etat, contenu).atelier + gants);
}

/** Remet jusqu'à `n` planches ; une planche remise arrête le compte des soirs. Rend le nombre remis. */
export function reparer(ctx, n) {
  const { etat } = ctx;
  const mises = Math.min(Math.max(0, n), manquantes(etat));
  if (!mises) return 0;
  etat.radeau += mises;
  etat.fuite = null;
  return mises;
}

/** Le premier Bricoleur en forme (ni blessé ni malade), ou undefined. */
export const bricoleur = (etat, contenu) => etat.equipage.find((m) => !m.estBlesse && !m.estMalade
  && groupesDe(etat, contenu, m.id).includes('atelier'));

/** En mer à 0 planche : la carte d'alerte est due ce soir. */
export const prendLEau = (etat) => etat.lieu === 'mer' && etat.radeau === 0;

/** Pourquoi la réparation `id` (`outil`, `bricoleur`) est impossible en mer, ou ''. `null` : ne rien faire. */
export function refusColmatage(etat, contenu, id) {
  if (id === 'outil') {
    const n = REGLES.radeau.enMer.outils;
    if (etat.inventaire.outils >= n) return '';
    return etat.inventaire.outils ? `Il faut ${n} outils` : 'Aucun outil';
  }
  if (id === 'bricoleur') return bricoleur(etat, contenu) ? '' : 'Aucun Bricoleur en forme';
  return '';
}

/**
 * La réponse à la carte d'alerte (l'appelant a vérifié qu'elle est permise) : un outil, ou un Bricoleur contre
 * une demi-journée de route ; `null` : on ne fait rien.
 */
export function colmater(ctx, id) {
  const { etat, contenu } = ctx;
  if (!id) return;
  const t = contenu.textes.fuite;
  const qui = id === 'bricoleur' ? bricoleur(etat, contenu) : null;
  if (id === 'outil') etat.inventaire.outils -= REGLES.radeau.enMer.outils;
  else etat.milesRestants += Math.round(vitesse(etat, contenu) * REGLES.radeau.enMer.journee);
  // En mer, le Bricoleur peut échouer : la route est perdue quand même et le trou reste.
  if (qui && !chance(ctx.rng, REGLES.radeau.enMer.chance)) {
    ctx.ligne(t.bricoleur.rate.replace('{nom}', ctx.nom(qui)), 'mauvais');
    return;
  }
  reparer(ctx, REGLES.radeau.reparation);
  ctx.ligne(qui ? t.bricoleur.fait.replace('{nom}', ctx.nom(qui)) : t.outil.fait, 'bon');
}

/**
 * La fin d'une nuit en mer à 0 planche : un soir de moins, et au dernier le radeau coule. Si les jours sont
 * finis la même nuit, la première raison de fin reste (`terminer`).
 */
export function finDeNuit(ctx) {
  const { etat, contenu } = ctx;
  if (!prendLEau(etat)) return;
  // Un radeau sans compte (ne devrait pas arriver) en ouvre un plutôt que de couler sans alerte.
  if (etat.fuite === null) etat.fuite = REGLES.radeau.soirs;
  etat.fuite = Math.max(0, etat.fuite - 1);
  if (etat.fuite || etat.fin || !etat.equipage.length) return;
  terminer(etat, false, 'naufrage');
  ctx.ligne(contenu.textes.fins.naufrage, 'mauvais');
}
