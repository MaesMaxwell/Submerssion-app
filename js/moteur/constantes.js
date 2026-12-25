/** Toutes les valeurs de réglage (ARCHI § 5 et 6). L'étape 14 ajustera ce seul fichier. */
/**
 * Départ unique d'une partie (PLAN_V3 § 1 et 8.1) : une seule difficulté.
 * `equipage` doit valoir 6, réparti 2 / 2 / 1 / 1 entre les tablées (equipage.js).
 */
export const DEPART = { equipage: 6, vivres: 22, jours: 19, risque: 0.12, medicaments: 1, outils: 0 };

/**
 * Seuils des quatre forces contre un boss (PLAN_V3 § 2) : niveau 1 à 4.
 * Recalés au simulateur sur ce qu'un équipage vaut réellement à la halte.
 */
export const SEUILS_FORCES = {
  voile: [55, 63, 70, 78], // miles par jour
  bras: [5, 7, 9, 11], // personnes valides
  vivres: [1, 3, 5, 7], // soirs de vivres d'avance
  coeur: [60, 70, 80, 90], // moral
};

export const REGLES = {
  iles: 5, // îles à atteindre, la dernière est un refuge
  facteurRisqueMax: 4,
  risqueCannibalisme: 0.09,
  equipageMax: 12,
  vivresParRecrueImpossible: 2,
  vivresParRecrue: 4, // ce qu'apporte la personne choisie (PLAN_V3 § 3.3)
  etapeBoss: 3, // le boss de l'acte remplace la 3e étape (lot 1)
  moralRepos: 8, // un jour à la halte sur une île déjà fouillée
  pBlesseBoss: 1 / 3, // prix des Bras, tiré après le boss
  butinMedicaments: 2,
  deuilMax: 15,
  // Les recours de la halte (PLAN_V3 § 6.6) : prix en vivres et accident des trois
  // recherches de papiers, puis le départ d'une personne au guichet.
  halte: {
    couts: [5, 7, 9], accidents: [0.2, 0.35, 0.5],
    pointsBase: 2, moralTous: 10, moralTablee: 20, equipageMin: 4,
  },
  journalMax: 200,
  moralArrivee: 8,
  moralRepas: 2,
  moralHaut: 60, // au-delà, les gains collectifs sont freinés
  freinMoralHaut: 0.4,
  moralFamine: -10,
  moralInhumain: -8,
  pApparition: 0.8,
  pMeteo: 0.15,
  pEvenementIle: 0.5,
  // Maladies et soins (ARCHI § 6.6)
  facteurMortMalade: 0.5,
  pGuerisonMalade: 0.2,
  infectionBase: 0.15,
  infectionParBlesses: 0.1,
  pGuerisonBlesses: 0.2,
  facteurContagion: 2.5,
  contagionMax: 0.5,
  moralMalade: -10,
  moralInfection: -5,
  moralGuerison: 3,
  medicamentRisque: 0.15,
  risqueMin: 0.05,
  risqueSoins: 0.3, // au-delà, l'écran de soins propose d'assainir
  medicamentMoral: 10,
  medicamentMoralEquipe: 5,
  // Vie d'équipe
  pEvenementEquipe: 0.45,
  pMomentPositif: 0.05,
  encouragement: [5, 14],
  seuilEncouragement: 80,
  vivresPecheur: 2,
  // Famine et cannibalisme (ARCHI § 6.7)
  vivresParCorps: 2,
  moralParCorps: -6,
  moralSepulture: 2,
  vivresParSacrifice: 5,
  moralSacrifice: -12,
  moralSeuilSacrifice: 30,
  // Expérience (ARCHI § 7)
  xp: { nuit: 1, exploration: 2, dilemme: 3, ile: 6, victoire: 15, artefact: 5, boss: 10 },
  xpOuverture: 30,
  decouvertesOuverture: 3,
};

/** Écrans sans geste libre (soin, encouragement) : la vue ne doit pas les offrir, le moteur les refuse. */
export const ECRANS_FERMES = ['fin', 'recrutement', 'epreuve', 'butin'];
