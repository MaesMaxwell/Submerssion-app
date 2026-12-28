/**
 * Dilemmes (contenu inventé). Les effets sont écrits dans les données et non
 * devinés depuis le texte du bouton (ARCHI § 4.2).
 */
/** `court` = verbe du bord de carte (18 caractères au plus), `libelle` = l'acte en entier. */
const choix = (libelle, effets, risques = [], inhumain = false) => ({ libelle, effets, risques, inhumain });
const risque = (p, effets, texte) => ({ p, effets, texte });

export const dilemmes = [
  {
    // « Parler » remplace « Faire monter » quand la négociation est possible (annexe L.1).
    id: 'naufrage', negociation: { id: 'porte', choix: 0 }, image: 'personne', titre: 'Un appel sur l\'eau',
    description: 'On vous appelle depuis une porte à la dérive. La porte a l\'air en bon état.',
    replique: 'La porte n\'a rien demandé non plus.',
    courts: ['Faire monter', 'Prendre le sac'],
    choix: [
      choix('Faire monter la personne', { recrues: 1, moral: 5 }),
      choix('Prendre le sac et repartir', { vivres: [1, 2], moral: -5 }),
    ],
  },
  {
    id: 'epave', image: 'epave', titre: 'Une épave retournée',
    description: 'Un bateau retourné dépasse de l\'eau. Quelque chose cogne dedans.',
    replique: 'Personne n\'a frappé pour entrer.',
    courts: ['Plonger', 'Ramasser autour'],
    // « Plonger » se joue à la gaffe quand un mini-jeu est permis ; sinon, le tirage ci-dessous.
    gaffe: { choix: 0 },
    choix: [
      choix('Plonger pour fouiller', { vivres: [3, 4] },
        [risque(0.25, { blesses: [1, 2] }, 'La coque bascule et blesse les plongeurs.'),
          risque(0.15, { outils: 1 }, 'Vous remontez aussi des outils.')]),
      choix('Ramasser ce qui flotte autour', { vivres: [1, 2] }),
    ],
  },
  {
    id: 'pecheurs', image: 'barque', titre: 'Une barque vide de tout',
    description: 'Des bras se tendent d\'une barque sans rations. Ils demandent à monter.',
    replique: 'Une barque sans poisson. Belle référence.',
    courts: ['Les accueillir', 'Un repas, adieu'],
    choix: [
      choix('Les accueillir et partager', { recrues: 2, vivres: -3, moral: 4 }),
      choix('Refuser et leur donner un repas', { vivres: -1, moral: 5 }),
    ],
  },
  {
    // Remplacé par les mini-jeux de pêche (annexe L.1) : plus pioché, gardé pour les parties enregistrées.
    id: 'filets', retire: true, image: 'poissons', titre: 'Un banc de poissons',
    description: 'L\'eau bouillonne de poissons. Des débris tranchants dérivent au milieu.',
    replique: 'Les poissons, eux, savent où nager.',
    courts: ['Lancer les filets', 'Pêcher à la ligne'],
    choix: [
      choix('Plonger les filets au plus vite', { vivres: [4, 5] },
        [risque(0.25, { blesses: 1, moral: -3 }, 'Un débris entaille la jambe d\'un pêcheur.')]),
      choix('Pêcher à la ligne, prudemment', { vivres: 1, moral: 2 }),
    ],
  },
  {
    id: 'radeau-pille', image: 'radeau', titre: 'Un radeau chargé',
    description: 'Une famille dort sur un radeau couvert de provisions.',
    replique: 'Je ne regarde pas. Si, un peu.',
    courts: ['Les voler', 'Échanger'],
    choix: [
      choix('Les voler pendant leur sommeil', { vivres: [4, 5], moral: -5 },
        [risque(0.25, { blesses: [1, 2] }, 'Ils se réveillent et se défendent.')], true),
      choix('Les réveiller et faire un échange', { vivres: [1, 2], moral: 3 }),
    ],
  },
  {
    id: 'bouteille', image: 'fumee', titre: 'Une fumée sur des rochers',
    description: 'Une fumée monte de rochers. Le détour est dangereux.',
    replique: 'Il y a des feux qui invitent. Et les autres.',
    courts: ['Approcher', 'Garder le cap'],
    choix: [
      choix('Approcher pour secourir', { moral: 5 },
        [risque(0.7, { recrues: 1, vivres: 1 }, 'Quelqu\'un vous rejoint avec des réserves.'),
          risque(0.2, { vivres: -4 }, 'Le radeau heurte les rochers et perd des provisions.')]),
      choix('Garder le cap', { moral: -3, vivres: 1 }),
    ],
  },
  {
    id: 'tonneau', image: 'tonneau', titre: 'Un tonneau bien fermé',
    description: 'Un tonneau bien fermé cogne contre le radeau. Son odeur est étrange.',
    replique: 'Année inconnue. Très inconnue.',
    courts: ['Goûter', 'Garder le bois'],
    choix: [
      choix('L\'ouvrir et goûter', { vivres: [2, 4] },
        [risque(0.3, { moral: -6 }, 'La nourriture a tourné. Toute l\'équipe est dégoûtée.')]),
      choix('Le vider et garder le bois', { outils: 1, vivres: 1 }),
    ],
  },
  {
    id: 'dispute', image: 'bord', titre: 'Une dispute à bord',
    description: 'Deux équipiers s\'accusent d\'avoir volé des rations. Tous vous regardent.',
    replique: 'Le voleur, c\'est peut-être moi.',
    courts: ['Offrir un repas', 'Punir'],
    choix: [
      choix('Partager un repas pour les calmer', { vivres: -3, moral: 7 }),
      choix('Punir et reprendre leur nourriture', { vivres: 1, moral: -4 }),
    ],
  },
  {
    id: 'medecin-isole', image: 'radeau', titre: 'Un radeau au pansement',
    description: 'Quelqu\'un garde une caisse de médicaments, et meurt de faim à côté.',
    replique: 'Le pansement est bien peint. Le diplôme a coulé.',
    courts: ['Donner des rations', 'Faire monter'],
    choix: [
      choix('Échanger des rations contre la caisse', { vivres: -3, medicaments: 2 }),
      choix('Offrir une place à bord', { recrues: 1, moral: 2 }),
    ],
  },
  {
    id: 'canot-militaire', image: 'canot', titre: 'Un canot militaire',
    description: 'Un canot vide dérive. Des coffres métalliques sont fixés au fond.',
    replique: 'L\'armée a pensé à tout, sauf à rester.',
    courts: ['Forcer les coffres', 'Prendre les bâches'],
    choix: [
      choix('Forcer les coffres', { armes: 1, vivres: [2, 3] },
        [risque(0.2, { blesses: 1 }, 'Un coffre piégé blesse un équipier.')]),
      choix('Récupérer les bâches et les rames', { outils: 1, vivres: [1, 2] }),
    ],
  },
  {
    id: 'cloche-musee', image: 'epave', titre: 'Les caisses d\'un musée',
    description: 'Des caisses de musée flottent, mêlées à des sacs de grain.',
    replique: 'La culture flotte mal. Le grain aussi.',
    courts: ['Sauver les objets', 'Prendre le grain'],
    choix: [
      choix('Sauver les objets du passé', { artefacts: 1, moral: 5 }),
      choix('Ne prendre que le grain', { vivres: [2, 3], moral: -2 }),
    ],
  },
  {
    id: 'enfant-bouee', image: 'personne', titre: 'Une voix dans la brume',
    description: 'Une voix appelle dans la brume. La brume cache des rochers.',
    replique: '',
    courts: ['Ramer vers elle', 'Lancer un sac'],
    choix: [
      choix('Ramer vers la voix', { moral: 3 },
        [risque(0.7, { recrues: 1, moral: 3, vivres: 1 }, 'Vous hissez la personne à bord, avec son sac.'), risque(0.25, { blesses: 1 }, 'Le radeau heurte un rocher.')]),
      choix('Lancer un sac de rations et passer', { vivres: -2, moral: 1 }),
    ],
  },
  {
    id: 'oiseaux', image: 'oiseaux', titre: 'Plein d\'oiseaux',
    description: 'Des centaines d\'oiseaux font leur nid sur un vieux toit à la dérive.',
    replique: 'Des cousins. Je préfère ne rien voir.',
    courts: ['Grimper aux nids', 'Pêcher dessous'],
    choix: [
      choix('Grimper prendre les œufs', { vivres: [2, 4] },
        [risque(0.25, { blesses: 1 }, 'Le toit casse sous un grimpeur.')]),
      choix('Pêcher dessous, là où ils plongent', { vivres: [1, 2], moral: 2 }),
    ],
  },
  {
    id: 'marchand', negociation: { id: 'marchand', choix: 1 }, image: 'troc', titre: 'Le marchand des flots',
    description: 'Un marchand vous propose un échange depuis sa barque chargée.',
    replique: 'Ni reprise, ni échange, ni terre ferme.',
    courts: ['Vendre un outil', 'Acheter un remède'],
    choix: [
      choix('Céder un outil contre des rations', { outils: -1, vivres: [2, 4] }),
      choix('Payer en rations un remède', { vivres: -2, medicaments: 1 }),
    ],
  },
  {
    id: 'meduses', image: 'poissons', titre: 'Un tapis de méduses',
    description: 'La mer est couverte de méduses. Dessous, des poissons se cachent.',
    replique: 'La soupe est servie, avec piquants.',
    courts: ['Pêcher au milieu', 'Contourner'],
    choix: [
      choix('Pêcher au milieu des méduses', { vivres: [3, 4] },
        [risque(0.35, { malades: 1, moral: -2 }, 'Des piqûres rendent un pêcheur malade.')]),
      choix('Contourner prudemment', { vivres: 1, moral: 1 }),
    ],
  },
  {
    // Rencontre imposée (moteur/negociations.js) : plus piochée avec « Aller voir ».
    id: 'pirates', impose: true, negociation: { id: 'voile', choix: 0 }, image: 'voile', titre: 'Une voile noire',
    description: 'Un bateau armé barre votre route. Leur chef veut être payé.',
    replique: 'Un péage en pleine mer. Ils osent tout.',
    courts: ['Payer', 'Résister'],
    choix: [
      choix('Payer le passage', { vivres: -4, moral: -2 }),
      choix('Résister', { armes: 1, vivres: [2, 3] },
        [risque(0.45, { blesses: [1, 2], moral: -4 }, 'Le combat tourne mal avant leur fuite.')]),
    ],
  },
  {
    id: 'chanson', image: 'bord', titre: 'Le moral est au plus bas',
    description: 'Cette nuit, personne n\'a parlé. L\'équipage craque.',
    replique: 'Je peux chanter. Vous ne voulez pas.',
    courts: ['Faire un festin', 'Au travail'],
    choix: [
      choix('Faire une grande soirée avec un bon repas', { vivres: -3, moral: 10 }),
      choix('Mettre chacun au travail', { vivres: 1, moral: -3 }),
    ],
  },
  {
    id: 'maison-flottante', image: 'maison', titre: 'Une maison flottante',
    description: 'Une maison entière flotte, penchée. La porte bat au vent.',
    replique: 'Vue sur mer, faibles charges.',
    courts: ['Entrer', 'Prendre le bois'],
    choix: [
      choix('Entrer par la porte', { vivres: [2, 4] },
        [risque(0.2, { blesses: 1, moral: -3 }, 'Le plancher bascule.'), risque(0.2, { medicaments: 1 }, 'Une pharmacie de salle de bains est intacte.')]),
      choix('Démonter le toit pour le bois', { outils: 1, vivres: 1, moral: 2 }),
    ],
  },
  {
    id: 'chien', image: 'animal', titre: 'Un chien sur un toit',
    description: 'Un chien maigre gémit sur un bout de toit.',
    replique: 'Un concurrent sérieux pour les restes.',
    courts: ['L\'adopter', 'Fouiller dessous'],
    choix: [
      choix('L\'adopter et le nourrir', { vivres: -2, moral: 9 }),
      choix('Fouiller le grenier sous le toit', { vivres: [1, 2], moral: -4 }),
    ],
  },
  {
    id: 'fiole', image: 'tonneau', titre: 'Une caisse de bouteilles',
    description: 'Des petites bouteilles sans étiquette flottent dans une caisse ouverte.',
    replique: 'La notice a dû couler la première.',
    courts: ['Faire essayer', 'Garder le verre'],
    choix: [
      choix('Les faire essayer par un volontaire', {},
        [risque(0.6, { medicaments: 2 }, 'Ce sont bien des médicaments.'), risque(0.4, { malades: 1, moral: -3 }, 'Le volontaire est pris de fièvre.')]),
      choix('Échanger les bouteilles vides plus tard', { vivres: 1, moral: 1 }),
    ],
  },
  {
    id: 'blesse-inconnu', image: 'personne', titre: 'Un sac et des bandages',
    description: 'Sur une planche, une silhouette blessée serre un sac.',
    replique: '',
    courts: ['Soigner', 'Prendre le sac'],
    choix: [
      choix('Soigner et embarquer', { recrues: 1, vivres: -1, moral: 4 }),
      choix('Arracher le sac', { vivres: [2, 4], moral: -6 }, [], true),
    ],
  },
  {
    id: 'statue', image: 'statue', titre: 'Une statue presque sous l\'eau',
    description: 'La tête d\'une statue dépasse. Une petite boîte est fixée à son pied.',
    replique: 'Un grand homme. Surtout profond.',
    courts: ['Plonger', 'Poser des pièges'],
    choix: [
      choix('Plonger chercher la boîte', { artefacts: 1, moral: 4, vivres: 1 },
        [risque(0.3, { blesses: 1 }, 'Un plongeur se coupe sur le métal.')]),
      choix('Poser des pièges à poissons', { vivres: [1, 2] }),
    ],
  },
  {
    id: 'orage-loin', image: 'fumee', titre: 'Un entrepôt en feu',
    description: 'Un entrepôt brûle sur un îlot. Une partie tient encore.',
    replique: 'Le feu au milieu de l\'eau. Bravo.',
    courts: ['Sauver le stock', 'Attendre'],
    choix: [
      choix('Sauver ce qui peut l\'être', { vivres: [3, 5] },
        [risque(0.35, { blesses: [1, 2], moral: -3 }, 'Le toit s\'effondre.')]),
      choix('Attendre et trier les restes', { vivres: 1, outils: 1, moral: -2 }),
    ],
  },
  {
    id: 'cartographe', image: 'voile', titre: 'Des cartes marines',
    description: 'Quelqu\'un agite des cartes de la mer et réclame un repas.',
    replique: 'Des cartes de la terre. Charmant souvenir.',
    courts: ['Partager un repas', 'Faire monter'],
    choix: [
      choix('Partager un repas contre les cartes', { vivres: -2, moral: 5, artefacts: 1 }),
      choix('Prendre à bord, cartes comprises', { recrues: 1, vivres: -1 }),
    ],
  },
];
