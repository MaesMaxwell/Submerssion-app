/** Effet de chaque action sur l'état de travail. */
import { explorer } from './exploration.js';
import { partir, finirTraversee, jourEnMer, choisirDestination } from './traversee.js';
import { passerLaNuit, finDesSoins, reponseCorps, reponseSacrifices } from './nuit.js';
import { piocherDilemme, resoudreDilemme, dilemmeParId, indisponible } from './dilemmes.js';
import { soigner } from './maladie.js';
import { encourager } from './evenements.js';
import { monter } from './competences.js';

/** Enchaîne selon l'écran : matin, nuit ou nouvelle journée. */
function continuer(ctx) {
  const { type } = ctx.etat.ecran;
  if (type === 'rapport' || type === 'arrivee') return passerLaNuit(ctx);
  if (ctx.etat.lieu === 'mer') return jourEnMer(ctx); // la traversée reprend seule
  choisirDestination(ctx);
  return { type: 'planification' };
}

/** Actions d'écran : chacune renvoie l'écran suivant. */
export const ACTIONS = {
  CONTINUER: continuer,
  EXPLORER: (ctx) => explorer(ctx),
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
    return ctx.etat.equipage.length ? finirTraversee(ctx) : { type: 'rapport', titre: 'En mer' };
  },
  PASSER: (ctx) => finDesSoins(ctx),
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
    ctx.ligne(`Savoir appris : ${c.nom}.`, 'bon');
  },
};
