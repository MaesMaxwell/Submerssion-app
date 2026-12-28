/** Effet de chaque action sur l'état de travail. */
import { explorer } from './exploration.js';
import { sauver } from './sauvetage.js';
import { partir, finirTraversee, apresMeteo, jourEnMer, choisirDestination, arriver, coutArret } from './traversee.js';
import { passerLaNuit, finDesSoins, finDeSoiree, reponseCorps, reponseSacrifices, reponseFuite, photo } from './nuit.js';
import { piocherDilemme, resoudreDilemme, noterDilemme, dilemmeParId, choixDe, indisponible } from './dilemmes.js';
import { soigner } from './maladie.js';
import { encourager } from './evenements.js';
import { acheter, noeudParId, atout } from './competences.js';
import { fabriquer } from './objets.js';
import { gainATerre, reparer } from './radeau.js';
import { embarquer, prochainRecrutement, relancer } from './recrutement.js';
import { recruter } from './equipage.js';
import { choisirChef, attendre, quitterLeQuai } from './quai.js';
import { envoyer, cloturer, recompensee, medicamentsDuButin } from './epreuves.js';
import { REGLES } from './constantes.js';
import { essai, versLeCalme, conclureMini, ouvrirSauvetage, ouvrirMini, proposerEcopage, finir, proposerDecombres, proposerToits } from './minijeux.js';
import { jeuPermis } from './frequence.js';
import {
  negociationPermise, ouvrirNegociation, parler, repliquer, conclureNegociation, proposerSurIle,
} from './negociations.js';

/** Sur une île : le choix entre fouiller et partir. */
function auMatin(ctx) {
  choisirDestination(ctx);
  // Quelqu'un à qui parler attend parfois sur l'île ; la journée reprend ensuite.
  return proposerSurIle(ctx) ?? { type: 'planification' };
}

/** Après une épreuve : on accoste si l'on arrivait, sinon le soir tombe en mer. */
function apresEpreuve(ctx) {
  return ctx.etat.epreuves.courante?.avantAccoster ? arriver(ctx) : { type: 'rapport', titre: 'En mer' };
}

/** Le bilan lu : récompense à 3 réussites, sinon la suite. */
function finEpreuve(ctx) {
  cloturer(ctx);
  // L'eau sur le pont : après une tempête qui a coûté des rations, on peut en reprendre. Entre les toits : après
  // les clochers ou le brouillard.
  const { id, perdues } = ctx.etat.epreuves.courante ?? {};
  return proposerEcopage(ctx, perdues, { type: 'epreuve' }) ?? proposerToits(ctx, id, { type: 'epreuve' }) ?? apresBilan(ctx);
}

/** La récompense si l'épreuve l'a gagnée, sinon la suite. */
const apresBilan = (ctx) => (recompensee(ctx.etat) ? { type: 'butin' } : apresEpreuve(ctx));

/** Ce qui reprend après un mini-jeu ou une négociation : la suite notée à son ouverture. */
function reprendreSuite(ctx, suite) {
  if (suite?.type === 'aLEau') return apresMeteo(ctx, { arret: suite.arret });
  if (suite?.type === 'epreuve') return apresBilan(ctx);
  if (suite?.type === 'traversee') return ctx.etat.equipage.length ? finirTraversee(ctx, { arret: Boolean(suite.arret) }) : { type: 'rapport', titre: 'En mer' };
  if (suite?.type === 'planification') return { type: 'planification' };
  // Les décombres : le rapport de la fouille revient, entier (voir `conclure`, moteur/index.js).
  if (suite?.type === 'rapport') return { ...suite };
  // Un jeu du soir : la nuit reprend là où l'activité l'aurait laissée.
  if (suite?.type === 'veillee') return finDesSoins(ctx);
  return { type: 'rapport', titre: 'En mer' };
}

/** Termine le mini-jeu en cours puis reprend la partie. */
const finMini = (ctx, facon) => reprendreSuite(ctx, conclureMini(ctx, facon));

/** Enchaîne selon l'écran : épreuve, matin, nuit ou nouvelle journée. */
function continuer(ctx) {
  const { type, phase } = ctx.etat.ecran;
  if (type === 'negociation') return reprendreSuite(ctx, conclureNegociation(ctx));
  if (type === 'epreuve') return phase === 'bilan' ? finEpreuve(ctx) : { type: 'epreuve', phase: 'probleme' };
  // Fouille éclair : ni nuit, ni repas, ni jour ; on reste sur l'île.
  if (type === 'rapport' && ctx.etat.ecran.eclair) return auMatin(ctx);
  if (type === 'rapport' || type === 'arrivee') return passerLaNuit(ctx);
  if (type === 'prologue') return { type: 'chef' };
  if (ctx.etat.lieu === 'mer') return jourEnMer(ctx); // la traversée reprend seule
  return auMatin(ctx);
}

/** La récompense d'après l'épreuve, puis la suite. */
function prendreButin(ctx, genre) {
  if (genre === 'recrue') {
    const avant = ctx.etat.enAttente.length;
    recruter(ctx);
    // Main tendue : la personne de la récompense apporte un médicament.
    if (ctx.etat.enAttente.length > avant && atout(ctx.etat, ctx.contenu, 'mainTendue')) {
      ctx.etat.enAttente[ctx.etat.enAttente.length - 1].medicament = true;
    }
  } else {
    const n = medicamentsDuButin(ctx.etat, ctx.contenu);
    ctx.etat.inventaire.medicaments += n;
    ctx.ligne(`Vous récupérez ${n} médicaments.`, 'bon');
  }
  return apresEpreuve(ctx);
}

