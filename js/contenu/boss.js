/**
 * Les boss (PLAN_V3 § 6). Données seulement : `regle` est un nom que le moteur
 * connaît, le contenu ne contient jamais de code. `manches` : les deux forces
 * proposées aux manches 1 et 2 ; la manche 3 oppose les deux restantes.
 */
export const boss = [
  {
    id: 'octroi', nom: 'La Douane', court: 'Douane', acte: 1, seuil: 10, regle: 'taxe',
    traversee: 'le passage des Clochers',
    histoire: 'Le pays a coulé, mais la Douane est toujours ouverte. Pour passer, il faut son accord.',
    nomRegle: 'Péage',
    texteRegle: 'Avant chaque manche, payez 1 ration pour 2 personnes. Pas assez : −1 point.',
    // Chiffres d'illustration, barème réel : 8 à bord, 3 Marins et 3 Cuisine, en forme.
    exemple: [
      '8 à bord, tous en forme, dont 3 Marins et 3 Cuisine. 50 rations, moral 82, vitesse 64.',
      'Manche 1 : Vitesse, 2 points + 1 (Marins) = 3.',
      'Manche 2 : Nourriture, 3 points + 1 (Cuisine) = 4. Total 7.',
      'Manche 3 : Moral, 3 points. Total 10 : vous passez.',
      'Avec 79 de moral au lieu de 82, vous n\'en auriez eu que 9 : perdu.',
      'Ici, le péage coûte 4 rations à chaque manche.',
    ],
    ile: {
      id: 'bureau-octroi', nom: 'Le Bureau de la Douane', estRefuge: false, decor: 'douane',
      description: 'Un bureau flottant, trois tampons et une file qui n\'existe plus. Derrière, des caisses confisquées.',
      texteArrivee: 'Le radeau passe le bureau. Personne ne lève les yeux.',
      distance: 60, recolteMin: 6, recolteMax: 12, danger: 0,
      effetMeteo: 0, texteMeteo: 'Le courant de la passe', evenements: [],
    },
    manches: [
      { titre: 'La file d\'attente', forces: ['voile', 'coeur'] },
      { titre: 'La barrière', forces: ['bras', 'vivres'] },
      { titre: 'Le bureau', forces: null },
    ],
    verbes: { voile: 'Doubler la file', coeur: 'Attendre en rang', bras: 'Soulever la barrière', vivres: 'Payer en conserves' },
    verbesFin: { voile: 'Passer en force', bras: 'Soulever le bureau', vivres: 'Inviter à dîner', coeur: 'Le faire pleurer' },
    repliques: {
      premiere: 'Votre nom, votre bateau, votre pays. Ah. Pour le pays, on mettra « rien ».',
      retour: 'Ces noms, je les ai déjà. Avec d\'autres visages. Je rouvre le dossier ?',
      battu: 'Un tampon périmé. Je vais devoir tout reprendre depuis le début.',
    },
    // Textes du sacrifice (§ 6.6) ; `sobre` les remplace tous quand Emma est à bord.
    halte: {
      offre: 'On recrute. Contrat court, l\'eau monte.',
      confirmation: 'Le poste est au sec jusqu\'à jeudi.',
      apres: 'Le radeau est plus léger. Personne ne le fait remarquer.',
      rencontre: 'Votre collègue apprend vite. Il a déjà refusé deux dossiers.',
      sobre: 'Quelqu\'un reste à la Douane.',
    },
    victoire: 'Il tamponne. L\'encre coule. Lui, pas encore.',
    defaite: 'Il manque des papiers. Votre radeau reste bloqué pour de bon.',
    // Jamais de plaisanterie quand l'enfant est à bord.
    defaiteSobre: 'Le radeau ne passe pas.',
  },
];
