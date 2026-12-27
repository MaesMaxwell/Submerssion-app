/** Construction de l'état d'une partie (ARCHI § 4.1) : un seul objet JSON. */
import { DEPART, REGLES } from './constantes.js';
import { suivant, melanger } from './hasard.js';
import { debloques } from './quai.js';
import { debloquer } from './deblocages.js';
import { assainirProfil } from './competences.js';
import { tirerProblemes } from './tempete.js';

/** Crée l'état initial. Les entrées sont déjà validées par la porte d'entrée. */
export function nouvelEtat(graine, profil, contenu) {
  const reglage = DEPART;
  const etat = {
    version: 2, graine, hasard: graine | 0,
    jour: 1, joursTotal: reglage.jours,
    ilesAtteintes: 0, ilesTotal: REGLES.iles,
    // Traversée en cours : { jourDepart, prevu, gros, vent } (traversee.js), sinon null.
    trajet: null,
    lieu: 'ile', ileActuelle: null, destination: null, milesRestants: 0, recurrence: 1,
    vivres: reglage.vivres,
    risque: reglage.risque, risqueMax: reglage.risque * REGLES.facteurRisqueMax,
    risqueCannibalisme: REGLES.risqueCannibalisme,
    inventaire: { medicaments: reglage.medicaments, outils: reglage.outils, armes: 0, artefacts: 0 },
    equipage: [], pioche: [],
    chef: null, // choisi à l'écran « chef » ; son bonus est perdu s'il meurt (bonus.js)
    // Le quai (quai.js) : jours attendus, repas en suspens, refusés du jour.
    quai: { jours: 0, repasDu: false, total: 0, repas: 0, refuses: [], relance: false },
    enAttente: [], // choix dus après l'action en cours (recrutement.js)
    // La grande tempête (tempete.js). `vent` : le prochain trajet est raccourci.
    tempete: { problemes: [], index: 0, partis: [], victime: null, resultats: [], faite: false, vent: false, annule: false, comptee: false },
    repasOffert: false, // chef Antoine : le premier repas après une île
    mortAnnulee: false, // chef Noé : la première mort de la partie
    debloquesPartie: [], // annoncés à la fin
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
  // [CORR] L'île de départ est tirée après le mélange.
  etat.paquets.iles = melanger(rng, contenu.iles.map((i) => i.id));
  etat.paquets.refuges = melanger(rng, contenu.refuges.map((i) => i.id));
  etat.paquets.dilemmes = melanger(rng, contenu.dilemmes.map((d) => d.id));
  etat.ileActuelle = etat.paquets.iles.shift();
  // Un profil migré peut avoir déjà rempli une condition.
  debloquer(etat.profil, contenu);
  etat.pioche = debloques(etat.profil, contenu);
  etat.tempete.problemes = tirerProblemes(rng, contenu, etat.pioche);
  return etat;
}
