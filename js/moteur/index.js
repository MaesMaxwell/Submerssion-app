/**
 * SEULE porte d'entrée publique du moteur (ARCHI § 3.2).
 * Chaque fonction renvoie { ok, error, data } et ne lève jamais.
 */
import { ok, echec } from '../commun/resultat.js';
import { logErreur } from '../commun/journal.js';
import { DIFFICULTES, REGLES } from './constantes.js';
import { suivant } from './hasard.js';
import { nouvelEtat } from './etat.js';
import { fiche } from './equipage.js';
import { appliquerDeuil } from './moral.js';
import { verifierPopulation } from './fin.js';
import { ACTIONS, LIBRES } from './actions.js';
import { ciblesSoins } from './maladie.js';
import { photo } from './nuit.js';
import { gagnerXp, refusApprentissage, assainirProfil, monter } from './competences.js';
import { construireVue, vueSavoirs } from './vue.js';
import { champFautif } from './sauvegarde.js';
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
  fin: () => [],
};

/** Actions autorisées : celles de l'écran, puis les actions libres (hors fin). */
function permises(etat, contenu) {
  const liste = PAR_ECRAN[etat.ecran.type](etat);
  if (etat.ecran.type === 'fin') return liste;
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

const CHAMPS = ['type', 'choix', 'id', 'accepter', 'nombre'];
const identiques = (a, b) => CHAMPS.every((c) => a[c] === b?.[c]);

/** hasOwn : une clé héritée d'Object (« constructor ») n'est ni un écran ni une difficulté. */
const etatValide = (etat) => etat?.version === 1 && Object.hasOwn(PAR_ECRAN, etat.ecran?.type)
  && Array.isArray(etat.equipage) && Object.hasOwn(DIFFICULTES, etat.difficulte);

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
  const { difficulte, graine, profil, contenu } = options ?? {}; // null accepté, puis refusé proprement
  return proteger('moteur.creerPartie', { difficulte, graine }, () => {
    if (!Object.hasOwn(DIFFICULTES, difficulte)) return refuser('moteur.creerPartie', 'difficulté inconnue', difficulte);
    if (!Number.isInteger(graine)) return refuser('moteur.creerPartie', 'graine invalide', graine);
    if (!contenu) return refuser('moteur.creerPartie', 'contenu absent', null);
    return ok({ etat: nouvelEtat(difficulte, graine, profil, contenu) });
  });
}

/** Accepte ou refuse une partie enregistrée. data : { etat } au profil assaini. */
export function verifierSauvegarde(etat, contenu) {
  return proteger('moteur.verifierSauvegarde', null, () => {
    if (!contenu) return refuser('moteur.verifierSauvegarde', 'contenu absent', null);
    const champ = champFautif(etat, contenu, Object.keys(PAR_ECRAN));
    if (champ) return refuser('moteur.verifierSauvegarde', `partie incomplète (${champ})`, champ);
    const saine = { ...etat, profil: assainirProfil(etat.profil) };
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
    ligne(texte, ton = 'neutre') {
      lignes.push({ texte, ton });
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
    const suite = libre ? LIBRES[action.type](ctx, action) : ACTIONS[action.type](ctx, action);
    appliquerDeuil(copie, ctx.deuil);
    verifierPopulation(copie);
    if (copie.fin) recompenserFin(ctx);
    copie.journal = copie.journal.slice(-REGLES.journalMax);

    if (libre) {
      // L'écran reste ; pendant la nuit, le récit garde la trace du geste.
      // Deux listes distinctes : après un rechargement elles ne sont plus le même objet.
      if (copie.nuit) {
        copie.nuit.lignes.push(...lignes);
        copie.ecran.lignes = [...(copie.ecran.lignes ?? []), ...lignes];
      }
      if (nouveautes.length) copie.ecran.nouveautes = [...(copie.ecran.nouveautes ?? []), ...nouveautes];
    } else {
      conclure(etat, copie, suite, lignes, nouveautes);
    }
    return ok({ etat: copie, evenements: lignes, jalon: ctx.jalon });
  });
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
    morts: debut.ids.filter((id) => !fin.ids.includes(id)),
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
    const r = consequences(avant, apres, action, lignes, contenu, options?.jalon);
    const raconte = INFORMATIFS.includes(apres.ecran.type);
    // Avant une carte à décider, une simple réplique ne vaut pas un appui de plus.
    const notable = r.changements.length || r.ensuite.length || r.morts.length || r.recrues.length;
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
