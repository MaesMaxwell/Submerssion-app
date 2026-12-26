/**
 * SEULE porte d'entrée publique du moteur (ARCHI § 3.2).
 * Chaque fonction renvoie { ok, error, data } et ne lève jamais.
 */
import { ok, echec } from '../commun/resultat.js';
import { logErreur } from '../commun/journal.js';
import { REGLES, ECRANS_FERMES } from './constantes.js';
import { suivant } from './hasard.js';
import { nouvelEtat, halteNeuve } from './etat.js';
import { fiche } from './equipage.js';
import { appliquerDeuil } from './moral.js';
import { verifierPopulation } from './fin.js';
import { ACTIONS, LIBRES } from './actions.js';
import { ciblesSoins } from './maladie.js';
import { photo } from './nuit.js';
import { gagnerXp, refusApprentissage, assainirProfil, monter } from './competences.js';
import { construireVue, vueSavoirs } from './vue.js';
import { champFautif } from './sauvegarde.js';
import { prochainRecrutement } from './recrutement.js';
import { resterPossible, bossDeLActe } from './boss.js';
import { refusPayer, candidats } from './halte.js';
import { forcePossible } from './forces.js';
import { consequences, resultatLisible, INFORMATIFS } from './consequences.js';

import { dilemmeParId, indisponible } from './dilemmes.js';

const PAR_ECRAN = {
  prologue: () => [{ type: 'CONTINUER' }],
  rapport: () => [{ type: 'CONTINUER' }],
  arrivee: () => [{ type: 'CONTINUER' }],
  bilanNuit: () => [{ type: 'CONTINUER' }],
  planification: () => [{ type: 'EXPLORER' }, { type: 'TRAVERSER' }],
  apparition: () => [{ type: 'APPROCHER' }, { type: 'IGNORER' }],
  dilemme: () => [{ type: 'CHOISIR', choix: 0 }, { type: 'CHOISIR', choix: 1 }],
  soins: () => [{ type: 'PASSER' }],
  corps: () => [{ type: 'CORPS', accepter: false }, { type: 'CORPS', accepter: true }],
  sacrifices: (etat) => Array.from({ length: etat.ecran.max + 1 }, (_, nombre) => ({ type: 'SACRIFIER', nombre })),
  recrutement: (etat) => etat.ecran.candidats.map((id) => ({ type: 'RECRUTER', id })),
  annonceBoss: () => [{ type: 'CONTINUER' }],
  halte: (etat, contenu) => {
    // Sans le contenu, les recours ne peuvent pas être jugés : ils ne sont pas offerts.
    const boss = contenu?.boss ? bossDeLActe(etat, contenu) : null;
    return [{ type: 'AFFRONTER' }, ...(resterPossible(etat) ? [{ type: 'RESTER' }] : []),
      ...(boss && !refusPayer(etat, contenu, boss) ? [{ type: 'PAYER' }] : []),
      ...(boss ? candidats(etat, contenu, boss).map((id) => ({ type: 'ABANDONNER', id })) : [])];
  },
  epreuve: (etat) => (etat.ecran.forces ?? []).filter((f) => forcePossible(etat, f))
    .map((force) => ({ type: 'TENTER', force })),
  butin: (etat) => [{ type: 'BUTIN', genre: 'medicaments' },
    ...(etat.equipage.length < REGLES.equipageMax && etat.pioche.length ? [{ type: 'BUTIN', genre: 'recrue' }] : [])],
  fin: () => [],
};

/** Questions posées au milieu d'une nuit : les choix dus attendent le matin. */
const EN_PLEINE_NUIT = ['soins', 'corps', 'sacrifices'];

/** Actions autorisées : celles de l'écran, puis les actions libres (hors fin). */
function permises(etat, contenu) {
  const liste = PAR_ECRAN[etat.ecran.type](etat, contenu);
  if (ECRANS_FERMES.includes(etat.ecran.type)) return liste;
  if (etat.ecran.type === 'dilemme') {
    // `interdits` est noté à l'approche : la liste reste juste même sans le contenu.
    const choix = dilemmeParId(contenu ?? { dilemmes: [] }, etat.ecran.id)?.choix;
    const interdit = (i) => etat.ecran.interdits?.includes(i) || (choix && indisponible(etat, choix[i]));
    for (let i = liste.length - 1; i >= 0; i -= 1) {
      if (interdit(liste[i].choix)) liste.splice(i, 1);
    }
  }
  liste.push(...ciblesSoins(etat).map((id) => ({ type: 'SOIGNER', id })));
  if (!etat.encouragementUtilise) {
    liste.push(...etat.equipage.filter((m) => m.moral < REGLES.seuilEncouragement)
      .map((m) => ({ type: 'ENCOURAGER', id: m.id })));
  }
  liste.push(...(contenu?.competences ?? []).filter((c) => !refusApprentissage(etat.profil, c))
    .map((c) => ({ type: 'AMELIORER', id: c.id })));
  return liste;
}

