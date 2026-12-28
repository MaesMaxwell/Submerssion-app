/** Maladies, blessures et soins (ARCHI § 6.6, points 1 et 2). */
import { REGLES } from './constantes.js';
import { chance, entier, choisir } from './hasard.js';
import { fiche, choisirVictime, tuer, souvenir } from './equipage.js';
import { changerMoral, changerMoralDe } from './moral.js';
import { bonusGuerison } from './combos.js';
import { atout } from './competences.js';
import { bonusChef, plusABord } from './bonus.js';

/** Des soins sont-ils possibles et utiles ? */
export const soinsUtiles = (etat) => etat.inventaire.medicaments > 0
  && (etat.equipage.some((m) => m.estBlesse || m.estMalade) || etat.risque > REGLES.risqueSoins);

/** Cibles autorisées pour un médicament : les inaptes, et null si le radeau peut être assaini. */
export function ciblesSoins(etat) {
  if (etat.inventaire.medicaments <= 0) return [];
  const ids = etat.equipage.filter((m) => m.estBlesse || m.estMalade).map((m) => m.id);
  return etat.risque > REGLES.risqueMin ? [...ids, null] : ids;
}

/** Guérit une personne par un médicament. */
function guerir(ctx, membre) {
  membre.estBlesse = false;
  membre.estMalade = false;
  changerMoralDe(membre, REGLES.medicamentMoral);
  souvenir(membre, `Soins reçus le jour ${ctx.etat.jour}.`);
  ctx.ligne(`${ctx.nom(membre)} va mieux.`, 'bon');
}

/** Docteur à bord : une personne guérie chaque nuit, un malade avant un blessé. */
function ronde(ctx) {
  const { etat, contenu } = ctx;
  if (!plusABord(etat, contenu, 'soinNuit')) return;
  const m = etat.equipage.find((x) => x.estMalade) ?? etat.equipage.find((x) => x.estBlesse);
  if (!m) return;
  m.estMalade = false;
  m.estBlesse = false;
  ctx.ligne(`Le Docteur remet ${ctx.nom(m)} sur pied.`, 'bon');
}

/** Un médicament : une personne guérie (ou personne si id est null), et un radeau plus sain. */
export function soigner(ctx, id) {
  const { etat } = ctx;
  etat.inventaire.medicaments -= 1;
  etat.risque = Math.max(REGLES.risqueMin, etat.risque - REGLES.medicamentRisque);
  const membre = etat.equipage.find((m) => m.id === id);
  if (membre) {
    guerir(ctx, membre);
    // Chef Docteur : le même médicament en soigne une deuxième.
    const autre = bonusChef(etat, ctx.contenu, 'soinDouble') && etat.equipage.find((m) => m.estBlesse || m.estMalade);
    if (autre) guerir(ctx, autre);
  } else {
    ctx.ligne('Vous nettoyez le radeau.', 'bon');
  }
  changerMoral(ctx, REGLES.medicamentMoralEquipe);
}

/** Pansements : la guérison sans médicament est plus probable. */
const soinDesPansements = (etat, contenu) => (atout(etat, contenu, 'pansements') ? REGLES.atouts.pansements : 1);

/** Les malades déjà présents meurent ou guérissent ; renvoie le nombre de morts. */
function malades(ctx) {
  const { etat, contenu, rng } = ctx;
  let morts = 0;
  for (const m of etat.equipage.filter((x) => x.estMalade)) {
    if (chance(rng, fiche(contenu, m.id).maladie * REGLES.facteurMortMalade)) {
      if (tuer(ctx, m, 'maladie')) morts += 1;
    } else if (chance(rng, REGLES.pGuerisonMalade * bonusGuerison(etat, contenu) * soinDesPansements(etat, contenu))) {
      m.estMalade = false;
      ctx.ligne(`${ctx.nom(m)} n'est plus malade.`, 'bon');
    }
  }
  return morts;
}

/** Infection puis guérison naturelle des blessés ; renvoie le nombre de morts. */
function blesses(ctx) {
  const { etat, rng } = ctx;
  let morts = 0;
  let liste = etat.equipage.filter((x) => x.estBlesse);
  if (!liste.length) return 0;
  const p = REGLES.infectionBase + (REGLES.infectionParBlesses * liste.length) / etat.equipage.length;
  if (chance(rng, p)) {
    if (tuer(ctx, choisirVictime(ctx, 'infection', liste), 'maladie')) {
      changerMoral(ctx, REGLES.moralInfection);
      morts = 1;
    }
    liste = etat.equipage.filter((x) => x.estBlesse);
  }
  if (liste.length && chance(rng, REGLES.pGuerisonBlesses * bonusGuerison(etat, ctx.contenu)
    * soinDesPansements(etat, ctx.contenu))) {
    for (let n = entier(rng, 1, 2); n > 0 && liste.length; n -= 1) {
      const m = choisir(rng, liste);
      m.estBlesse = false;
      liste = liste.filter((x) => x !== m);
      ctx.ligne(`La blessure de ${ctx.nom(m)} a guéri.`, 'bon');
    }
    changerMoral(ctx, REGLES.moralGuerison);
  }
  return morts;
}

/** Nouveaux malades : ils ne peuvent pas mourir la même nuit [DÉC-13]. */
function contagion(ctx, epargnes) {
  const { etat, contenu, rng } = ctx;
  const commun = REGLES.facteurContagion * etat.risque
    * (atout(etat, contenu, 'eauBouillie') ? REGLES.atouts.eauBouillie : 1)
    * (atout(etat, contenu, 'quarantaine') ? REGLES.atouts.quarantaine : 1);
  for (const m of etat.equipage) {
    if (m.estMalade || epargnes.has(m.id)) continue;
    if (!chance(rng, Math.min(REGLES.contagionMax, fiche(contenu, m.id).maladie * commun))) continue;
    m.estMalade = true;
    changerMoralDe(m, REGLES.moralMalade);
    souvenir(m, `Maladie au jour ${etat.jour}.`);
    ctx.ligne(`${ctx.nom(m)} tombe malade.`, 'mauvais');
    ctx.nouveaute('maladie');
  }
}

/** Toute la phase de maladie d'une nuit ; renvoie le nombre de morts (les « corps »). */
export function nuitDesMalades(ctx) {
  // Ceux qui guérissent cette nuit ne retombent pas malades aussitôt.
  const dejaMalades = new Set(ctx.etat.equipage.filter((m) => m.estMalade).map((m) => m.id));
  ronde(ctx);
  let morts = malades(ctx);
  if (ctx.etat.equipage.length) morts += blesses(ctx);
  if (ctx.etat.equipage.length) contagion(ctx, dejaMalades);
  return morts;
}
