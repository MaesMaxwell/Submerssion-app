/**
 * Les boss (PLAN_V3 § 6). Données seulement : `regle` est un nom que le moteur
 * connaît, le contenu ne contient jamais de code. `manches` : les deux forces
 * proposées aux manches 1 et 2 ; la manche 3 oppose les deux restantes.
 */
export const boss = [
  {
    id: 'octroi', nom: 'L\'Octroi', court: 'Octroi', acte: 1, seuil: 10, regle: 'taxe',
    traversee: 'la Passe des Clochers',
    histoire: 'Le pays a coulé un mardi. Le mercredi, le guichet a ouvert à l\'heure. L\'employé n\'est pas méchant. Il est consciencieux, c\'est pire.',
    nomRegle: 'Taxe par tête',
    texteRegle: 'À chaque manche, on paie d\'abord 1 vivre pour deux personnes. Impayé : −1 point.',
    ile: {
      id: 'bureau-octroi', nom: 'Le Bureau de l\'Octroi', estRefuge: false, decor: 'douane',
      description: 'Un guichet flottant, trois tampons et une file qui n\'existe plus. Derrière, des caisses saisies.',
      texteArrivee: 'Le radeau passe le bureau. Personne ne lève les yeux.',
      distance: 60, recolteMin: 6, recolteMax: 12, danger: 0,
      effetMeteo: 0, texteMeteo: 'Le courant de la passe', evenements: [],
    },
    manches: [
      { titre: 'La file d\'attente', forces: ['voile', 'coeur'] },
      { titre: 'La barrière', forces: ['bras', 'vivres'] },
      { titre: 'Le guichet', forces: null },
    ],
    verbes: { voile: 'Doubler la file', coeur: 'Attendre en rang', bras: 'Porter la barrière', vivres: 'Payer en conserves' },
    verbesFin: { voile: 'Forcer la passe', bras: 'Porter le guichet', vivres: 'Inviter à dîner', coeur: 'Le faire pleurer' },
    repliques: {
      premiere: 'Votre nom, votre bateau, votre pays. Ah. Pour le pays, on mettra « néant ».',
      retour: 'Ces noms, je les ai déjà. Avec d\'autres visages. Je rouvre le dossier ?',
      battu: 'Un tampon périmé. Je vais devoir tout reprendre depuis le début.',
    },
    // Textes du sacrifice (§ 6.6) ; `sobre` les remplace tous quand Emma est à bord.
    halte: {
      offre: 'Poste à pourvoir. Contrat court, l\'eau monte.',
      confirmation: 'Le poste est au sec jusqu\'à jeudi.',
      apres: 'Le radeau est plus léger. Personne ne le fait remarquer.',
      rencontre: 'Votre collègue apprend vite. Il a déjà refusé deux dossiers.',
      sobre: 'Quelqu\'un reste au guichet.',
    },
    victoire: 'Il tamponne. L\'encre coule. Lui, pas encore.',
    defaite: 'Dossier incomplet. Le radeau est retenu. Définitivement.',
    // Jamais de plaisanterie quand l'enfant est à bord.
    defaiteSobre: 'Le radeau ne passe pas.',
  },
];