const CHAMPS = ['type', 'choix', 'id', 'accepter', 'nombre', 'force', 'genre'];
const identiques = (a, b) => CHAMPS.every((c) => a[c] === b?.[c]);

/** hasOwn : une clé héritée d'Object (« constructor ») n'est pas un écran. */
const etatValide = (etat) => etat?.version === 1 && Object.hasOwn(PAR_ECRAN, etat.ecran?.type)
  && Array.isArray(etat.equipage);

/** Exécute `travail` et convertit toute exception en échec logué. */
function proteger(contexte, data, travail) {
  try {
    return travail();
  } catch (erreur) {
    logErreur(contexte, 'erreur interne', data, erreur);
    return echec('Une erreur interne est survenue.');
  }
}

function refuser(contexte, message, data) {
  logErreur(contexte, message, data);
  return echec(message);
}

/** Nouvelle partie. data : { etat }. */
export function creerPartie(options) {
  const { graine, profil, contenu } = options ?? {}; // null accepté, puis refusé proprement
  return proteger('moteur.creerPartie', { graine }, () => {
    if (!Number.isInteger(graine)) return refuser('moteur.creerPartie', 'graine invalide', graine);
    if (!contenu) return refuser('moteur.creerPartie', 'contenu absent', null);
    return ok({ etat: nouvelEtat(graine, profil, contenu) });
  });
}

/** Accepte ou refuse une partie enregistrée. data : { etat } au profil assaini. */
export function verifierSauvegarde(etat, contenu) {
  return proteger('moteur.verifierSauvegarde', null, () => {
    if (!contenu) return refuser('moteur.verifierSauvegarde', 'contenu absent', null);
    // Partie d'avant les recours de la halte : le champ absent vaut « rien utilisé ».
    const relu = etat && typeof etat === 'object' && etat.halte === undefined ? { ...etat, halte: halteNeuve() } : etat;
    const champ = champFautif(relu, contenu, Object.keys(PAR_ECRAN));
    if (champ) return refuser('moteur.verifierSauvegarde', `partie incomplète (${champ})`, champ);
    const saine = { ...relu, profil: assainirProfil(relu.profil) };
    // Elle doit aussi pouvoir s'afficher en entier.
    const vue = lire(saine, contenu);
    return vue.ok ? ok({ etat: saine }) : vue;
  });
}

/** Actions autorisées dans l'état donné. data : Action[]. */
export function actionsPossibles(etat, contenu) {
  return proteger('moteur.actionsPossibles', null, () => {
    if (!etatValide(etat)) return refuser('moteur.actionsPossibles', 'état invalide', null);
    return ok(permises(etat, contenu));
  });
}

/** Contexte de travail d'une action : état (copié), contenu, hasard et récit. */
function contexte(etat, contenu, tirage, lignes, nouveautes) {
  return {
    etat, contenu, deuil: 0, jalon: null,
    /** Fin de la part du choix : ce qui suit vient de la mer et de la route. */
    marquer() {
      const photoEtat = structuredClone(etat);
      appliquerDeuil(photoEtat, this.deuil);
      this.jalon = { etat: photoEtat, lignes: lignes.length };
    },
    rng: tirage ?? (() => suivant(etat)),
    /** `marque` : repère d'affichage gardé sur la ligne de l'écran, pas dans le journal. */
    ligne(texte, ton = 'neutre', marque) {
      lignes.push({ texte, ton, ...marque });
      // La nuit du dernier jour fait passer `jour` au-delà : le journal reste daté dans la partie.
      etat.journal.push({ jour: Math.min(etat.jour, etat.joursTotal), type: ton, texte });
    },
    /** Une notion rencontrée pour la première fois : l'écran l'expliquera une fois. */
    nouveaute(cle) {
      etat.profil.vus ??= [];
      if (etat.profil.vus.includes(cle)) return;
      etat.profil.vus.push(cle);
      nouveautes.push(cle);
    },
    nom: (membre) => fiche(contenu, membre.id).nom,
  };
}

