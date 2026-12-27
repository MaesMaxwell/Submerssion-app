/**
 * Bonus de chef et « petit plus » des personnages rares (PLAN_V4). Données seulement.
 * `cle` : nom d'une règle que le moteur connaît (liste fermée, `validation.js`) ; `valeur` : sa force.
 * `chefs` : valable toute la partie, même après la mort du chef. `plus` : seulement tant que la personne est à bord.
 * L'ordre est celui des cases de l'écran « Choisissez votre chef ». Emma, enfant, n'est jamais chef.
 */
export const chefs = [
  { id: 'marguerite', cle: 'pecheJour', valeur: 1, texte: '+1 ration par jour en mer.' },
  { id: 'capitaine-dubois', cle: 'marinEnPlus', valeur: 1, texte: '1 Marin de plus compté. Seul, il en vaut 2.' },
  { id: 'marin-leclerc', cle: 'sansNoyade', valeur: 1, texte: '0 noyade en mer.' },
  { id: 'paul', cle: 'rationsDepart', valeur: 8, texte: '+8 rations au départ.' },
  { id: 'sophie', cle: 'arriveeEnPlus', valeur: 1, texte: '1er jour d\'attente : 3 arrivées au lieu de 2.' },
  { id: 'julie', cle: 'moralSoir', valeur: 2, texte: '+2 de moral chaque soir.' },
  { id: 'marcel', cle: 'medicamentsDepart', valeur: 2, texte: '+2 médicaments au départ.' },
  { id: 'thomas', cle: 'joursEnPlus', valeur: 1, texte: '1 jour de plus avant la fin.' },
  { id: 'pierre', cle: 'fouille', valeur: 2, texte: '+2 rations à chaque fouille.' },
  { id: 'henri', cle: 'premierDegat', valeur: 1, texte: 'Tempête : le 1er dégât ne compte pas.' },
  { id: 'dr-martin', cle: 'soinDouble', valeur: 1, texte: '1 médicament soigne 2 personnes.' },
  { id: 'pecheur-rodriguez', cle: 'pecheParMarin', valeur: 1, texte: 'En mer, chaque Marin pêche 1 ration par jour.' },
  { id: 'chef-antoine', cle: 'repasGratuit', valeur: 1, texte: 'Après chaque île, le 1er repas est gratuit.' },
  { id: 'explorer-morgan', cle: 'secondeFouille', valeur: 1, texte: 'La 2e fouille d\'une île rapporte autant que la 1re.' },
  { id: 'genie-tesla', cle: 'fouilleParBricoleur', valeur: 1, texte: 'Chaque Bricoleur : +1 ration par fouille.' },
  { id: 'amiral-neptune', cle: 'sansMauvaisTemps', valeur: 1, texte: 'Le mauvais temps ne vous ralentit plus.' },
  { id: 'survivant-immortel', cle: 'premiereMort', valeur: 1, texte: 'La 1re mort de la partie est annulée.' },
  { id: 'sage-merlin', cle: 'relance', valeur: 1, texte: '1 fois par jour d\'attente : changez les 2 personnes.' },
];

export const plus = [
  { id: 'dr-martin', cle: 'soinNuit', valeur: 1, texte: 'À bord : guérit 1 personne chaque nuit.' },
  { id: 'pecheur-rodriguez', cle: 'pecheJour', valeur: 2, texte: 'À bord : +2 rations par jour en mer.' },
  { id: 'chef-antoine', cle: 'double', valeur: 2, texte: 'Compte pour 2 en Cuisine.' },
  { id: 'explorer-morgan', cle: 'fouille', valeur: 3, texte: 'À bord : +3 rations par fouille.' },
  { id: 'genie-tesla', cle: 'double', valeur: 2, texte: 'Compte pour 2 Bricoleurs.' },
  { id: 'amiral-neptune', cle: 'double', valeur: 2, texte: 'Compte pour 2 Marins.' },
  { id: 'survivant-immortel', cle: 'deuxSorties', valeur: 2, texte: 'Peut aller 2 fois dans la tempête.' },
  { id: 'sage-merlin', cle: 'joker', valeur: 1, texte: 'Compte dans les 4 groupes.' },
];
