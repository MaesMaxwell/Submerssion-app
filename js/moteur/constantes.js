/** Toutes les valeurs de réglage (ARCHI § 5 et 6). L'étape 14 ajustera ce seul fichier. */
/**
 * Départ unique d'une partie (PLAN_V4) : le chef seul, attente comprise dans les jours.
 * Réglage « rogue lite » : 31 jours (décision de l'utilisateur) et 25 rations. Simulateur, joueur `viseur` :
 * environ 7 % de victoires sans compétence, 14 % avec 15, 49 % avec toutes ; un naufrage pour 4 défaites ; un
 * mort de faim dans une partie sur trois chez un joueur neuf.
 * La difficulté progressive ne vient que des compétences : aucun réglage caché.
 */
export const DEPART = { vivres: 25, jours: 31, risque: 0.12, medicaments: 1, outils: 0 };

export const REGLES = {
  iles: 5, // îles à atteindre, la dernière est un refuge
  distances: 0.945, // part des distances écrites réellement parcourue (PLAN_V6 § H)
  // Aller voir en mer : part de la seconde étape du jour qui est perdue (1 : toute la demi-journée).
  detour: 1,
  // Rencontres dans le besoin (moteur/dilemmes.js) : sous `repas` repas d'avance, chaque gain de rations est
  // grossi de `rations` ; sous `monde` personnes à bord, une personne de plus ; avec un blessé ou un malade,
  // `remedes` médicament de plus. S'ajoute seulement à un gain déjà écrit : une perte n'est jamais changée.
  besoin: { repas: 10, rations: 4, monde: 6, personnes: 1, remedes: 1 },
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
    vitesse: [0, 0.03, 0.05, 0.08], repas: [0, 2, 4, 4], fouille: [0, 3, 5, 7], moralRepas: 2, accident: 0.5,
  },
  // Combos (PLAN_V5 § 3) : `total` personnes dans deux groupes, au moins `min` de chaque. Effets : contenu/combos.js.
  combos: { total: 5, min: 2 },
  // Le soir (PLAN_V6, annexe D). `chance` : par soir permis ; les soirs ne se suivent jamais, d'où environ 1 sur 3.
  soir: { chance: 0.5, choix: 2 },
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
  miniJeux: {
    // Entre les toits (lot L), après le bilan de la Forêt de clochers ou du Brouillard : 8 obstacles (3 carrefours sans mouvement), 3 chocs :
    // raté. Passage en pixels, élargi par les Marins. `rations` : gain d'un « Moyen » ; « Réussi » : ½ journée.
    toits: { obstacles: 8, carrefours: 3, chocs: 3, passage: 120, parMarin: 16, rations: 1 },
    chance: 0.28, ecartJours: 2, memeJeuJours: 6, memeJeuMax: 3, peche: [1, 3, 6],
    // Pêche de nuit (lot J) : rations si Raté, Moyen, Réussi.
    filetNuit: [0, 2, 4],
    // Voile : trous à relier (tous : réussi ; `moyen` au moins : moyen, qui réussit `chance` fois), temps en ms
    // et temps en plus par niveau de Bricoleurs (aucun chrono au 3e).
    // Gaffe : lancers (un de plus à 3 Bricoleurs), crochet plus large par niveau, gains ; `chanceBois` : un
    // « Moyen » au bois rapporte l'outil.
    gaffe: { lancers: 3, parBricoleur: 0.25, rations: 2, outils: 1, chanceBois: 0.5 },
    // Mouette (lot K) : chance par rencontre en mer (plus faible que la pêche : elle coûte des rations), oiseaux, oiseaux en moins à 3 en Cuisine, lenteur par niveau, rations à bord au moins,
    // rations perdues si Raté, Moyen, Réussi (Raté dès `passent` oiseaux passés), moral si Réussi.
    // Sans mouvement : `voleuses` à toucher parmi les oiseaux posés.
    mouette: { chance: 0.15, oiseaux: 6, enMoins: 2, lenteur: 0.15, reserve: 8, passent: 3, pertes: [3, 1, 0], moral: 3, voleuses: 3 },
    // Décombres (lot K) : cachettes, dont `bonnes` garnies ; `essais` touchers (un de plus à 3 Bricoleurs) ;
    // `indices` sans aide, un de plus par niveau ; rations si Raté, Moyen, Réussi ; outils si Réussi.
    decombres: { cachettes: 8, bonnes: 3, essais: 3, indices: 1, rations: [0, 2, 4], outils: 1 },
    // Chanson : longueur des deux couplets et moral si Raté, Moyen, Réussi.
    chanson: { couplets: [3, 4], moral: [3, 6, 10] },
    voile: { trous: 6, moyen: 4, duree: 10000, parBricoleur: 2000, chance: 2 / 3 },
    // Écoper (L.3) : rations reprises (raté, moyen, réussi), gestes à faire et gestes comptés au plus.
    ecoper: [0, 2, 4], ecopage: { moyen: 5, reussi: 10, max: 12 },
    // Repêcher (L.4) : chance de perdre les deux (raté, moyen, réussi) si l'envoi n'est pas sûr ; vague en ms.
    sauvetage: { risque: [1 / 2, 1 / 3, 1 / 6], essais: 3, vague: 2000, fenetre: 500, parMarin: 100, moral: 5 } },
  // Négociations (annexe L.5) : `parPartie` au plus ; `impose` : chance qu'une voile noire ou la Douane prenne la
  // place d'une rencontre ; `surIle` : chance d'une rencontre à qui parler sur une île ; `ose`, `gonfle` : réussite.
  negociations: { parPartie: 4, impose: 0.1, surIle: 0.3, ose: 2 / 3, gonfle: 1 / 3 },
  tempete: { problemes: 4, maxParGroupe: 2, groupesMin: 3 },
  butinMedicaments: 2,
  // Le radeau (PLAN_V6_radeau) : planches au départ et au plus, perdues au plus par épreuve, soirs en mer avant
  // de couler à 0 planche, planches rendues par une réparation et en plus par Bricoleur (à terre).
  // Réglage « rogue lite » (JOURNAL 2026-12-28) : usure à chaque île, 2 soirs, mer plus chère et moins sûre.
  radeau: {
    planches: 3, maxParEpreuve: 3, soirs: 2, reparation: 1, parBricoleur: 1,
    usure: 1, // une planche de moins toutes les `usure` îles atteintes (0 : jamais) ; rien au refuge
    // En mer à 0 planche : outils demandés ; sinon un Bricoleur, `journee` de route perdue, réussite `chance`.
    enMer: { outils: 2, journee: 1, chance: 1 / 3 },
  },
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
  // Valeurs des compétences (PLAN_V6, annexe C) ; celles qui sont écrites au joueur sont aussi dans contenu/arbres.js.
  atouts: {
    gardeManger: 4, leveTot: 1, coucheTard: 1, trousse: 1, // au départ : rations, jour, arme, médicament
    // Réglés au simulateur (lot E6) : un radeau plus rapide vaut des jours, et les jours décident de la partie.
    voileRecousue: 0.01, coqueLegere: 0.02, ligneDeTraine: 2, // part de vitesse ; rations par île avec un Marin
    vieuxLoup: 2, // Marins à bord qu'il faut pour en compter un de plus
    bonsNageurs: 0.5, // facteur sur le risque de perdre les deux
    fondsDeSac: 1, repasChaud: 1, eauBouillie: 0.9, bocaux: 4, tablePourTous: 1, // ration ; moral ; facteur ; perte au plus
    pansements: 1.1, nerfsSolides: 0.5, belleTrousse: 1, quarantaine: 0.75, mainTendue: 1, adieux: 0.5,
    grandeMarmite: 1, // ration en moins au grand repas
    filetsRepares: 1, gants: 0.85, gantsPlanche: 1, boiteAOutils: 1, doubleFond: 1, secondPassage: 0.75, // rations ; facteur ; outil ; île ; part
  },
  // Points pour les compétences (ARCHI § 7). Les prix sont dans contenu/arbres.js.
  xp: { nuit: 1, exploration: 2, dilemme: 3, ile: 6, victoire: 15, artefact: 5, epreuve: 4, mission: 2 },
};

/** Écrans sans geste libre (soin, encouragement) : la vue ne doit pas les offrir, le moteur les refuse. */
export const ECRANS_FERMES = ['fin', 'chef', 'quai', 'recrutement', 'epreuve', 'aLEau', 'butin', 'miniJeu', 'negociation', 'soiree', 'fuite'];