/**
 * Applique une action sur une copie de l'état. data : { etat, evenements }.
 * `tirage` remplace le générateur (tests).
 */
export function appliquer(etat, action, contenu, options) {
  const tirage = options?.tirage;
  return proteger('moteur.appliquer', action, () => {
    if (!etatValide(etat) || !contenu) return refuser('moteur.appliquer', 'état ou contenu invalide', action);
    if (!permises(etat, contenu).some((a) => identiques(a, action))) {
      return refuser('moteur.appliquer', 'action non autorisée ici', { action, ecran: etat.ecran.type });
    }

    const copie = structuredClone(etat);
    const lignes = [];
    const nouveautes = [];
    const ctx = contexte(copie, contenu, tirage, lignes, nouveautes);
    const libre = Object.hasOwn(LIBRES, action.type);
    let suite = libre ? LIBRES[action.type](ctx, action) : ACTIONS[action.type](ctx, action);
    appliquerDeuil(copie, ctx.deuil);
    verifierPopulation(copie);
    if (copie.fin) {
      recompenserFin(ctx);
      copie.enAttente = [];
    }
    // Un recrutement repris rend l'écran gardé de côté ; un recrutement dû s'intercale.
    const reprise = !libre && action.type === 'RECRUTER';
    let attente = null;
    if (reprise) attente = suite;
    else if (!libre && !copie.fin && !EN_PLEINE_NUIT.includes(suite.type)) attente = prochainRecrutement(ctx);
    copie.journal = copie.journal.slice(-REGLES.journalMax);

    if (libre) {
      // L'écran reste ; pendant la nuit, le récit garde la trace du geste.
      // Deux listes distinctes : après un rechargement elles ne sont plus le même objet.
      if (copie.nuit) {
        copie.nuit.lignes.push(...lignes);
        copie.ecran.lignes = [...(copie.ecran.lignes ?? []), ...lignes];
      }
      if (nouveautes.length) copie.ecran.nouveautes = [...(copie.ecran.nouveautes ?? []), ...nouveautes];
    } else if (reprise) {
      reprendre(etat, copie, attente, lignes, nouveautes);
    } else {
      conclure(etat, copie, suite, lignes, nouveautes);
      if (attente) copie.ecran = intercaler(attente, copie.ecran);
    }
    return ok({ etat: copie, evenements: lignes, jalon: ctx.jalon });
  });
}

/** L'écran de choix passe devant ; `suite` est l'écran complet qui l'attend. */
const intercaler = (choix, suite) => ({ ...choix, suite, lignes: suite.lignes, nouveautes: suite.nouveautes });

/** Après un recrutement : le récit et le bilan de la phase reprennent, complétés. */
function reprendre(avant, copie, attente, lignes, nouveautes) {
  const { suite } = avant.ecran;
  const b = bilan(photo(avant), copie);
  const total = suite.bilan ? {
    inaptes: suite.bilan.inaptes + b.inaptes,
    outils: suite.bilan.outils + b.outils,
    vivres: suite.bilan.vivres + b.vivres,
    equipage: suite.bilan.equipage + b.equipage,
    moral: suite.bilan.moral + b.moral,
    morts: [...suite.bilan.morts, ...b.morts],
    arrivants: [...suite.bilan.arrivants, ...b.arrivants],
  } : b;
  const complet = {
    ...suite, lignes: [...(suite.lignes ?? []), ...lignes], bilan: total,
    nouveautes: [...(suite.nouveautes ?? []), ...nouveautes],
  };
  copie.ecran = attente ? intercaler(attente, complet) : complet;
}

/** Installe l'écran suivant, avec le récit et le bilan de toute la phase. */
function conclure(avant, copie, suite, lignes, nouveautes) {
  const nuit = copie.nuit;
  const recit = nuit ? [...nuit.lignes, ...lignes] : lignes;
  const debut = nuit ? nuit.avant : photo(avant);
  if (nuit) nuit.lignes = [...recit];
  // La nuit est finie (ou la partie) : on oublie où l'on en était.
  if (nuit?.close || copie.fin) copie.nuit = null;
  // L'écran final garde les lignes qui expliquent la fin.
  copie.ecran = copie.fin ? { type: 'fin', lignes: recit }
    : { ...suite, lignes: recit, bilan: bilan(debut, copie), nouveautes };
}

