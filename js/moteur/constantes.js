/** Toutes les valeurs de réglage (ARCHI § 5 et 6). L'étape 14 ajustera ce seul fichier. */
export const DIFFICULTES = {
  facile: { equipage: 10, vivres: 60, jours: 18, risque: 0.08, medicaments: 2, outils: 1, affichage: 'chiffres' },
  normal: { equipage: 8, vivres: 45, jours: 18, risque: 0.12, medicaments: 1, outils: 0, affichage: 'mots' },
  difficile: { equipage: 6, vivres: 36, jours: 17, risque: 0.18, medicaments: 0, outils: 0, affichage: 'aucun' },
};

export const REGLES = {
  iles: 5, // îles à atteindre, la dernière est un refuge
  facteurRisqueMax: 4,
  risqueCannibalisme: 0.09,
  equipageMax: 14,
  vivresParRecrueImpossible: 2,
  deuilMax: 15,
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
  xp: { nuit: 1, exploration: 2, dilemme: 3, ile: 6, victoire: 15, artefact: 5 },
  xpOuverture: 30,
  decouvertesOuverture: 3,
};
