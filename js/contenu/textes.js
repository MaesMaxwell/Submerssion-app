/** Textes communs : avertissement, règles, prologue, météo, fins. Vouvoiement. */
export const textes = {
  avertissement: [
    'Ce jeu parle de survie dans un monde englouti\u00a0: faim, noyades et mort de membres de l\'équipage.',
    'Certaines situations graves, dont le cannibalisme en cas de famine, pourront être évoquées. Il n\'y a aucune image choquante.',
  ],
  /** Panneau « Ce que ça veut dire » : une entrée par notion, `cle` = icône et ancre. */
  regles: [
    { cle: 'refuge', titre: 'Refuge', texte: 'La 5e île est le refuge. L\'atteindre, c\'est gagner, même le dernier jour.' },
    { cle: 'jours', titre: 'Jours', texte: 'Chaque nuit, un jour passe et la mer monte. À zéro, tout est englouti : c\'est perdu.' },
    { cle: 'vivres', titre: 'Vivres', texte: 'Chaque soir, un vivre par personne. S\'il en manque, des gens meurent de faim. On en trouve en fouillant et en mer.' },
    { cle: 'equipage', titre: 'À bord', texte: 'Plus vous êtes nombreux, plus le radeau va vite, mais plus vous mangez. Plus personne : c\'est perdu. Les blessés ralentissent tout.' },
    { cle: 'moral', titre: 'Moral', texte: 'De 0 à 100. Un bon moral fait avancer plus vite et fouiller mieux. Sous 30, les fouilles rapportent encore moins.' },
    { cle: 'objet', titre: 'Outils', texte: 'Chaque outil à bord ajoute à la récolte des fouilles.' },
    { cle: 'blesse', titre: 'Malades, blessés et soins', texte: 'Ils ralentissent tout et peuvent mourir la nuit. Un médicament guérit une personne et assainit le radeau.' },
    { cle: 'journal', titre: 'Savoirs', texte: 'Vous gagnez de l\'expérience en jouant. Elle achète des bonus gardés d\'une partie à l\'autre.' },
  ],
  /** Noms affichés à la place de ceux d'origine, pour ne pas lire « Pêcheur Rodriguez · Pêcheur ». */
  noms: {
    'marin-leclerc': 'Leclerc', 'explorer-morgan': 'Morgan', 'pecheur-rodriguez': 'Rodriguez',
    'survivant-immortel': 'Noé l\'Increvable',
  },
  prologue: 'La mer monte.',
  meteoBis: {
    tempete: ['Un grain violent s\'abat sur vous !', 'La mer se creuse en quelques minutes !'],
    vents: ['Une brise régulière gonfle la voile.', 'Le courant vous porte.'],
    brouillard: ['Une brume épaisse cache tout.', 'Impossible de voir à dix pas.'],
    calme: ['Plus un souffle d\'air.', 'La voile pend, immobile.'],
  },
  /** Titres et phrases d'une rencontre, en rotation. */
  apparitions: [
    ['Une forme au loin', 'Quelque chose flotte à l\'horizon.'],
    ['Un éclat sur l\'eau', 'Un reflet bouge entre deux vagues.'],
    ['Un bruit dans la brume', 'On entend un choc sourd, tout près.'],
    ['La vigie s\'écrie', 'Il y a quelque chose droit devant, un peu à gauche.'],
    ['Des débris en file', 'Des planches passent. Elles viennent de quelque part.'],
    ['Une ombre immobile', 'Une masse sombre attend sur la mer plate.'],
  ],
  morts: {
    famine: ['meurt de faim.', 's\'éteint, à bout de forces.', 'n\'a pas survécu au jeûne.'],
    maladie: ['meurt de la maladie.', 'ne se réveille pas : la fièvre a gagné.', 'a succombé à son mal.'],
    noyade: ['disparaît dans les vagues.', 'coule sans qu\'on puisse rien faire.', 'passe par-dessus bord et ne remonte pas.'],
    accident: ['a péri dans un accident.', 'meurt dans un accident tragique.', 'nous quitte après un accident.'],
    cannibalisme: ['ne reviendra pas : c\'était votre ordre.'],
  },
  repliques: {
    recrue: ['Enfin une aventure digne de ce nom !', 'Ensemble, nous irons loin !', 'L\'horizon nous attend !',
      'J\'espère que ce voyage ne sera pas ma perte...', 'Que Dieu nous garde tous.', 'Merci pour la place.'],
    ileDure: ['Cette île ne m\'inspire pas confiance...', 'Restons groupés ici.', 'On entend des choses craquer.',
      'Je n\'aime pas ce silence.', 'Faites attention où vous posez le pied.'],
    ileDouce: ['Enfin un endroit accueillant !', 'On va pouvoir souffler un peu.', 'La terre ferme, enfin.',
      'Je dormirais bien une semaine ici.', 'Regardez : de l\'herbe !'],
    penurie: ['Il n\'y a plus assez pour tout le monde.', 'J\'ai si faim...', 'Nous ne tiendrons pas longtemps.'],
  },
  moments: [
    { phrase: 'retrouve un peu d\'espoir.', souvenir: 'Un regain d\'espoir' },
    { phrase: 'trouve un moment de paix au coucher du soleil.', souvenir: 'Un moment de paix' },
    { phrase: 'répare la voile en sifflant.', souvenir: 'Du bel ouvrage' },
    { phrase: 'partage un moment complice avec {ami}.', souvenir: 'Un moment complice', duo: true },
    { phrase: 'raconte son village à {ami}.', souvenir: 'Des souvenirs partagés', duo: true },
    { phrase: 'apprend un nœud marin à {ami}.', souvenir: 'Une leçon de nœuds', duo: true },
  ],
  /** Phrase affichée une seule fois, quand la notion apparaît. */
  aides: {
    maladie: 'Un malade ralentit le radeau et peut mourir la nuit : un médicament le guérit.',
    blessure: 'Un blessé ralentit le radeau et sa plaie peut s\'infecter : un médicament le guérit.',
    famine: 'Quand les vivres manquent, au plus la moitié de l\'équipage meurt en une nuit.',
    savoirs: 'Les savoirs sont des bonus définitifs, payés avec l\'expérience : voyez « Savoirs » en bas.',
    medicaments: 'Les médicaments servent le soir, ou à tout moment depuis « Équipe ».',
    armes: 'Les armes ne coûtent rien : en famine désespérée, elles ouvrent un dernier recours, que vous pouvez refuser.',
    artefacts: 'Les objets anciens rapportent de l\'expérience à la fin de la traversée.',
  },
  meteo: {
    tempete: 'Tempête !',
    vents: 'Vents favorables.',
    brouillard: 'Brouillard épais.',
    calme: 'Calme plat.',
  },
  fins: {
    victoire: 'Vous avez atteint le refuge.',
    population: 'Toute la population a disparu.',
    submersion: 'Submersion : les jours sont épuisés.',
  },
};