/** Expérience de fin : victoire et artefacts à bord. Aucune action ne suit la fin : une seule fois. */
function recompenserFin(ctx) {
  const { etat } = ctx;
  const gain = (etat.fin.victoire ? REGLES.xp.victoire : 0) + REGLES.xp.artefact * etat.inventaire.artefacts;
  if (gain) gagnerXp(ctx, gain);
}

/** Différences visibles entre la photo de départ et l'état d'arrivée. */
function bilan(debut, apres) {
  const fin = photo(apres);
  return {
    inaptes: fin.inaptes - debut.inaptes,
    outils: fin.outils - debut.outils,
    // Qui n'a pas de cause de mort est parti vivant (le guichet de l'Octroi).
    morts: debut.ids.filter((id) => !fin.ids.includes(id) && Object.hasOwn(apres.causes, id)),
    arrivants: fin.ids.filter((id) => !debut.ids.includes(id)),
    vivres: fin.vivres - debut.vivres,
    equipage: fin.ids.length - debut.ids.length,
    moral: fin.moral - debut.moral,
  };
}

/**
 * Ce que `action` a changé entre `avant` et `apres`. data : résultat à montrer,
 * ou null quand il n'y a rien à dire avant l'écran suivant. `nuitCalme` : la nuit
 * a été repliée, le résultat tient alors en une note sur la carte suivante.
 */
export function resumer(avant, apres, action, lignes, contenu, options) {
  return proteger('moteur.resumer', action, () => {
    if (!etatValide(avant) || !etatValide(apres) || !contenu || !Array.isArray(lignes)) {
      return refuser('moteur.resumer', 'état ou contenu invalide', action);
    }
    // Entre deux manches, la carte suivante dit déjà les points et la taxe.
    if (apres.ecran.type === 'epreuve') return ok(null);
    const r = consequences(avant, apres, action, lignes, contenu, options?.jalon);
    const raconte = INFORMATIFS.includes(apres.ecran.type);
    // Avant une carte à décider, une simple réplique ne vaut pas un appui de plus.
    const notable = r.changements.length || r.ensuite.length || r.morts.length || r.recrues.length || r.tablees.length;
    if (!raconte && !notable) return ok(null);
    r.note = Boolean(options?.nuitCalme) && !raconte && !apres.fin && !r.morts.length && !r.recrues.length;
    return ok(r);
  });
}

/** Tout ce que l'interface affiche. data : Vue. */
export function lire(etat, contenu) {
  return proteger('moteur.lire', null, () => {
    if (!etatValide(etat) || !contenu) return refuser('moteur.lire', 'état ou contenu invalide', null);
    const vue = construireVue(etat, contenu);
    // Un résultat abîmé est ignoré : il ne doit jamais empêcher de reprendre la partie.
    const r = etat.resultat ?? null;
    if (r !== null && !resultatLisible(r)) logErreur('moteur.lire', 'résultat illisible ignoré', null);
    vue.resultat = r !== null && resultatLisible(r)
      ? { ...r, attente: !r.note && !INFORMATIFS.includes(etat.ecran.type) } : null;
    return ok(vue);
  });
}

/** Apprend un savoir hors partie (menu). data : { profil }. */
export function ameliorerProfil(profil, idCompetence, contenu) {
  return proteger('moteur.ameliorerProfil', idCompetence, () => {
    const c = contenu?.competences?.find((x) => x.id === idCompetence);
    if (!c || profil?.version !== 1) return refuser('moteur.ameliorerProfil', 'savoir ou profil invalide', idCompetence);
    const copie = assainirProfil(profil);
    const refus = refusApprentissage(copie, c);
    if (refus) return refuser('moteur.ameliorerProfil', refus, idCompetence);
    monter(copie, c);
    return ok({ profil: copie });
  });
}

/** Vue des savoirs d'un profil (menu et partie). data : Savoirs. */
export function lireSavoirs(profil, contenu) {
  return proteger('moteur.lireSavoirs', null, () => {
    if (!contenu?.competences) return refuser('moteur.lireSavoirs', 'contenu absent', null);
    return ok(vueSavoirs(assainirProfil(profil), contenu));
  });
}
