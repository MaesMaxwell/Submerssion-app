/** Toutes les valeurs de réglage (ARCHI § 5 et 6). L'étape 14 ajustera ce seul fichier. */
/**
 * Départ unique d'une partie (PLAN_V4) : le chef seul, attente comprise dans les jours.
 * Réglage V6, lot D (simulateur) : 35 jours, 32 rations, 92 % des distances, « Aller voir » à une demi-journée,
 * gains plus gros dans le besoin : près d'1 victoire sur 2 en s'arrêtant à propos, moins de 4 sur 10 sans
 * jamais s'arrêter. Avec la pêche et les négociations (annexe L), 25 rations au départ gardent l'équilibre proche de celui d'avant.
 */
export const DEPART = { vivres: 25, jours: 35, risque: 0.12, medicaments: 1, outils: 0 };

export const REGLES = {
  iles: 5, // îles à atteindre, la dernière est un refuge
  distances: 0.92, // part des distances écrites réellement parcourue (PLAN_V6 § H)
  // Aller voir en mer : part de la seconde étape du jour qui est perdue (1 : toute la demi-journée).
  detour: 1,
  // Rencontres dans le besoin (moteur/dilemmes.js) : sous `repas` repas d'avance, chaque gain de rations est
  // grossi de `rations` ; sous `monde` personnes à bord, une personne de plus ; avec un blessé ou un malade,
  // `remedes` médicament de plus. S'ajoute seulement à un gain déjà écrit : une perte n'est jamais changée.
  besoin: { repas: 5, rations: 4, monde: 6, personnes: 1, remedes: 1 },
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
  // Épreuves (PLAN_V6 § 1) : traversées possibles, chances d'avoir 1, 2 ou 3 autres épreuves, réussites pour la récompense.
  epreuves: { traversees: [2, 3, 4, 5], autres: [0.25, 0.5, 0.25], seuilRecompense: 3 },
  // Quelqu'un à l'eau (§ 3) : par gros temps, à partir de `equipageMin`, `max` fois par partie ; `echec` : envoi d'un non-Marin.
  aLEau: { chance: 0.8, equipageMin: 3, max: 2, echec: 1 / 3 },
  // Mini-jeux (PLAN_V6, annexe L) : ils remplacent une rencontre en mer. `chance` : par rencontre permise ;
  // `ecartJours` entre deux ; le même jeu (poisson et filet comptent ensemble) pas avant `memeJeuJours`,
  // `memeJeuMax` fois au plus. `peche` : rations gagnées si Raté, Moyen, Réussi.
  miniJeux: { chance: 0.28, ecartJours: 2, memeJeuJours: 6, memeJeuMax: 3, peche: [1, 3, 6],
    // Écoper (L.3) : rations reprises (raté, moyen, réussi), gestes à faire et gestes comptés au plus.
    ecoper: [0, 2, 4], ecopage: { moyen: 5, reussi: 10, max: 12 },
    // Repêcher (L.4) : chance de perdre les deux (raté, moyen, réussi) si l'envoi n'est pas sûr ; vague en ms.
    sauvetage: { risque: [1 / 2, 1 / 3, 1 / 6], essais: 3, vague: 2000, fenetre: 500, parMarin: 100, moral: 5 } },
  // Négociations (annexe L.5) : `parPartie` au plus ; `impose` : chance qu'une voile noire ou la Douane prenne la
  // place d'une rencontre ; `surIle` : chance d'une rencontre à qui parler sur une île ; `ose`, `gonfle` : réussite.
  negociations: { parPartie: 4, impose: 0.1, surIle: 0.3, ose: 2 / 3, gonfle: 1 / 3 },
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
  xp: { nuit: 1, exploration: 2, dilemme: 3, ile: 6, victoire: 15, artefact: 5, epreuve: 4, mission: 2 },
  xpOuverture: 30,
  decouvertesOuverture: 3,
};

/** Écrans sans geste libre (soin, encouragement) : la vue ne doit pas les offrir, le moteur les refuse. */
export const ECRANS_FERMES = ['fin', 'chef', 'quai', 'recrutement', 'epreuve', 'aLEau', 'butin', 'miniJeu', 'negociation'];
