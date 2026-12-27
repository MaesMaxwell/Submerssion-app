/**
 * Les 8 personnages à débloquer (PLAN_V4). Les 11 autres sont là dès le début.
 * `mesure` : compteur du profil (liste fermée, `moteur/deblocages.js`) ; `valeur` : seuil à atteindre ;
 * `avancee` : montre « {n} sur {valeur} » sur la case verrouillée.
 */
export const deblocages = [
  { id: 'dr-martin', mesure: 'parties', valeur: 1, avancee: true, texte: 'Finissez 1 partie, même perdue.' },
  { id: 'pecheur-rodriguez', mesure: 'tempetesAtteintes', valeur: 1, texte: 'Atteignez la grande tempête.' },
  { id: 'chef-antoine', mesure: 'tempetesPassees', valeur: 1, texte: 'Passez la tempête et touchez l\'île suivante.' },
  { id: 'explorer-morgan', mesure: 'fouilles', valeur: 10, avancee: true, texte: 'Fouillez 10 fois, sur toutes vos parties.' },
  { id: 'genie-tesla', mesure: 'meilleureTempete', valeur: 4, avancee: true, texte: 'Réussissez les 4 problèmes d\'une tempête.' },
  { id: 'amiral-neptune', mesure: 'victoires', valeur: 1, texte: 'Arrivez au refuge.' },
  { id: 'survivant-immortel', mesure: 'parties', valeur: 8, avancee: true, texte: 'Finissez 8 parties, même perdues.' },
  { id: 'sage-merlin', mesure: 'chefsGagnants', valeur: 3, avancee: true, texte: 'Arrivez au refuge avec 3 chefs différents.' },
];
