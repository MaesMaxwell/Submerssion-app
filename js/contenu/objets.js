/**
 * Les 5 objets spéciaux (PLAN_V6 § 2 ; textes : redaction/v6/3.md § 4). Gardés toute la partie.
 * `texte` nomme des épreuves : `texteAvant` le remplace tant qu'aucune n'a été vécue.
 */
export const objets = [
  { id: 'corde', nom: 'Corde', texte: 'Repêche quelqu\'un. Sert contre pirates et clochers.', texteAvant: 'Repêche quelqu\'un à l\'eau.' },
  { id: 'bouee', nom: 'Bouée', texte: 'Repêche quelqu\'un. Sert contre la grosse bête.', texteAvant: 'Repêche quelqu\'un à l\'eau.' },
  { id: 'longue-vue', nom: 'Longue-vue', texte: 'Voit loin : pirates, brouillard.', texteAvant: 'Permet de voir loin.' },
  { id: 'corne', nom: 'Corne de brume', texte: 'Se fait entendre : brouillard, grosse bête.', texteAvant: 'S\'entend de loin.' },
  { id: 'pompe', nom: 'Pompe', texte: 'Vide et arrose : feu, pluie.', texteAvant: 'Chasse l\'eau, ou arrose.' },
];
