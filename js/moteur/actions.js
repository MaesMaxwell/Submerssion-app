/** Effet de chaque action sur l'état de travail. */
import { explorer } from './exploration.js';
import { sauver } from './sauvetage.js';
import { partir, finirTraversee, apresMeteo, jourEnMer, choisirDestination, arriver } from './traversee.js';
import { passerLaNuit, finDesSoins, reponseCorps, reponseSacrifices } from './nuit.js';
import { piocherDilemme, resoudreDilemme, dilemmeParId, indisponible } from './dilemmes.js';
import { soigner } from './maladie.js';
import { encourager } from './evenements.js';
import { monter } from './competences.js';
import { embarquer, prochainRecrutement, relancer } from './recrutement.js';
import { recruter } from './equipage.js';
import { choisirChef, attendre, quitterLeQuai } from './quai.js';
import { envoyer, cloturer, recompensee } from './epreuves.js';
import { REGLES } from './constantes.js';

/** Sur une île : le choix entre fouiller et partir. */
function auMatin(ctx) {
  choisirDestination(ctx);
  return { type: 'planification' };
}

/** Après une épreuve : on accoste si l'on arrivait, sinon le soir tombe en mer. */
function apresEpreuve(ctx) {
  return ctx.etat.epreuves.courante?.avantAccoster ? arriver(ctx) : { type: 'rapport', titre: 'En mer' };
}

/** Le bilan lu : récompense à 3 réussites, sinon la suite. */
function finEpreuve(ctx) {
  cloturer(ctx);
  return recompensee(ctx.etat) ? { type: 'butin' } : apresEpreuve(ctx);
}

/** Enchaîne selon l'écran : épreuve, matin, nuit ou nouvelle journée. */
function continuer(ctx) {
  const { type, phase } = ctx.etat.ecran;
  if (type === 'epreuve') return phase === 'bilan' ? finEpreuve(ctx) : { type: 'epreuve', phase: 'probleme' };
  if (type === 'rapport' || type === 'arrivee') return passerLaNuit(ctx);
  if (type === 'prologue') return { type: 'chef' };
  if (ctx.etat.lieu === 'mer') return jourEnMer(ctx); // la traversée reprend seule
  return auMatin(ctx);
}

/** La récompense d'après l'épreuve, puis la suite. */
function prendreButin(ctx, genre) {
  if (genre === 'recrue') recruter(ctx);
  else {
    ctx.etat.inventaire.medicaments += REGLES.butinMedicaments;
    ctx.ligne(`Vous récupérez ${REGLES.butinMedicaments} médicaments.`, 'bon');
  }
  return apresEpreuve(ctx);
}

/** Actions d'écran : chacune renvoie l'écran suivant. */
export const ACTIONS = {
  CONTINUER: continuer,
  CHEF: (ctx, { id }) => choisirChef(ctx, id),
  ATTENDRE: (ctx) => attendre(ctx),
  PARTIR: (ctx) => quitterLeQuai(ctx),
  EXPLORER: (ctx) => explorer(ctx),
  ENVOYER: (ctx, { id }) => envoyer(ctx, id),
  BUTIN: (ctx, { genre }) => prendreButin(ctx, genre),
  SAUVER: (ctx, { id }) => apresMeteo(ctx, sauver(ctx, id)),
  TRAVERSER: (ctx) => partir(ctx),
  APPROCHER: (ctx) => {
    const id = piocherDilemme(ctx);
    const interdits = dilemmeParId(ctx.contenu, id).choix
      .flatMap((c, i) => (indisponible(ctx.etat, c) ? [i] : []));
    return { type: 'dilemme', id, ...(interdits.length ? { interdits } : {}) };
  },
  IGNORER: (ctx) => {
    ctx.ligne('Vous gardez le cap sans vous approcher.');
    return finirTraversee(ctx);
  },
  CHOISIR: (ctx, { choix }) => {
    resoudreDilemme(ctx, ctx.etat.ecran.id, choix);
    // Un choix de rencontre suit toujours « Aller voir » : la demi-journée est prise.
    return ctx.etat.equipage.length ? finirTraversee(ctx, { arret: true }) : { type: 'rapport', titre: 'En mer' };
  },
  PASSER: (ctx) => finDesSoins(ctx),
  // Choix d'un candidat ; null : la file est vide, l'écran gardé de côté revient.
  RELANCER: (ctx) => relancer(ctx),
  RECRUTER: (ctx, { id }) => {
    const { genre } = ctx.etat.enAttente[0];
    // Au quai, la personne laissée repart pour la journée.
    if (genre === 'quai') ctx.etat.quai.refuses.push(...ctx.etat.ecran.candidats.filter((c) => c !== id));
    embarquer(ctx, id, genre);
    ctx.etat.enAttente.shift();
    return prochainRecrutement(ctx);
  },
  CORPS: (ctx, { accepter }) => reponseCorps(ctx, accepter),
  SACRIFIER: (ctx, { nombre }) => reponseSacrifices(ctx, nombre),
};

/** Actions libres : elles ne changent pas d'écran. */
export const LIBRES = {
  ENCOURAGER: (ctx, { id }) => encourager(ctx, id),
  SOIGNER: (ctx, { id }) => soigner(ctx, id),
  AMELIORER: (ctx, { id }) => {
    const c = ctx.contenu.competences.find((x) => x.id === id);
    monter(ctx.etat.profil, c);
    ctx.ligne(`Bonus appris : ${c.nom}.`, 'bon');
  },
};
