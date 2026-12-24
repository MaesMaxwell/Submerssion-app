/**
 * Les quatre tablées (PLAN_V3 § 3.1). Trois membres à bord allument la tablée,
 * quatre la renforcent ; un cinquième ne donne rien de plus, mais protège contre
 * une perte. Données seulement : les règles sont dans `moteur/combos.js`.
 * `force` : la force aidée face à un boss ; `de` : « une personne de plus de la Cambuse ».
 */
export const tablees = [
  {
    id: 'mer', nom: 'Gens de mer', court: 'Mer', de: 'des Gens de mer', force: 'voile',
    membres: ['marguerite', 'capitaine-dubois', 'marin-leclerc', 'pecheur-rodriguez', 'amiral-neptune'],
    effets: ['vitesse +6 %', 'vitesse +6 % de plus, et les tempêtes ne noient plus personne'],
  },
  {
    id: 'cambuse', nom: 'Cambuse', court: 'Cambuse', de: 'de la Cambuse', force: 'vivres',
    membres: ['paul', 'sophie', 'julie', 'chef-antoine'],
    effets: ['repas −8 %', 'repas −8 % de plus, et +2 de moral par soir nourri'],
  },
  {
    id: 'atelier', nom: 'Atelier', court: 'Atelier', de: 'de l\'Atelier', force: 'bras',
    membres: ['marcel', 'thomas', 'pierre', 'dr-martin', 'genie-tesla'],
    effets: ['on guérit deux fois plus souvent (40 % par nuit)', 'une guérison certaine chaque nuit'],
  },
  {
    id: 'rescapes', nom: 'Rescapés', court: 'Rescapés', de: 'des Rescapés', force: 'coeur',
    membres: ['henri', 'emma', 'explorer-morgan', 'survivant-immortel', 'sage-merlin'],
    effets: ['les risques des décisions qui ne font que du mal baissent d\'un tiers',
      'la première mort après chaque île est évitée'],
  },
];