/** Actions d'écran : chacune renvoie l'écran suivant. */
export const ACTIONS = {
  CONTINUER: continuer,
  CHEF: (ctx, { id }) => choisirChef(ctx, id),
  ATTENDRE: (ctx) => attendre(ctx),
  PARTIR: (ctx) => quitterLeQuai(ctx),
  EXPLORER: (ctx) => {
    // Photo et « première fouille » lues avant : la fouille les change.
    const debut = photo(ctx.etat);
    const premiere = ctx.etat.recurrence === 1;
    const rapport = explorer(ctx);
    return proposerDecombres(ctx, rapport, debut, premiere) ?? rapport;
  },
  // Une journée à terre pour le radeau, sans fouiller : la nuit suit comme après une fouille.
  REPARER: (ctx) => {
    const n = reparer(ctx, gainATerre(ctx.etat, ctx.contenu));
    ctx.ligne(ctx.contenu.textes.radeau.reparer.fait.replace('{n}', `${n} planche${n > 1 ? 's' : ''}`), 'bon');
    return { type: 'rapport', titre: 'Radeau réparé', reparation: true };
  },
  ENVOYER: (ctx, { id }) => envoyer(ctx, id),
  BUTIN: (ctx, { genre }) => prendreButin(ctx, genre),
  SAUVER: (ctx, { id }) => apresMeteo(ctx, sauver(ctx, id)),
  TRAVERSER: (ctx) => partir(ctx),
  MINI_ESSAI: (ctx, { choix }) => essai(ctx, choix),
  MINI_CALME: (ctx) => versLeCalme(ctx),
  MINI_ZONE: (ctx, { choix }) => finir(ctx, choix),
  MINI_FIN: (ctx) => finir(ctx),
  // Même envoi que SAUVER, mais joué ; « ne rien faire » ne se joue pas.
  REPECHER: (ctx, { id }) => ouvrirSauvetage(ctx, id),
  MINI_CONCLURE: (ctx) => finMini(ctx, 'fin'),
  MINI_PASSER: (ctx) => finMini(ctx, 'passer'),
  MINI_INTERROMPU: (ctx) => finMini(ctx, 'interrompu'),
  APPROCHER: (ctx) => {
    const id = piocherDilemme(ctx);
    const { negociation, gaffe } = dilemmeParId(ctx.contenu, id);
    // Possible à parler aujourd'hui : noté à l'approche, la carte ne changera plus.
    const ecran = { type: 'dilemme', id, ...(negociation && negociationPermise(ctx.etat, ctx.contenu, negociation.id) ? { parler: true } : {}) };
    // Même règle pour la gaffe : la carte dit à l'approche si ce choix se jouera.
    if (gaffe && jeuPermis(ctx.etat, 'gaffe')) ecran.gaffe = true;
    const interdits = choixDe(ctx.contenu, ecran).flatMap((c, i) => (indisponible(ctx.etat, c) ? [i] : []));
    return { ...ecran, ...(interdits.length ? { interdits } : {}) };
  },
  IGNORER: (ctx) => {
    ctx.ligne('Vous gardez le cap sans vous approcher.');
    return finirTraversee(ctx);
  },
  CHOISIR: (ctx, { choix }) => {
    const { ecran } = ctx.etat;
    // Une rencontre libre suit « Aller voir » (demi-journée prise) ; une rencontre imposée ne coûte pas de temps.
    const arret = !ecran.impose && coutArret(ctx);
    const { parler: occasion } = choixDe(ctx.contenu, ecran)[choix];
    if (occasion) return ouvrirNegociation(ctx, occasion, { type: 'traversee', arret }, 'dialogue');
    if (ecran.gaffe && choix === dilemmeParId(ctx.contenu, ecran.id).gaffe?.choix) {
      noterDilemme(ctx, ecran.id, choix);
      return ouvrirMini(ctx, 'gaffe', { type: 'traversee', arret });
    }
    resoudreDilemme(ctx, ecran.id, choix);
    return ctx.etat.equipage.length ? finirTraversee(ctx, { arret }) : { type: 'rapport', titre: 'En mer' };
  },
  PARLER: (ctx) => parler(ctx),
  PASSER_CHEMIN: (ctx) => {
    const { suite } = ctx.etat.negociation;
    ctx.etat.negociation = null;
    ctx.ligne('Vous passez votre chemin.');
    return reprendreSuite(ctx, suite);
  },
  REPLIQUE: (ctx, { choix }) => repliquer(ctx, choix),
  PASSER: (ctx) => finDesSoins(ctx),
  SOIR: (ctx, { id }) => finDeSoiree(ctx, id),
  COLMATER: (ctx, { id }) => reponseFuite(ctx, id),
  // Choix d'un candidat ; null : la file est vide, l'écran gardé de côté revient.
  RELANCER: (ctx) => relancer(ctx),
  RECRUTER: (ctx, { id }) => {
    const { genre, medicament } = ctx.etat.enAttente[0];
    // Au quai, la personne laissée repart pour la journée.
    if (genre === 'quai') ctx.etat.quai.refuses.push(...ctx.etat.ecran.candidats.filter((c) => c !== id));
    embarquer(ctx, id, genre, medicament);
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
  FABRIQUER: (ctx, { id }) => fabriquer(ctx, id),
  AMELIORER: (ctx, { id }) => {
    const n = noeudParId(ctx.contenu, id);
    acheter(ctx.etat.profil, n);
    ctx.ligne(`Compétence acquise : ${n.nom}.`, 'bon');
  },
};
