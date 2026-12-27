/**
 * Les quatre groupes (PLAN_V4, partie 1) : le groupe est le seul talent d'une personne.
 * `effets` : ce que vaut le groupe à 1, 2 et 3 à bord (un 4e n'apporte rien) ;
 * `tempete` : ce qu'il sait faire dans la grande tempête ; `de` : « une personne de la Cuisine ».
 * Données seulement : les règles sont dans `moteur/combos.js`.
 */
export const tablees = [
  {
    id: 'mer', nom: 'Marins', court: 'Marins', de: 'des Marins',
    membres: ['marguerite', 'capitaine-dubois', 'marin-leclerc', 'pecheur-rodriguez', 'amiral-neptune'],
    effets: ['Radeau 5 % plus rapide.', 'Radeau 8 % plus rapide.', 'Radeau 10 % plus rapide.'],
    tempete: 'La voile et les gens à l\'eau.',
  },
  {
    id: 'cambuse', nom: 'Cuisine', court: 'Cuisine', de: 'de la Cuisine',
    membres: ['paul', 'sophie', 'julie', 'chef-antoine'],
    effets: ['2 rations mangées en moins par soir.', '4 rations mangées en moins par soir.',
      '4 rations en moins et +2 de moral par soir.'],
    tempete: 'Les rations et le froid.',
  },
  {
    id: 'atelier', nom: 'Bricoleurs', court: 'Bricoleurs', de: 'des Bricoleurs',
    membres: ['marcel', 'thomas', 'pierre', 'genie-tesla'],
    effets: ['+4 rations par fouille.', '+7 rations par fouille.', '+10 rations par fouille.'],
    tempete: 'Le radeau et le mât.',
  },
  {
    id: 'rescapes', nom: 'Rescapés', court: 'Rescapés', de: 'des Rescapés',
    membres: ['henri', 'emma', 'explorer-morgan', 'survivant-immortel', 'sage-merlin', 'dr-martin'],
    effets: ['Guérison 2 fois plus probable la nuit.', 'Et 2 fois moins d\'accidents en fouille.',
      'Et la 1re mort après chaque île est annulée.'],
    tempete: 'Les caisses tombées et la panique.',
  },
];
