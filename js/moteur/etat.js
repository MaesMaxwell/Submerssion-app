/** Construction de l'état d'une partie (ARCHI § 4.1) : un seul objet JSON. */
import { DEPART, REGLES } from './constantes.js';
import { suivant, melanger } from './hasard.js';
import { creerEquipe } from './equipage.js';
import { assainirProfil } from './competences.js';

/** Recours de la halte (PLAN_V3 § 6.6) : vierge, et propre au boss à battre. */
export const halteNeuve = () => ({ fouilles: 0, sacrifice: '', points: 0 });

/** Crée l'état initial. Les entrées sont déjà validées par la porte d'entrée. */
export function nouvelEtat(graine, profil, contenu) {
  const reglage = DEPART;
  const etat = {
    version: 1, graine, hasard: graine | 0,
    jour: 1, joursTotal: reglage.jours,
    ilesAtteintes: 0, ilesTotal: REGLES.iles,
    lieu: 'ile', ileActuelle: null, destination: null, milesRestants: 0, recurrence: 1,
    vivres: reglage.vivres,
    risque: reglage.risque, risqueMax: reglage.risque * REGLES.facteurRisqueMax,
    risqueCannibalisme: REGLES.risqueCannibalisme,
    inventaire: { medicaments: reglage.medicaments, outils: reglage.outils, armes: 0, artefacts: 0 },
    equipage: [], pioche: [],
    enAttente: [], // choix dus après l'action en cours (recrutement.js)
    boss: null, // boss en cours : manche, total, forces employées (boss.js)
    bossFaits: [],
    halte: halteNeuve(),
    paquets: { iles: [], refuges: [], dilemmes: [], evenements: [] },
    encouragementUtilise: false, reserveUtilisee: false, mortEvitee: false,
    nuit: null,
    ecran: { type: 'prologue', lignes: [] },
    compteurs: {
      famine: 0, maladie: 0, accident: 0, sacrifies: 0, cannibalisme: 0, recrues: 0, dilemmes: 0,
      explorations: 0, moments: 0, meteos: 0, apparitions: 0,
    },
    xpGagnee: 0,
    causes: {}, // id du mort → cause, pour le bilan
    journal: [],
    profil: assainirProfil(profil),
    fin: null,
  };
  const rng = () => suivant(etat);
  Object.assign(etat, creerEquipe(rng, contenu));
  // [CORR] L'île de départ est tirée après le mélange.
  etat.paquets.iles = melanger(rng, contenu.iles.map((i) => i.id));
  etat.paquets.refuges = melanger(rng, contenu.refuges.map((i) => i.id));
  etat.paquets.dilemmes = melanger(rng, contenu.dilemmes.map((d) => d.id));
  etat.ileActuelle = etat.paquets.iles.shift();
  return etat;
}
