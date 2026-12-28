/**
 * Les 13 activités du soir (PLAN_V6, annexe D, et PLAN_V6_radeau ; textes : redaction/v6/5.md § 3 et radeau.md § 5). Données seulement : les règles
 * sont dans moteur/activites.js.
 * `groupes` : il faut une personne en forme de chacun ; `cout` : payé à coup sûr ; `p` : chance de réussite ;
 * `gain` / `perte` : ce que donne la réussite / l'échec. `{…}` dans un texte est remplacé par la valeur.
 * Conditions : `mer` (en mer seulement), `atout` (compétence), `malade` (il en faut un), `sansObjet` ; un gain de
 * planche (`radeau`) demande qu'il en manque une.
 */
export const activites = [
  // `jeu` : l'activité se joue au pouce (moteur/minijeux.js) ; `p` et `gain` en disent alors le résultat moyen
  // attendu, et `reussi` / `echec` ne sont plus affichés.
  { id: 'peche', jeu: 'filetNuit', groupes: ['mer'], titre: 'Pêche de nuit', p: 0.5, gain: { vivres: 4 },
    texte: 'Jetez le filet : jusqu\'à +{vivres} rations.', reussi: 'Ça mordait. +{vivres} rations.', echec: 'Rien ne mord.' },
  { id: 'naviguer', groupes: ['mer'], titre: 'Naviguer de nuit', mer: true, atout: 'capDeNuit', p: 0.8,
    gain: { demiJournee: 1 }, perte: { demiJournee: 1, malade: 1 }, texte: '½ journée gagnée. 1 sur 5 : 1 malade.',
    reussi: '½ journée gagnée.', echec: '½ journée gagnée, mais {nom} a pris froid.' },
  { id: 'repas', groupes: ['cambuse'], titre: 'Grand repas', cout: { vivres: 3 }, p: 1, gain: { moral: 10 },
    texte: '−{cout} rations, +{moral} de moral.', reussi: 'On a bien mangé. +{moral} de moral.' },
  { id: 'restes', groupes: ['cambuse'], titre: 'Goûter les restes', p: 2 / 3, gain: { vivres: 3 }, perte: { malade: 1 },
    texte: '2 sur 3 : +{vivres} rations. Sinon : 1 malade.', reussi: 'Encore bon. +{vivres} rations.',
    echec: '{nom} tombe malade.' },
  { id: 'bouee', groupes: ['atelier'], titre: 'Fabriquer une bouée', cout: { outils: 1 }, sansObjet: 'bouee', p: 0.5,
    gain: { objet: 'bouee' }, texte: '−1 outil. 1 sur 2 : une bouée.', reussi: 'Elle flotte ! Vous avez la bouée.',
    echec: 'Elle coule. L\'outil est perdu.' },
  // Joué à la gaffe : plus personne ne se blesse.
  { id: 'bois', jeu: 'gaffe', groupes: ['atelier'], titre: 'Récupérer du bois', p: 0.5, gain: { outils: 1 },
    texte: 'Accrochez le bois : jusqu\'à +1 outil.', reussi: 'Du bon bois. +1 outil.', echec: 'Que du bois pourri.' },
  // Seulement s'il manque une planche.
  { id: 'boucher', groupes: ['atelier'], titre: 'Boucher les trous', cout: { outils: 1 }, p: 1, gain: { radeau: 1 },
    texte: '−1 outil. +{radeau} planche.', reussi: 'C\'est bouché. +{radeau} planche.' },
  { id: 'veiller', groupes: ['rescapes'], titre: 'Veiller un malade', malade: true, p: 0.5, gain: { guerison: 1 },
    texte: '1 sur 2 : une personne guérit.', reussi: '{nom} va mieux.', echec: 'La fièvre reste.' },
  { id: 'recit', groupes: ['rescapes'], titre: 'Raconter le naufrage', p: 2 / 3, gain: { moral: 8 }, perte: { moral: -4 },
    texte: '2 sur 3 : +{moral} de moral. Sinon −4.', reussi: 'Tout le monde rit. +{moral} de moral.',
    echec: 'Trop de détails. −4 de moral.' },
  { id: 'regler', jeu: 'voile', groupes: ['mer', 'atelier'], titre: 'Régler la voile', p: 2 / 3, gain: { demiJournee: 1 },
    texte: 'Recousez la voile : jusqu\'à ½ journée gagnée.', reussi: 'La voile tire bien. ½ journée gagnée.',
    echec: 'La voile n\'a rien voulu savoir.' },
  { id: 'soupe', groupes: ['cambuse', 'rescapes'], titre: 'Soupe des malades', cout: { vivres: 2 }, malade: true, p: 1,
    gain: { guerison: 1 }, texte: '−{cout} rations. 1 personne guérit.', reussi: '{nom} va mieux. −{cout} rations.' },
  { id: 'chanson', jeu: 'chanson', groupes: ['mer', 'cambuse'], titre: 'Chanson du port', p: 1, gain: { moral: 6 },
    texte: 'Jouez l\'air : jusqu\'à +10 de moral.', reussi: 'On chante faux, ensemble. +{moral} de moral.' },
  { id: 'trier', groupes: ['atelier', 'rescapes'], titre: 'Trier les sacs', p: 0.5, gain: { medicaments: 1 },
    texte: '1 sur 2 : +1 médicament.', reussi: 'Une boîte oubliée. +1 médicament.', echec: 'Des chaussettes mouillées.' },
];
