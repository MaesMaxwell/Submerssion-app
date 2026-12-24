/**
 * Dilemmes (contenu inventé). Les effets sont écrits dans les données et non
 * devinés depuis le texte du bouton (ARCHI § 4.2).
 */
const choix = (libelle, effets, risques = [], inhumain = false) => ({ libelle, effets, risques, inhumain });
const risque = (p, effets, texte) => ({ p, effets, texte });

export const dilemmes = [
  {
    id: 'naufrage', image: 'personne', titre: 'Une femme sur une porte',
    description: 'Une naufragée dérive, accrochée à une porte. Elle vous appelle d\'une voix faible.',
    choix: [
      choix('La hisser à bord', { recrues: 1, moral: 5 }),
      choix('Lui prendre son sac et repartir', { vivres: [3, 5], moral: -5 }),
    ],
  },
  {
    id: 'epave', image: 'epave', titre: 'Une épave retournée',
    description: 'La coque d\'un bateau affleure. Quelque chose flotte peut-être à l\'intérieur.',
    choix: [
      choix('Plonger pour fouiller', { vivres: [7, 10] },
        [risque(0.25, { blesses: [1, 2] }, 'La coque bascule et blesse les plongeurs.'),
          risque(0.15, { outils: 1 }, 'Vous remontez aussi des outils.')]),
      choix('Ramasser ce qui flotte autour', { vivres: [2, 4] }),
    ],
  },
  {
    id: 'pecheurs', image: 'barque', titre: 'Deux pêcheurs affamés',
    description: 'Deux hommes dans une barque vide vous proposent leurs bras contre une place.',
    choix: [
      choix('Les accueillir et partager', { recrues: 2, vivres: -3, moral: 4 }),
      choix('Refuser et leur donner un repas', { vivres: -1, moral: 5 }),
    ],
  },
  {
    id: 'filets', image: 'poissons', titre: 'Un banc de poissons',
    description: 'L\'eau bouillonne de poissons. Des débris tranchants dérivent au milieu.',
    choix: [
      choix('Plonger les filets au plus vite', { vivres: [9, 12] },
        [risque(0.25, { blesses: 1, moral: -3 }, 'Un débris entaille la jambe d\'un pêcheur.')]),
      choix('Pêcher à la ligne, prudemment', { vivres: [2, 3], moral: 2 }),
    ],
  },
  {
    id: 'radeau-pille', image: 'radeau', titre: 'Un radeau chargé',
    description: 'Une famille endormie dérive sur un radeau couvert de provisions.',
    choix: [
      choix('Les voler pendant leur sommeil', { vivres: [9, 13], moral: -5 },
        [risque(0.25, { blesses: [1, 2] }, 'Ils se réveillent et se défendent.')], true),
      choix('Les réveiller et troquer', { vivres: [3, 5], moral: 3 }),
    ],
  },
  {
    id: 'bouteille', image: 'fumee', titre: 'Une fumée sur un récif',
    description: 'Un filet de fumée monte d\'un récif. Le détour est dangereux.',
    choix: [
      choix('Approcher pour secourir', { moral: 5 },
        [risque(0.7, { recrues: 1, vivres: 3 }, 'Un rescapé vous rejoint avec ses réserves.'),
          risque(0.2, { vivres: -4 }, 'Le radeau heurte le récif et perd des provisions.')]),
      choix('Garder le cap', { moral: -3, vivres: 1 }),
    ],
  },
  {
    id: 'tonneau', image: 'tonneau', titre: 'Un tonneau scellé',
    description: 'Un gros tonneau cogne contre le radeau. Son odeur est étrange.',
    choix: [
      choix('L\'ouvrir et goûter', { vivres: [6, 10] },
        [risque(0.3, { moral: -6 }, 'La nourriture a tourné. Toute l\'équipe est écœurée.')]),
      choix('Le vider et garder le bois', { outils: 1, vivres: 2 }),
    ],
  },
  {
    id: 'dispute', image: 'bord', titre: 'Une dispute à bord',
    description: 'Deux équipiers s\'accusent d\'avoir volé des vivres. Tous attendent votre décision.',
    choix: [
      choix('Partager un repas pour apaiser', { vivres: -3, moral: 7 }),
      choix('Punir et reprendre leurs rations', { vivres: 3, moral: -4 }),
    ],
  },
  {
    id: 'medecin-isole', image: 'radeau', titre: 'Un radeau à croix rouge',
    description: 'Un soignant épuisé garde une caisse de médicaments. Il demande à manger.',
    choix: [
      choix('Échanger des vivres contre ses soins', { vivres: -3, medicaments: 2 }),
      choix('Lui offrir une place à bord', { recrues: 1, moral: 2 }),
    ],
  },
  {
    id: 'canot-militaire', image: 'canot', titre: 'Un canot militaire',
    description: 'Un canot vide dérive. Des coffres métalliques sont fixés au fond.',
    choix: [
      choix('Forcer les coffres', { armes: 1, vivres: [6, 8] },
        [risque(0.2, { blesses: 1 }, 'Un coffre piégé blesse un équipier.')]),
      choix('Récupérer les bâches et les rames', { outils: 1, vivres: [2, 4] }),
    ],
  },
  {
    id: 'cloche-musee', image: 'epave', titre: 'Les caisses d\'un musée',
    description: 'Des caisses marquées d\'un musée flottent, mêlées à des sacs de grain.',
    choix: [
      choix('Sauver les objets du passé', { artefacts: 1, moral: 5 }),
      choix('Ne prendre que le grain', { vivres: [5, 8], moral: -2 }),
    ],
  },
  {
    id: 'enfant-bouee', image: 'personne', titre: 'Une voix dans la brume',
    description: 'Quelqu\'un appelle au secours. La brume cache des rochers.',
    choix: [
      choix('Ramer vers la voix', { moral: 3 },
        [risque(0.7, { recrues: 1, moral: 3, vivres: 3 }, 'Vous hissez la personne à bord, avec son sac.'), risque(0.25, { blesses: 1 }, 'Le radeau heurte un rocher.')]),
      choix('Lancer un sac de vivres et passer', { vivres: -2, moral: 1 }),
    ],
  },
  {
    id: 'oiseaux', image: 'oiseaux', titre: 'Une nuée d\'oiseaux',
    description: 'Des centaines d\'oiseaux nichent sur une charpente à la dérive.',
    choix: [
      choix('Grimper prendre les œufs', { vivres: [6, 10] },
        [risque(0.25, { blesses: 1 }, 'La charpente casse sous un grimpeur.')]),
      choix('Pêcher dessous, là où ils plongent', { vivres: [2, 4], moral: 2 }),
    ],
  },
  {
    id: 'marchand', image: 'troc', titre: 'Le marchand des flots',
    description: 'Un homme propose du troc depuis sa barque chargée.',
    choix: [
      choix('Céder un outil contre des vivres', { outils: -1, vivres: [6, 9] }),
      choix('Payer en vivres un remède', { vivres: -2, medicaments: 1 }),
    ],
  },
  {
    id: 'meduses', image: 'poissons', titre: 'Un tapis de méduses',
    description: 'La mer est couverte de méduses. Dessous, des poissons se cachent.',
    choix: [
      choix('Pêcher au milieu des méduses', { vivres: [7, 11] },
        [risque(0.35, { malades: 1, moral: -2 }, 'Des piqûres rendent un pêcheur malade.')]),
      choix('Contourner prudemment', { vivres: [2, 3], moral: 1 }),
    ],
  },
  {
    id: 'pirates', image: 'voile', titre: 'Une voile noire',
    description: 'Un bateau armé barre votre route. Leur chef réclame un tribut.',
    choix: [
      choix('Payer le passage', { vivres: -4, moral: -2 }),
      choix('Résister', { armes: 1, vivres: [4, 7] },
        [risque(0.45, { blesses: [1, 2], moral: -4 }, 'Le combat tourne mal avant leur fuite.')]),
    ],
  },
  {
    id: 'chanson', image: 'bord', titre: 'Le moral en berne',
    description: 'La nuit dernière, personne n\'a parlé. Vous sentez l\'équipage flancher.',
    choix: [
      choix('Organiser une veillée avec un festin', { vivres: -3, moral: 10 }),
      choix('Mettre chacun au travail', { vivres: [2, 3], moral: -3 }),
    ],
  },
  {
    id: 'maison-flottante', image: 'maison', titre: 'Une maison flottante',
    description: 'Une maison entière flotte, penchée. La porte bat au vent.',
    choix: [
      choix('Entrer par la porte', { vivres: [6, 9] },
        [risque(0.2, { blesses: 1, moral: -3 }, 'Le plancher bascule.'), risque(0.2, { medicaments: 1 }, 'Une pharmacie de salle de bains est intacte.')]),
      choix('Démonter le toit pour le bois', { outils: 1, vivres: 2, moral: 2 }),
    ],
  },
  {
    id: 'chien', image: 'animal', titre: 'Un chien sur un toit',
    description: 'Un chien maigre gémit sur un bout de toiture.',
    choix: [
      choix('L\'adopter et le nourrir', { vivres: -2, moral: 9 }),
      choix('Fouiller le grenier sous le toit', { vivres: [2, 4], moral: -4 }),
    ],
  },
  {
    id: 'fiole', image: 'tonneau', titre: 'Une caisse de fioles',
    description: 'Des fioles sans étiquette flottent dans une caisse ouverte.',
    choix: [
      choix('Les faire essayer par un volontaire', {},
        [risque(0.6, { medicaments: 2 }, 'Ce sont bien des médicaments.'), risque(0.4, { malades: 1, moral: -3 }, 'Le volontaire est pris de fièvre.')]),
      choix('Échanger les fioles vides plus tard', { vivres: [1, 2], moral: 1 }),
    ],
  },
  {
    id: 'blesse-inconnu', image: 'personne', titre: 'Un inconnu blessé',
    description: 'Un homme blessé serre un sac contre lui sur une planche.',
    choix: [
      choix('Le soigner et l\'embarquer', { recrues: 1, vivres: -1, moral: 4 }),
      choix('Lui arracher son sac', { vivres: [6, 9], moral: -6 }, [], true),
    ],
  },
  {
    id: 'statue', image: 'statue', titre: 'Une statue à fleur d\'eau',
    description: 'Seule la tête d\'une grande statue dépasse. Un coffret est scellé à son pied.',
    choix: [
      choix('Plonger chercher le coffret', { artefacts: 1, moral: 4, vivres: [4, 6] },
        [risque(0.3, { blesses: 1 }, 'Un plongeur se coupe sur le métal.')]),
      choix('Poser des nasses autour d\'elle', { vivres: [3, 5] }),
    ],
  },
  {
    id: 'orage-loin', image: 'fumee', titre: 'Un entrepôt en feu',
    description: 'Un entrepôt brûle sur un îlot. Une partie n\'est pas encore atteinte.',
    choix: [
      choix('Sauver ce qui peut l\'être', { vivres: [8, 12] },
        [risque(0.35, { blesses: [1, 2], moral: -3 }, 'Le toit s\'effondre.')]),
      choix('Attendre et trier les restes', { vivres: [1, 3], outils: 1, moral: -2 }),
    ],
  },
  {
    id: 'cartographe', image: 'voile', titre: 'La cartographe',
    description: 'Une femme seule, avec des cartes, propose de partager son savoir contre un repas.',
    choix: [
      choix('Partager un repas avec elle', { vivres: -2, moral: 5, artefacts: 1 }),
      choix('La prendre à bord avec ses cartes', { recrues: 1, vivres: -1 }),
    ],
  },
];
