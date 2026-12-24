/** Événements d'île et d'équipe, moments positifs et encouragement (ARCHI § 6.4 et 6.6). */
import { REGLES } from './constantes.js';
import { chance, entier, pondere, choisir } from './hasard.js';
import { appliquerEffets } from './effets.js';
import { moralEquipe, changerMoralDe } from './moral.js';
import { souvenir } from './equipage.js';
import { mod } from './competences.js';

function jouer(ctx, ev) {
  ctx.etat.paquets.evenements.push(ev.id);
  ctx.ligne(`${ev.titre}. ${ev.description}`, ev.ton);
  appliquerEffets(ctx, ev.effets);
}

/** Les événements heureux sont favorisés par les savoirs de chance. */
const poids = (ctx) => (e) => e.poids
  * (e.ton === 'bon' ? mod(ctx.etat, ctx.contenu, 'LuckyEvent') * mod(ctx.etat, ctx.contenu, 'UnluckyEvent') : 1);

/** Au plus un événement non encore vu par fouille. */
export function evenementIle(ctx, ile) {
  const restants = ile.evenements.filter((e) => !ctx.etat.paquets.evenements.includes(e.id));
  const p = Math.min(0.9, REGLES.pEvenementIle * mod(ctx.etat, ctx.contenu, 'ExplorationInsight'));
  if (!restants.length || !chance(ctx.rng, p)) return;
  jouer(ctx, pondere(ctx.rng, restants, poids(ctx)));
}

const remplit = (etat, si = {}) => (si.moralMin === undefined || moralEquipe(etat) >= si.moralMin)
  && (si.moralMax === undefined || moralEquipe(etat) <= si.moralMax)
  && (si.lieu === undefined || etat.lieu === si.lieu)
  && (si.objet === undefined || etat.inventaire[si.objet] > 0);

/** Événement du soir, tiré selon son poids [CORR] ; pas de redite avant épuisement. */
export function evenementEquipe(ctx) {
  const { etat, contenu, rng } = ctx;
  if (!chance(rng, REGLES.pEvenementEquipe)) return;
  const possibles = (contenu.evenementsEquipe ?? []).filter((e) => remplit(etat, e.si));
  let restants = possibles.filter((e) => !etat.paquets.evenements.includes(e.id));
  if (!restants.length && possibles.length) {
    const rendus = new Set(possibles.map((e) => e.id));
    etat.paquets.evenements = etat.paquets.evenements.filter((id) => !rendus.has(id));
    restants = possibles;
  }
  if (restants.length) jouer(ctx, pondere(rng, restants, poids(ctx)));
}

/** Petit moment heureux d'une seule personne, au plus un par nuit [ORIG, TMG:447-496]. */
export function momentPositif(ctx) {
  const { etat, contenu, rng } = ctx;
  const elu = etat.equipage.find(() => chance(rng, REGLES.pMomentPositif));
  if (!elu) return;
  const textes = contenu.textes.moments;
  // Rotation : le même moment ne revient pas avant que tous soient passés.
  const texte = textes[etat.compteurs.moments % textes.length];
  etat.compteurs.moments += 1;
  changerMoralDe(elu, 8);
  souvenir(elu, `${texte.souvenir} (jour ${etat.jour})`);
  const autres = etat.equipage.filter((m) => m !== elu);
  const ami = autres.length ? choisir(rng, autres) : null;
  if (texte.duo && ami) changerMoralDe(ami, 5);
  const phrase = texte.duo && !ami ? 'retrouve un peu d\'espoir.' : texte.phrase.replace('{ami}', ami ? ctx.nom(ami) : '');
  ctx.ligne(`${ctx.nom(elu)} ${phrase}`, 'bon');
}

/** Encouragement : une fois par jour pour toute l'équipe [CORR]. */
export function encourager(ctx, id) {
  const membre = ctx.etat.equipage.find((m) => m.id === id);
  changerMoralDe(membre, entier(ctx.rng, ...REGLES.encouragement));
  souvenir(membre, `Vos encouragements, jour ${ctx.etat.jour}.`);
  ctx.etat.encouragementUtilise = true;
  ctx.ligne(`Vous encouragez ${ctx.nom(membre)}. Son moral remonte.`, 'bon');
}
