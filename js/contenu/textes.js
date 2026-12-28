/** Textes communs : avertissement, règles, prologue, météo, fins. Vouvoiement. */
export const textes = {
  /** Phrase de la carte de résultat, selon ce que le choix a changé. */
  consequences: {
    bon: 'Ça a payé.',
    mauvais: 'Ça vous coûte cher.',
    mitige: 'Du bon et du mauvais.',
    neutre: 'Rien de visible ne change.',
    rien: 'Rien ne change.',
    deuil: 'Il y a des places vides sur le radeau.',
    recrue: 'L\'équipage s\'agrandit.',
    victoire: 'Vous arrivez au refuge.',
    defaite: 'La partie est finie.',
  },
  /** Affiché une fois quand une partie d'avant la version 2 est trouvée. */
  /** Affiché une fois quand une partie d'avant la V4 est arrêtée par la mise à jour (PLAN_V4 § D). */
  partieArretee: 'Le jeu a beaucoup changé. Votre partie en cours est arrêtée. Votre expérience et vos bonus sont gardés.',
  remiseAZero: 'Tout a été effacé : partie, points et compétences. Le jeu a changé, on repart de zéro.',
  /** Affiché une fois quand un profil d'avant les arbres est repris (mise en ligne 4). */
  majArbres: 'Vos bonus gardés sont devenus des compétences : vos points sont rendus pour les reprendre.',
  /** Perdre quelqu'un (redaction/v6/3.md § 2) : avant, sans nom ; après, avec. */
  perte: {
    apercu: {
      personne: 'Quelqu\'un disparaîtra pour toujours.',
      moitie: 'Quelqu\'un sera blessé.',
      reussi: 'Tout le monde reste à bord.',
      leclerc: 'Votre chef empêche la noyade. Quelqu\'un sera blessé.',
      noe: 'La 1re mort est annulée. Personne ne disparaît.',
      rescapes: 'Les Rescapés sauvent : personne ne disparaît.',
      dernierAdulte: 'Plus qu\'un adulte : une blessure, pas plus.',
    },
    bilan: { noyade: 'La mer garde {nom}.', enlevement: 'Les pirates emmènent {nom}.', blesse: '{nom} se blesse.', sauve: '{nom} reste à bord.' },
  },
  /** Le radeau qui s'abîme (redaction/v6/radeau.md). `{…}` est remplacé à l'affichage. */
  radeau: {
    perte: { mission: 'Une planche casse.', tempete: 'Le gros temps casse une planche.', usure: 'La traversée casse une planche.' },
    repere: 'Radeau : {planches} sur {max}.',
    atelier: { choix: 'Remettre le radeau à neuf', fait: 'L\'atelier remet le radeau à neuf.' },
    reparer: { bouton: 'Réparer : 1 jour', fait: 'Une journée de travail. +{n}.' },
    panneau: {
      titre: 'Le radeau : {planches} sur {max}',
      phrases: [
        'Mission ratée ou à moitié, gros temps, chaque île atteinte : −1 planche.',
        'Sans planche, il prend l\'eau : il coule après 2 soirs en mer.',
        'Sur une île, 1 jour de travail rend 1 planche, +1 par Bricoleur.',
        'En mer sans planche : 2 outils, ou un Bricoleur en forme (1 chance sur 3).',
      ],
    },
  },
  /** La carte d'alerte en mer, à 0 planche (redaction/v6/radeau.md § 2 et 3). */
  fuite: {
    surtitre: { 3: 'encore 3 soirs', 2: 'encore 2 soirs', 1: 'ce soir' },
    titre: 'Le radeau prend l\'eau',
    soirs: {
      3: 'Encore 3 soirs en mer, puis il coule.', // inutilisé avec 2 soirs : gardé si le réglage remonte
      2: 'Encore 2 soirs en mer, puis il coule.',
      1: 'Dernier soir. Sans planche, il coule cette nuit.',
    },
    outil: { bouton: 'Réparer : 2 outils', precision: '+1 planche', fait: 'Trou bouché. +1 planche.' },
    bricoleur: { bouton: 'Par un Bricoleur', precision: '1 sur 3 : +1 planche. 1 jour perdu', fait: '{nom} bouche le trou. 1 jour perdu.', rate: '{nom} n\'y arrive pas. 1 jour perdu.' },
    rien: 'Ne rien faire',
    continuer: 'Continuer',
    impossible: 'Ni 2 outils ni Bricoleur en forme pour réparer.',
    rester: 'Rester réparer',
  },
  /** Fin « naufrage » (§ 6). */
  naufrage: {
    titre: 'Le radeau a coulé',
    cause: '2 soirs en mer sans planche. Il a pris trop d\'eau.',
    conseil: 'Prenez un Bricoleur, ou gardez 2 outils pour la mer.',
  },
  /** Les combos (redaction/v6/5.md § 1). `{…}` est remplacé à l'affichage. */
  combos: {
    allume: 'Combo : {nom} !',
    eteint: '{nom} s\'arrête.',
    titre: 'Combos',
    regle: '5 personnes dans 2 groupes, 2 de chaque au moins.',
    avancee: '{nom} : {n} sur 5',
    manque: 'Il manque {liste}.',
    ouAutre: 'de l\'un ou l\'autre',
    etat: 'Allumé',
  },
  /** Le soir (redaction/v6/5.md § 3). */
  soir: { titre: 'Le soir', question: 'Que fait-on ce soir ?', dormir: 'Dormir' },
  /** Cartes ajoutées à « Comment jouer » (menu seulement : le prologue garde ses 4 cartes). */
  aideEnPlus: [
    { cle: 'combos', titre: 'Combos', texte: '5 personnes dans 2 groupes, 2 de chaque au moins : un gros bonus s\'allume.' },
    { cle: 'soir', titre: 'Le soir', texte: 'Certains soirs, l\'équipage propose 2 activités. Vous pouvez toujours dormir.' },
  ],
  /** Textes communs des épreuves (§ 1). */
  epreuves: {
    consigne: '4 missions. 1 personne pour chacune. Chacun aide 1 fois.',
    surtitre: 'Mission {n} sur 4',
    question: 'Qui envoyer ? Bon groupe : {groupe}.',
    gain: 'Avec 2 {groupe} à bord : un bonus.',
    moitie: 'Autre groupe : à moitié.',
    aBord: { corde: 'Corde à bord.', bouee: 'Bouée à bord.', 'longue-vue': 'Longue-vue à bord.', corne: 'Corne à bord.', pompe: 'Pompe à bord.' },
    sansObjet: { corde: 'Sans corde : au mieux à moitié.', bouee: 'Sans bouée : au mieux à moitié.', 'longue-vue': 'Sans longue-vue : au mieux à moitié.', corne: 'Sans corne : au mieux à moitié.', pompe: 'Sans pompe : au mieux à moitié.' },
    cordeBouee: 'Corde ou bouée : vaut un Marin.',
    danger: 'Personne envoyé : quelqu\'un disparaîtra pour toujours.',
    personne: 'N\'envoyer personne',
    bilanTitre: 'C\'est fini',
    bilan: '{r} missions réussies sur 4.',
    recompenseOui: 'Choisissez une récompense',
    recompenseNon: 'Pas de récompense : il en faut 3.',
  },
  /** Quelqu'un à l'eau (§ 5). */
  aLEau: {
    titre: '{nom} est à l\'eau !',
    question: 'Qui plonge, ou quoi lancer ?',
    corde: 'Lancer la corde. {nom} remonte à coup sûr.',
    bouee: 'Lancer la bouée. {nom} remonte à coup sûr.',
    marin: '{sauveteur}, Marin : sauvetage sûr.',
    autre: '{sauveteur} : 2 sur 3 sauvé{e}. 1 sur 3, les deux disparaissent.',
    nageur: '{sauveteur} : 5 sur 6 sauvé{e}. 1 sur 6, les deux disparaissent.', // Bons nageurs
    rien: 'Ne rien faire. {nom} disparaît.',
    aucun: 'Personne ne peut plonger.',
    leclerc: 'Leclerc est chef : {nom} revient toujours.',
    protege: { noe: 'La 1re mort est annulée.', rescapes: 'Les Rescapés empêchent la mort.' },
    resultat: {
      sauve: '{nom} remonte à bord.', sauvePar: '{sauveteur} ramène {nom}.',
      deux: 'La mer garde {nom} et {sauveteur}.', seul: 'La mer garde {nom}.',
    },
  },
  objets: {
    trouve: 'Trouvé : {objet}. On la garde toute la partie.',
    titre: 'Objets',
    vide: 'Aucun objet. Fouillez les îles.',
  },
  avertissement: [
    'Ce jeu parle de survie dans un monde sous l\'eau\u00a0: faim, noyades et mort de membres de l\'équipage.',
    'Certaines situations graves, dont le cannibalisme en cas de famine, peuvent arriver. Il n\'y a aucune image choquante.',
  ],
  /** Fenêtre « Comment jouer » : 3 cartes (textes-v4 § 7). `cle` = icône et ancre ; `{jours}` est remplacé à l'affichage. */
  regles: [
    { cle: 'refuge', titre: 'Le but', texte: '4 îles, puis le refuge. Vous avez {jours} jours. Chaque soir, chacun mange 1 ration. Plus de jours, plus personne ou radeau coulé : c\'est perdu.' },
    { cle: 'equipage', titre: 'Vos gens', texte: 'Chaque personne a un groupe. Marins : plus vite. Cuisine : manger moins. Bricoleurs : trouver plus et réparer. Rescapés : moins de dégâts. Le bonus grandit à 1, 2 et 3.' },
    { cle: 'choix', titre: 'Au quai', texte: 'Choisissez un chef. S\'il meurt, son bonus est perdu. Attendre : +2 personnes, mais 1 jour passe et tout le monde mange. 3 jours au plus.' },
    { cle: 'competences', titre: 'Compétences', texte: 'Chaque partie rapporte des points, même perdue. Ils débloquent des compétences, gardées pour toujours.' },
    { cle: 'route', titre: 'En route', texte: 'Fouiller une île : 1 jour. Aller voir en mer : une demi-journée. Certaines îles cachent un objet : on le garde.' },
  ],
  /** Noms affichés à la place de ceux d'origine (design/specs/05-cartes.md § 7) ; les id ne changent pas. */
  noms: {
    marcel: 'Marcel Boit-la-Tasse', sophie: 'Sophie Sans-Gilet', henri: 'Henri Trois-Naufrages',
    emma: 'Emma Dis-Pourquoi', paul: 'Gros Paul Double-Part', thomas: 'Thomas le Seau',
    julie: 'Julie Tire-Bouchon', pierre: 'Pierre Qui-Coule', marguerite: 'Mamie Harpon',
    'capitaine-dubois': 'Capitaine Bois-Flotté', 'marin-leclerc': 'Leclerc Nage-en-Chien',
    'dr-martin': 'Docteur Ça-Ira', 'explorer-morgan': 'Morgan Où-Suis-Je', 'chef-antoine': 'Chef Zéro-Restes',
    'pecheur-rodriguez': 'Rodriguez la Morue', 'amiral-neptune': 'Amiral Baignoire', 'genie-tesla': 'Tesla Court-Jus',
    'survivant-immortel': 'Noé l\'Increvable', 'sage-merlin': 'Merlin J\'l\'Avais-Dit',
  },
  /** Réplique de chaque recrue, à la mise en scène de son arrivée. */
  motsRecrues: {
    marcel: 'J\'ai appris à nager hier. En partie.', sophie: 'Le gilet, je l\'ai échangé contre un sandwich.',
    henri: 'Le quatrième sera le bon.', emma: 'Pourquoi il est tout petit, le bateau ?',
    paul: 'On mange à quelle heure ?', thomas: 'J\'ai apporté mon seau. On se comprend.',
    julie: 'Le bar ouvre tard ?', pierre: 'C\'est un nom de famille.',
    marguerite: 'J\'ai enterré trois maris. En mer.', 'capitaine-dubois': 'Je sais où nous allons. En gros.',
    'marin-leclerc': 'Personne ne nage mieux. Aucun chien.', 'dr-martin': 'Ça va piquer. Ou pas. On verra.',
    'explorer-morgan': 'Je ne suis pas perdu. L\'île, si.', 'chef-antoine': 'C\'est de la soupe. N\'insistez pas.',
    'pecheur-rodriguez': 'Les poissons me connaissent. Hélas pour eux.',
    'amiral-neptune': 'J\'ai commandé des eaux plus petites.', 'genie-tesla': 'Ça marche. Ne touchez à rien.',
    'survivant-immortel': 'J\'ai survécu à tout. Surtout aux autres.', 'sage-merlin': 'Je l\'avais dit.',
  },
  /** La Mouette : une réplique par genre de carte, en rotation, sans tirage du moteur. */
  mouette: {
    prologue: ['Je suis la Mouette. Je note. Je mange ce qui reste.'],
    planification: ['La mer, elle, ne fouille pas. Elle prend.', 'Fouillez bien. Je repasse après vous.',
      'Rester, partir : l\'eau monte dans les deux cas.', 'J\'ai vu l\'île d\'à côté. Au passé.',
      'Prenez votre temps. Il est compté.', 'Cette île a connu de meilleurs étages.',
      'Ce qui traîne ici ne manquera à personne.', 'Je surveille le radeau. Surtout les provisions.',
      'Une île. Profitez-en, c\'est une offre limitée.', 'La marée note tout. Moi aussi.',
      'Des ruines. On appelle ça du patrimoine.', 'Vos empreintes seront effacées avant ce soir.',
      'Cherchez bien sous les toits. Il n\'y a plus que ça.'],
    apparition: ['Ça flotte. C\'est déjà ça.', 'Approchez. Je reste derrière.',
      'Il y a des restes, ou bien des ennuis.', 'La curiosité, ça finit souvent mal.',
      'Je vote pour. Ce n\'est pas moi qui rame.', 'De loin, tout a l\'air comestible.',
      'La dernière fois, c\'était une armoire.', 'Un détour. La mer adore les détours.',
      'Allez voir. Je compterai les survivants.', 'Si ça bouge, ce n\'est pas pour moi.'],
    victoire: ['Arrivés. Je dois revoir mes prévisions.'],
    defaite: ['La mer a gagné.'],
  },
  /** Une phrase par jour qui passe ; assez nombreuses pour ne pas se répéter dans une partie. */
  joursQuiPassent: [
    'Le rez-de-chaussée n\'est plus à louer.', 'Les voisins du dessous ne répondent plus.',
    'La mer monte. Elle, au moins, avance.', 'La cave à vin est devenue une cave à eau.',
    'Il reste des toits. Profitez-en.', 'Les cartes sont à refaire.', 'La marée est haute. Elle compte le rester.',
    'Le paillasson a pris le large.', 'La mairie propose désormais des bains.', 'Encore un étage de perdu.',
    'Le facteur ne passera plus.', 'Les jardins sont très bien arrosés.', 'L\'horizon gagne du terrain.',
    'La boulangerie fait du pain perdu.', 'Les poissons emménagent à l\'étage.', 'Vue sur la mer pour tout le monde.',
    'Les girouettes apprennent à nager.', 'La météo annonce : de l\'eau.', 'On a connu des nuits plus sèches.',
    'La terre se fait rare. La mer, moins.',
  ],
  prologue: 'La mer monte. Trouvez le refuge.',
  meteoBis: {
    tempete: ['Un gros grain vous tombe dessus !', 'Les vagues grossissent en quelques minutes !'],
    vents: ['Une brise régulière gonfle la voile.', 'Le courant vous porte.'],
    brouillard: ['Une brume épaisse cache tout.', 'Impossible de voir à dix pas.'],
    calme: ['Plus un souffle d\'air.', 'La voile pend, immobile.'],
  },
  /** Titres et phrases d'une rencontre, en rotation. */
  apparitions: [
    ['Une forme au loin', 'Quelque chose flotte à l\'horizon.'],
    ['Un éclat sur l\'eau', 'Un reflet bouge entre deux vagues.'],
    ['Un bruit dans la brume', 'On entend un grand coup, tout près.'],
    ['Quelqu\'un crie', 'Il y a quelque chose droit devant, un peu à gauche.'],
    ['Des planches qui flottent', 'Des planches passent. Elles viennent de quelque part.'],
    ['Une ombre immobile', 'Une masse sombre attend sur la mer plate.'],
    ['Un point à l\'horizon', 'Trop petit pour un refuge. Trop gros pour une mouette.'],
    ['Ça scintille', 'Du métal, du verre, ou un malentendu.'],
    ['La brume s\'ouvre', 'Elle laisse voir un coin de quelque chose.'],
    ['À la longue-vue', 'Le verre est fendu, mais il y a bien une chose là-bas.'],
    ['Des choses qui flottent', 'Le courant apporte les restes d\'un déménagement.'],
    ['Sous la surface', 'Une tache sombre suit la même route que vous.'],
  ],
  /** Épitaphes des disparus : sobres pour la faim, le sacrifice et les enfants. */
  epitaphes: {
    enlevement: ['Sa place reste vide.', 'Aucune rançon n\'a été demandée.'],
    noyade: ['La mer ne rend rien.', 'Voulait voir le fond. C\'est fait.', 'A appris à nager un jour trop tard.'],
    accident: ['Le monde d\'avant tenait mal. Celui d\'après, pas mieux.', 'Une dernière fouille, et plus de suivante.',
      'Cherchait de quoi vivre. C\'était mal rangé.'],
    maladie: ['La fièvre a eu le dernier mot.', 'La nuit a été trop longue.', 'Le matin est venu sans réveil.'],
    famine: ['La faim a été la plus forte.', 'Il n\'y avait plus rien à partager.'],
    cannibalisme: ['Plus personne ne prononce ce nom à bord.'],
    enfant: ['Le radeau est très silencieux ce soir.', 'On garde sa place.'],
  },
  morts: {
    famine: ['meurt de faim.', 's\'éteint, à bout de forces.', 'n\'a pas survécu à la faim.'],
    maladie: ['meurt de la maladie.', 'ne se réveille pas : la fièvre a gagné.', 'n\'a pas survécu à la maladie.'],
    enlevement: ['part avec les pirates.'],
    noyade: ['disparaît dans les vagues.', 'coule sans qu\'on puisse rien faire.', 'passe par-dessus bord et ne remonte pas.'],
    accident: ['n\'a pas survécu à un accident.', 'meurt dans un accident.', 'nous quitte après un accident.'],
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
    { phrase: 'retrouve un peu d\'espoir.', souvenir: 'Un peu d\'espoir' },
    { phrase: 'trouve un moment de paix au coucher du soleil.', souvenir: 'Un moment de paix' },
    { phrase: 'répare la voile en sifflant.', souvenir: 'Beau travail' },
    { phrase: 'rigole avec {ami}.', souvenir: 'Un bon moment', duo: true },
    { phrase: 'raconte son village à {ami}.', souvenir: 'Des souvenirs partagés', duo: true },
    { phrase: 'apprend un nœud marin à {ami}.', souvenir: 'Une leçon de nœuds', duo: true },
  ],
  /** Phrase affichée une seule fois, quand la notion apparaît. */
  aides: {
    maladie: 'Un malade ralentit le radeau et peut mourir la nuit : un médicament le guérit.',
    blessure: 'Un blessé ralentit le radeau et sa blessure peut s\'infecter : un médicament le guérit.',
    famine: 'Quand les rations manquent, au plus la moitié de l\'équipage meurt en une nuit.',
    savoirs: 'Des compétences gardées pour toujours, payées en points. Menu « … », puis « Compétences ».',
    medicaments: 'Les médicaments servent le soir, ou à tout moment depuis « Équipage ».',
    armes: 'Si la nourriture manque et que le moral est sous 30, une arme permet de tuer des membres de l\'équipage pour nourrir les autres. Vous pouvez refuser.',
    artefacts: 'Les objets anciens rapportent des points à la fin de la traversée.',
  },
  meteo: {
    tempete: 'Gros temps !',
    vents: 'Vents favorables.',
    brouillard: 'Brouillard épais.',
    calme: 'Calme plat.',
  },
  fins: {
    naufrage: 'Le radeau a coulé.',
    victoire: 'Vous avez atteint le refuge.',
    population: 'Tout l\'équipage a disparu.',
    submersion: 'L\'eau a tout recouvert : plus de jours.',
  },
};
