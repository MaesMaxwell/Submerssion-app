/** Toutes les valeurs de réglage (ARCHI § 5 et 6). L'étape 14 ajustera ce seul fichier. */
/**
 * Départ unique d'une partie (PLAN_V4) : le chef seul, attente comprise dans les jours.
 * Réglage V6 (simulateur) : 30 jours, 36 rations, pour une mort de faim dans environ 1 partie sur 4.
 */
export const DEPART = { vivres: 36, jours: 30, risque: 0.12, medicaments: 1, outils: 0 };

export const REGLES = {
  iles: 5, // îles à atteindre, la dernière est un refuge
  facteurRisqueMax: 4,
  risqueCannibalisme: 0.09,
  equipageMax: 12,
  // Durée annoncée (traversee.js) : personnes gagnées en moyenne par traversée, mesurées au simulateur.
  recruesParTrajet: 1.1,
  // Et le moral monte en route (arrivées, repas), ce qui accélère le radeau : gain moyen par traversée, plafonné.
  moralParTrajet: 12,
  moralEnRouteMax: 90,
  // Vitesse en miles par jour : base × (n + ajout) / (n + moitie). Seul, on avance à peine (réglé au simulateur).
  vitesse: { base: 27.8, ajout: -0.75, moitie: 0.15 },
  // Bonus des groupes à 0, 1, 2 et 3 à bord (PLAN_V4). Chaque valeur est recopiée dans les textes de
  // contenu/tablees.js. Cuisine à 3 garde 4 rations (le plus est le moral) : le repas reste payant à 5 à bord.
  groupes: {
    vitesse: [0, 0.05, 0.08, 0.1], repas: [0, 2, 4, 4], fouille: [0, 4, 7, 10], moralRepas: 2, accident: 0.5,
  },
  rationsParOutil: 2, // ajoutées à chaque fouille, après le partage des fouilles répétées
  vivresParRecrueImpossible: 2,
  vivresParRecrue: 4, // ce qu'apporte la personne choisie (PLAN_V3 § 3.3)
  quai: { joursMax: 3, arrivees: 2, poidsRare: 1 },
  etapeTempete: 3, // la grande tempête précède la 3e île
  tempete: { problemes: 4, maxParGroupe: 2, groupesMin: 3 },
  butinMedicaments: 2,
  deuilMax: 15,
  journalMax: 200,
  moralArrivee: 8,
  moralRepas: 2,
  moralHaut: 60, // au-delà, les gains collectifs sont freinés
  freinMoralHaut: 0.4,
  moralFamine: -10,
  moralInhumain: -8,
  pApparition: 0.6, // rencontre par jour de mer (PLAN_V6 : la mer donne moins)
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
  // Famine et cannibalisme (ARCHI § 6.7)
  vivresParCorps: 2,
  moralParCorps: -6,
  moralSepulture: 2,
  vivresParSacrifice: 5,
  moralSacrifice: -12,
  moralSeuilSacrifice: 30,
  // Expérience (ARCHI § 7)
  xp: { nuit: 1, exploration: 2, dilemme: 3, ile: 6, victoire: 15, artefact: 5, tempete: 10 },
  xpOuverture: 30,
  decouvertesOuverture: 3,
};

/** Écrans sans geste libre (soin, encouragement) : la vue ne doit pas les offrir, le moteur les refuse. */
export const ECRANS_FERMES = ['fin', 'chef', 'quai', 'recrutement', 'tempete', 'butin'];
