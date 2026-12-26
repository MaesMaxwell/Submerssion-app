/**
 * Les quatre groupes (« tablées » dans le code, PLAN_V3 § 3.1). Trois membres à bord
 * activent le bonus, quatre l'améliorent ; un cinquième ne donne rien de plus, mais protège contre
 * une perte. Données seulement : les règles sont dans `moteur/combos.js`.
 * `force` : la force aidée face à un boss ; `de` : « une personne de plus de la Cuisine ».
 */
export const tablees = [
  {
    id: 'mer', nom: 'Marins', court: 'Marins', de: 'des Marins', force: 'voile',
    membres: ['marguerite', 'capitaine-dubois', 'marin-leclerc', 'pecheur-rodriguez', 'amiral-neptune'],
    effets: ['le radeau va 6 % plus vite', 'encore 6 % plus vite, et personne ne se noie dans les tempêtes'],
  },
  {
    id: 'cambuse', nom: 'Cuisine', court: 'Cuisine', de: 'de la Cuisine', force: 'vivres',
    membres: ['paul', 'sophie', 'julie', 'chef-antoine'],
    effets: ['on mange 8 % de moins', 'encore 8 % de moins, et +2 de moral à chaque repas'],
  },
  {
    id: 'atelier', nom: 'Bricoleurs', court: 'Bricoleurs', de: 'des Bricoleurs', force: 'bras',
    membres: ['marcel', 'thomas', 'pierre', 'dr-martin', 'genie-tesla'],
    effets: ['les blessés et malades guérissent deux fois plus souvent (40 % par nuit)', '1 guérison garantie chaque nuit'],
  },
  {
    id: 'rescapes', nom: 'Rescapés', court: 'Rescapés', de: 'des Rescapés', force: 'coeur',
    membres: ['henri', 'emma', 'explorer-morgan', 'survivant-immortel', 'sage-merlin'],
    effets: ['les mauvaises surprises sont un tiers moins probables',
      'la première mort après chaque île est annulée'],
  },
];
